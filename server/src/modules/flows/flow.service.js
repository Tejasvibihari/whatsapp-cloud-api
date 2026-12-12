const mongoose = require('mongoose');
const ApiError = require('../../utils/ApiError');
const Flow = require('./flow.model');
const FlowSession = require('./flowSession.model');
const { NODE_TYPES, validateGraph } = require('./flow.nodes');
const { TEMPLATES } = require('./flow.templates');
const WhatsAppAccount = require('../accounts/account.model');
const { ownMeta, withNumber } = require('../accounts/scope');
const MetaAccount = require('../accounts/metaAccount.model');

const MAX_NODES = 300;
const MAX_EDGES = 600;
const MAX_GRAPH_BYTES = 400 * 1024;
const LANGS = /^[a-z]{2,3}$/;

function assertId(id) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Flow not found');
}

async function findOwned(scope, id) {
  assertId(id);
  // Any flow of the selected Meta account, whichever of its numbers it runs on.
  const flow = await Flow.findOne({ _id: id, ...ownMeta(scope) });
  if (!flow) throw new ApiError(404, 'Flow not found');
  return flow;
}

const editorName = (user) => user?.name || user?.email || 'Admin';

/* --------------------------------------------------------------------- DTO */

function toFlowDTO(f, { withGraph = true, recent } = {}) {
  const dto = {
    id: String(f._id),
    accountId: f.account ? String(f.account) : null,
    name: f.name,
    description: f.description || '',
    status: f.status,
    trigger: f.trigger,
    languages: f.languages?.length ? f.languages : ['en'],
    settings: f.settings,
    stats: f.stats,
    nodeCount: f.nodes?.length ?? 0,
    runs7d: recent?.runs ?? 0,
    completionRate: recent && recent.ended > 0 ? recent.completed / recent.ended : null,
    updatedAt: f.updatedAt,
    updatedBy: f.updatedBy || '',
    createdAt: f.createdAt,
  };
  if (withGraph) {
    dto.nodes = f.nodes;
    dto.edges = f.edges;
    dto.issues = validateGraph(f);
  }
  return dto;
}

/* -------------------------------------------------------------- sanitizing */

function cleanGraph(nodes, edges) {
  if (!Array.isArray(nodes) || !Array.isArray(edges)) throw new ApiError(400, 'nodes and edges must be arrays');
  if (nodes.length > MAX_NODES) throw new ApiError(400, `A flow can have at most ${MAX_NODES} steps`);
  if (edges.length > MAX_EDGES) throw new ApiError(400, `A flow can have at most ${MAX_EDGES} connections`);

  const cleanNodes = nodes.map((n) => {
    if (!n || typeof n.id !== 'string' || !NODE_TYPES[n.type]) throw new ApiError(400, `Invalid step: ${n?.type ?? 'unknown'}`);
    return {
      id: n.id.slice(0, 64),
      type: n.type,
      position: { x: Number(n.position?.x) || 0, y: Number(n.position?.y) || 0 },
      data: n.data && typeof n.data === 'object' && !Array.isArray(n.data) ? n.data : {},
    };
  });
  const ids = new Set(cleanNodes.map((n) => n.id));
  const cleanEdges = edges
    .filter((e) => e && ids.has(e.source) && ids.has(e.target))
    .map((e) => ({
      id: String(e.id || `e_${e.source}_${e.sourceHandle}_${e.target}`).slice(0, 160),
      source: e.source,
      sourceHandle: String(e.sourceHandle ?? 'next'),
      target: e.target,
    }));

  if (Buffer.byteLength(JSON.stringify({ cleanNodes, cleanEdges })) > MAX_GRAPH_BYTES) {
    throw new ApiError(400, 'This flow is too large to save');
  }
  return { nodes: cleanNodes, edges: cleanEdges };
}

/** The Start node's settings, copied to flow.trigger for fast matching. */
function triggerOf(nodes) {
  const d = nodes.find((n) => n.type === 'start')?.data || {};
  return {
    type: d.triggerType === 'any' ? 'any' : 'keyword',
    keywords: (Array.isArray(d.keywords) ? d.keywords : [])
      .map((k) => String(k).trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 30),
    match: d.match === 'contains' ? 'contains' : 'exact',
  };
}

function cleanSettings(input, current = {}) {
  if (!input || typeof input !== 'object') return current;
  const s = { ...current };
  const num = (v, min, max, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(Math.max(Math.round(n), min), max) : fallback;
  };
  if ('sessionTimeoutMinutes' in input) s.sessionTimeoutMinutes = num(input.sessionTimeoutMinutes, 2, 1440, 30);
  if ('maxRetries' in input) s.maxRetries = num(input.maxRetries, 0, 10, 2);
  for (const k of ['invalidReplyText', 'notRegisteredText', 'endText']) {
    if (typeof input[k] === 'string') s[k] = input[k].slice(0, 1024);
  }
  return s;
}

function assertPublishable(flow) {
  const { errors } = validateGraph(flow);
  if (errors.length) {
    throw new ApiError(422, `Fix ${errors.length} problem${errors.length > 1 ? 's' : ''} before turning this flow on`, errors);
  }
}

/** Another active flow already answering the same keyword makes behaviour unpredictable. */
async function assertNoTriggerClash(scope, flow) {
  // Only flows on the same number compete for the same messages.
  const others = await Flow.find({ admin: scope.admin, account: flow.account, status: 'active', _id: { $ne: flow._id } }).select('name trigger').lean();
  if (flow.trigger.type === 'any') {
    const clash = others.find((o) => o.trigger?.type === 'any');
    if (clash) throw new ApiError(409, `"${clash.name}" already starts on any message. Pause it first or use keywords.`);
    return;
  }
  for (const o of others) {
    const shared = (o.trigger?.keywords || []).filter((k) => flow.trigger.keywords.includes(k));
    if (shared.length) throw new ApiError(409, `"${o.name}" is already active with the keyword "${shared[0]}".`);
  }
}

/* --------------------------------------------------------------- queries */

async function recentStats(scope, flowIds) {
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const rows = await FlowSession.aggregate([
    { $match: { ...ownMeta(scope), flow: { $in: flowIds }, createdAt: { $gte: since } } },
    {
      $group: {
        _id: '$flow',
        runs: { $sum: 1 },
        ended: { $sum: { $cond: [{ $eq: ['$status', 'ended'] }, 1, 0] } },
        completed: { $sum: { $cond: [{ $in: ['$endReason', ['completed', 'handoff']] }, 1, 0] } },
      },
    },
  ]);
  return new Map(rows.map((r) => [String(r._id), r]));
}

async function listFlows(scope) {
  const flows = await Flow.find({ ...ownMeta(scope) }).sort({ updatedAt: -1 }).lean();
  const stats = await recentStats(scope, flows.map((f) => f._id));
  return flows.map((f) => toFlowDTO(f, { withGraph: false, recent: stats.get(String(f._id)) }));
}

async function getFlow(scope, id) {
  const flow = await findOwned(scope, id);
  const stats = await recentStats(scope, [flow._id]);
  return toFlowDTO(flow.toObject(), { recent: stats.get(String(flow._id)) });
}

function listTemplates() {
  return Object.entries(TEMPLATES).map(([id, t]) => {
    const built = t.build();
    return { id, title: t.title, description: t.description, nodeCount: built.nodes.length, languages: built.languages };
  });
}

/* ------------------------------------------------------------- mutations */

async function createFlow(selected, { template = 'blank', name, accountId } = {}, user) {
  if (!selected.account) throw new ApiError(400, 'Connect a Meta account in Settings before creating flows.');
  const scope = withNumber(selected, accountId);
  if (!scope) throw new ApiError(400, 'Choose a number of the selected Meta account for this flow.');
  const tpl = TEMPLATES[template] || TEMPLATES.blank;
  const built = tpl.build();
  const flow = await Flow.create({
    admin: scope.admin,
    account: scope.account,
    name: (typeof name === 'string' && name.trim().slice(0, 120)) || built.name,
    description: built.description || '',
    languages: built.languages,
    nodes: built.nodes,
    edges: built.edges,
    trigger: triggerOf(built.nodes),
    updatedBy: editorName(user),
  });
  return toFlowDTO(flow.toObject());
}

async function updateFlow(scope, id, body, user) {
  const flow = await findOwned(scope, id);

  if (typeof body.name === 'string') {
    const name = body.name.trim().slice(0, 120);
    if (!name) throw new ApiError(400, 'Name the flow');
    flow.name = name;
  }
  if (typeof body.description === 'string') flow.description = body.description.trim().slice(0, 500);
  if (Array.isArray(body.languages)) {
    const langs = [...new Set(body.languages.map((l) => String(l).toLowerCase()).filter((l) => LANGS.test(l)))].slice(0, 10);
    flow.languages = langs.length ? langs : ['en'];
  }
  if (body.settings) flow.settings = cleanSettings(body.settings, flow.settings?.toObject?.() ?? flow.settings);
  if (body.nodes || body.edges) {
    const { nodes, edges } = cleanGraph(body.nodes ?? flow.nodes, body.edges ?? flow.edges);
    flow.nodes = nodes;
    flow.edges = edges;
    flow.trigger = triggerOf(nodes);
  }

  // A live flow must stay valid: saving a broken graph would break real chats.
  if (flow.status === 'active') {
    assertPublishable(flow.toObject());
    await assertNoTriggerClash(scope, flow);
  }

  flow.updatedBy = editorName(user);
  await flow.save();
  return getFlow(scope, id);
}

async function setStatus(scope, id, status, user) {
  if (!Flow.STATUSES.includes(status)) throw new ApiError(400, 'Status must be draft, active or paused');
  const flow = await findOwned(scope, id);
  if (status === 'active') {
    assertPublishable(flow.toObject());
    await assertNoTriggerClash(scope, flow);
  } else {
    // Customers mid-way through a paused flow are released.
    await FlowSession.updateMany(
      { flow: flow._id, status: 'active' },
      { $set: { status: 'ended', endReason: 'flow_changed', endedAt: new Date(), awaiting: null } }
    );
  }
  flow.status = status;
  flow.updatedBy = editorName(user);
  await flow.save();
  return { id: String(flow._id), status: flow.status, updatedAt: flow.updatedAt, updatedBy: flow.updatedBy };
}

/**
 * Moves a flow to another number of the same Meta account ("Runs on").
 * An active flow is checked against the new number's other flows first.
 */
async function setNumber(scope, id, accountId, user) {
  const flow = await findOwned(scope, id);
  const target = withNumber(scope, accountId);
  if (!accountId || !target) throw new ApiError(400, 'Choose a number of this Meta account.');
  if (String(flow.account) === String(target.account)) return toFlowDTO(flow.toObject(), { withGraph: false });
  flow.account = target.account;
  if (flow.status === 'active') await assertNoTriggerClash(scope, flow);
  // Customers mid-way talked to the old number.
  await FlowSession.updateMany(
    { flow: flow._id, status: 'active' },
    { $set: { status: 'ended', endReason: 'flow_changed', endedAt: new Date(), awaiting: null } }
  );
  await FlowSession.updateMany({ flow: flow._id }, { $set: { account: target.account } });
  flow.updatedBy = editorName(user);
  await flow.save();
  return toFlowDTO(flow.toObject(), { withGraph: false });
}

async function duplicateFlow(scope, id, user) {
  const src = await findOwned(scope, id);
  const copy = await Flow.create({
    admin: scope.admin,
    account: src.account,
    name: `${src.name} (copy)`.slice(0, 120),
    description: src.description,
    languages: src.languages,
    settings: src.settings,
    nodes: src.nodes,
    edges: src.edges,
    trigger: src.trigger,
    status: 'draft',
    updatedBy: editorName(user),
  });
  return toFlowDTO(copy.toObject(), { withGraph: false });
}

/**
 * Copies a flow into another of the admin's WhatsApp accounts (or the
 * selected one) as a draft. The source can be in any of their accounts, which
 * is how a flow built on the wrong number is "pasted" into the right one.
 * With `move`, the original is deleted afterwards.
 */
async function copyFlow(scope, id, { accountId, move = false } = {}, user) {
  assertId(id);
  const src = await Flow.findOne({ _id: id, admin: scope.admin });
  if (!src) throw new ApiError(404, 'Flow not found');

  const targetId = accountId || scope.account;
  if (!targetId || !mongoose.isValidObjectId(targetId)) throw new ApiError(400, 'Choose the number to copy the flow to.');
  const target = await WhatsAppAccount.findOne({ _id: targetId, admin: scope.admin }).select('name displayNumber phoneNumberId metaAccount').lean();
  if (!target) throw new ApiError(404, 'That number was not found.');
  const targetMeta = target.metaAccount ? await MetaAccount.findById(target.metaAccount).select('name').lean() : null;
  target.name = [targetMeta?.name, target.name || target.displayNumber || `ID ${target.phoneNumberId}`].filter(Boolean).join(' · ');

  const sameAccount = String(src.account) === String(target._id);
  // A copy may land on a number where another active flow already uses the keyword; it starts as a draft anyway.
  const copy = await Flow.create({
    admin: scope.admin,
    account: target._id,
    name: (sameAccount ? `${src.name} (copy)` : src.name).slice(0, 120),
    description: src.description,
    languages: src.languages,
    settings: src.settings,
    nodes: src.nodes,
    edges: src.edges,
    trigger: src.trigger,
    status: 'draft',
    updatedBy: editorName(user),
  });

  if (move && !sameAccount) {
    await FlowSession.updateMany(
      { flow: src._id, status: 'active' },
      { $set: { status: 'ended', endReason: 'flow_changed', endedAt: new Date(), awaiting: null } }
    );
    await FlowSession.deleteMany({ flow: src._id });
    await src.deleteOne();
  }

  return {
    flow: toFlowDTO(copy.toObject(), { withGraph: false }),
    account: { id: String(target._id), name: target.name },
    moved: Boolean(move && !sameAccount),
  };
}

/** Flows on the admin's other Meta accounts, to import one into the selected account. */
async function listOtherAccountFlows(scope) {
  const metas = await MetaAccount.find({ admin: scope.admin, _id: { $ne: scope.meta } }).select('name').sort({ isDefault: -1, createdAt: 1 }).lean();
  if (!metas.length) return [];
  const numbers = await WhatsAppAccount.find({ admin: scope.admin, metaAccount: { $in: metas.map((m) => m._id) } })
    .select('name displayNumber phoneNumberId metaAccount purpose')
    .lean();
  const flows = await Flow.find({ admin: scope.admin, account: { $in: numbers.map((n) => n._id) } })
    .select('name description status trigger nodes account updatedAt')
    .sort({ updatedAt: -1 })
    .lean();
  const numberOf = new Map(numbers.map((n) => [String(n._id), n]));
  return metas.map((m) => ({
    account: { id: String(m._id), name: m.name },
    flows: flows
      .filter((f) => String(numberOf.get(String(f.account))?.metaAccount) === String(m._id))
      .map((f) => {
        const n = numberOf.get(String(f.account));
        return {
          id: String(f._id),
          name: f.name,
          description: f.description,
          status: f.status,
          trigger: f.trigger,
          nodeCount: f.nodes?.length ?? 0,
          updatedAt: f.updatedAt,
          number: n ? n.name || n.displayNumber || `ID ${n.phoneNumberId}` : null,
        };
      }),
  }));
}

async function deleteFlow(scope, id) {
  const flow = await findOwned(scope, id);
  await FlowSession.deleteMany({ flow: flow._id });
  await flow.deleteOne();
  return { id };
}

/** Latest customer sessions of a flow, for checking how it behaves. */
async function listSessions(scope, id, { limit = 20 } = {}) {
  const flow = await findOwned(scope, id);
  const rows = await FlowSession.find({ flow: flow._id })
    .sort({ _id: -1 })
    .limit(Math.min(Number(limit) || 20, 100))
    .lean();
  return rows.map((s) => ({
    id: String(s._id),
    waId: s.waId,
    status: s.status,
    endReason: s.endReason,
    language: s.language,
    currentNodeId: s.currentNodeId,
    customer: s.vars?.customer ? { id: s.vars.customer.id, name: s.vars.customer.name } : null,
    trail: s.trail || [],
    startedAt: s.createdAt,
    updatedAt: s.updatedAt,
    endedAt: s.endedAt,
  }));
}

module.exports = {
  listFlows,
  getFlow,
  listTemplates,
  createFlow,
  updateFlow,
  setStatus,
  duplicateFlow,
  copyFlow,
  setNumber,
  listOtherAccountFlows,
  deleteFlow,
  listSessions,
};

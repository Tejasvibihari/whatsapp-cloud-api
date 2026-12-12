const Flow = require('./flow.model');
const FlowSession = require('./flowSession.model');
const Conversation = require('../conversations/conversation.model');
const company = require('../company/company.service');
const { isCompanyDbReady } = require('../company/company.models');
const { publish } = require('../../realtime/inboxEvents');
const { toConversationDTO } = require('../conversations/conversation.presenter');
const { createSender } = require('./flow.sender');
const { own, scopeKey } = require('../accounts/scope');
const { NODE_TYPES, interpolate, resolveValue, displayValue, getPath, localize } = require('./flow.nodes');

/**
 * Runs flows for inbound WhatsApp messages.
 *
 *  - No active session: the message is matched against the triggers of the
 *    admin's active flows and a new session starts at the Start node.
 *  - Active session: the message answers the step the session waits on
 *    (a button, a list row, a question), then the flow carries on.
 *
 * Steps that need data from the company database only ever look the customer
 * up by the WhatsApp number the message came from, so a customer can never
 * see or change another customer's orders.
 */

const MAX_STEPS_PER_MESSAGE = 40;
const TRAIL_LIMIT = 30;
const CHOICE_PAGE = 9; // 9 rows + "More options" when a dynamic list has more than 10
const SEP = '|';

const LANGUAGE_LABELS = { en: 'English', hi: 'हिंदी', bn: 'বাংলা', mr: 'मराठी', ta: 'தமிழ்', te: 'తెలుగు', gu: 'ગુજરાતી', kn: 'ಕನ್ನಡ', pa: 'ਪੰਜਾਬੀ', ur: 'اردو' };

/* ------------------------------------------------------------ per-chat lock */

// Messages from one customer are handled one at a time, in order (single process).
const locks = new Map();
function withLock(key, fn) {
  const prev = locks.get(key) || Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.catch(() => {});
  locks.set(key, tail);
  tail.then(() => {
    if (locks.get(key) === tail) locks.delete(key);
  });
  return run;
}

/* ------------------------------------------------------------------- input */

function readInput(msg) {
  switch (msg?.type) {
    case 'text':
      return { text: String(msg.text?.body || '').trim(), replyId: null, kind: 'text' };
    case 'interactive': {
      const r = msg.interactive?.button_reply || msg.interactive?.list_reply;
      return { text: String(r?.title || '').trim(), replyId: r?.id || null, kind: 'reply' };
    }
    case 'button':
      return { text: String(msg.button?.text || '').trim(), replyId: msg.button?.payload || null, kind: 'reply' };
    case 'location': {
      const l = msg.location || {};
      const place = [l.name, l.address].filter(Boolean).join(', ');
      return { text: `${place ? `${place} ` : ''}(${l.latitude}, ${l.longitude})`.trim(), replyId: null, kind: 'location', location: l };
    }
    default:
      return { text: String(msg?.[msg?.type]?.caption || '').trim(), replyId: null, kind: msg?.type || 'unknown' };
  }
}

const normalize = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[\s]+/g, ' ')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .trim();

/* ----------------------------------------------------------------- graph */

function graphOf(flow) {
  const byId = new Map(flow.nodes.map((n) => [n.id, n]));
  const out = new Map(flow.edges.map((e) => [`${e.source}:${e.sourceHandle}`, e.target]));
  return {
    byId,
    start: flow.nodes.find((n) => n.type === 'start') || null,
    next: (nodeId, handle) => out.get(`${nodeId}:${handle}`) || null,
  };
}

/* ---------------------------------------------------------------- triggers */

function matchTrigger(flows, text, { hasSession }) {
  const t = normalize(text);
  if (!t && hasSession) return null;
  const keywordsOf = (f) => (f.trigger?.keywords || []).map(normalize).filter(Boolean);

  // An exact keyword ("menu", "hi") always (re)starts its flow.
  for (const f of flows) {
    if (f.trigger?.type === 'keyword' && keywordsOf(f).includes(t)) return f;
  }
  if (hasSession) return null;

  for (const f of flows) {
    if (f.trigger?.type === 'keyword' && f.trigger.match === 'contains') {
      if (keywordsOf(f).some((k) => new RegExp(`(^|\\s)${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`).test(t))) return f;
    }
  }
  return flows.find((f) => f.trigger?.type === 'any') || null;
}

/* ----------------------------------------------------------------- helpers */

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '';

function orderVars(o) {
  return {
    id: o.id,
    orderId: o.orderId,
    title: o.orderId,
    value: o.orderId,
    status: o.status,
    brand: o.brand,
    model: o.model,
    services: (o.services || []).join(', '),
    date: fmtDate(o.preferredDate),
    time: o.preferredTime || '',
    address: o.address,
    city: o.city,
    estimate: o.estimatedTotal != null ? `₹${o.estimatedTotal}` : '',
    total: o.total != null ? `₹${o.total}` : '',
    payment: o.paymentStatus || '',
  };
}

function customerVars(u) {
  return {
    id: String(u._id),
    name: company.fullName(u),
    firstName: u.firstName || '',
    lastName: u.lastName || '',
    phone: u.phone || '',
    email: u.email || '',
    city: u.city || '',
    state: u.state || '',
    pincode: u.pincode || '',
    address: u.address || '',
    accountType: u.accountType || '',
    businessName: u.businessName || '',
  };
}

function setVar(session, name, value) {
  session.vars = { ...(session.vars || {}), [name]: value };
  session.markModified('vars');
}

/** Raw value of a variable for lookups: selections give their value, not their title. */
function plainValue(v) {
  if (v == null) return '';
  if (typeof v === 'object' && !Array.isArray(v)) return String(v.value ?? v.title ?? '');
  return displayValue(v);
}

/* -------------------------------------------------------------- the engine */

class Run {
  constructor({ scope, waId, profileName, flow, session }) {
    this.scope = scope;
    this.waId = waId;
    this.profileName = profileName;
    this.flow = flow;
    this.graph = graphOf(flow);
    this.session = session;
    this.send = createSender({ scope, waId });
  }

  get vars() {
    return this.session.vars || {};
  }

  t(text) {
    return interpolate(text, this.vars);
  }

  data(node) {
    return localize(node.data || {}, this.session.language);
  }

  trail(node, note = '') {
    const trail = [...(this.session.trail || []), { nodeId: node.id, type: node.type, at: new Date(), note: String(note).slice(0, 200) }];
    this.session.trail = trail.slice(-TRAIL_LIMIT);
  }

  async end(reason) {
    const s = this.session;
    if (s.status === 'ended') return;
    s.status = 'ended';
    s.endReason = reason;
    s.endedAt = new Date();
    s.awaiting = null;
    await s.save();
    if (reason === 'completed' || reason === 'handoff') {
      await Flow.updateOne({ _id: this.flow._id }, { $inc: { 'stats.completed': 1 } });
    }
  }

  async touch() {
    const minutes = this.flow.settings?.sessionTimeoutMinutes || 30;
    this.session.expiresAt = new Date(Date.now() + minutes * 60000);
    if (this.session.status === 'active') await this.session.save();
  }

  /** Customer registered with this number, or null after telling them so. */
  async customer() {
    if (this.vars.customer?.id) return this.vars.customer;
    if (!isCompanyDbReady()) {
      console.warn('[flows] company database is not connected; customer lookup skipped');
      return null;
    }
    const user = await company.findUserByWaId(this.waId);
    if (!user) return null;
    const c = customerVars(user);
    setVar(this.session, 'customer', c);
    this.customerDoc = user;
    return c;
  }

  async loadCustomerDoc() {
    if (this.customerDoc) return this.customerDoc;
    const c = await this.customer();
    if (!c) return null;
    this.customerDoc = await company.getUser(c.id);
    return this.customerDoc;
  }

  async requireCustomer() {
    const doc = await this.loadCustomerDoc();
    if (!doc) {
      await this.send.text(this.t(this.flow.settings?.notRegisteredText));
      return null;
    }
    return doc;
  }

  /** Executes nodes from `nodeId` until one waits for the customer or the flow ends. */
  async runFrom(nodeId) {
    let current = nodeId;
    let steps = 0;
    while (current) {
      if (++steps > MAX_STEPS_PER_MESSAGE) {
        console.warn(`[flows] flow ${this.flow._id} looped more than ${MAX_STEPS_PER_MESSAGE} steps; stopped`);
        return this.end('failed');
      }
      const node = this.graph.byId.get(current);
      if (!node || !NODE_TYPES[node.type]) return this.end('flow_changed');

      this.session.currentNodeId = node.id;
      let result;
      try {
        result = await PROMPTS[node.type](this, node);
      } catch (error) {
        console.error(`[flows] step ${node.type} (${node.id}) failed:`, error.message);
        this.trail(node, `error: ${error.message}`);
        return this.end('failed');
      }
      this.trail(node, result.note);

      if (result.wait) {
        this.session.awaiting = { nodeId: node.id, retries: 0, ...result.wait };
        this.session.markModified('awaiting');
        return this.touch();
      }
      if (result.end) return this.end(result.end);

      current = this.graph.next(node.id, result.next);
      if (!current) return this.end('completed');
    }
    return null;
  }

  /** The customer replied while the session waits on a step. */
  async resume(input) {
    const aw = this.session.awaiting;
    let node = aw && this.graph.byId.get(aw.nodeId);

    // Tapping a button from an earlier menu of this flow jumps back to that branch.
    if (input.replyId && input.replyId.includes(SEP)) {
      const [replyNodeId] = input.replyId.split(SEP);
      const tapped = this.graph.byId.get(replyNodeId);
      if (tapped && tapped.id !== node?.id && ['buttons', 'list', 'language'].includes(tapped.type)) node = tapped;
    }
    if (!node || !ANSWERS[node.type]) {
      // Nothing to answer (flow edited, or session started elsewhere): start over.
      return this.end('flow_changed');
    }

    const awaiting = node.id === aw?.nodeId ? aw : { nodeId: node.id, retries: 0 };
    const result = await ANSWERS[node.type](this, node, input, awaiting);

    if (result.page != null) {
      this.session.awaiting = { ...awaiting, page: result.page };
      this.session.markModified('awaiting');
      await sendChoicePage(this, node, this.session.awaiting);
      return this.touch();
    }

    if (result.retry) {
      const retries = (awaiting.retries || 0) + 1;
      const max = this.flow.settings?.maxRetries ?? 2;
      if (retries > max) {
        const endText = this.flow.settings?.endText;
        if (endText) await this.send.text(this.t(endText));
        return this.end('too_many_retries');
      }
      await this.send.text(this.t(result.retry));
      this.session.awaiting = { ...awaiting, retries };
      this.session.markModified('awaiting');
      // Re-show the options (questions just wait for another answer).
      if (node.type === 'company_choice') await sendChoicePage(this, node, this.session.awaiting);
      else if (node.type !== 'question') await PROMPTS[node.type](this, node);
      return this.touch();
    }

    this.trail(node, `answer: ${input.text}`.slice(0, 200));
    this.session.awaiting = null;
    const target = this.graph.next(node.id, result.next);
    if (!target) return this.end('completed');
    return this.runFrom(target);
  }
}

/* ------------------------------------------------- step: what it sends/does */

const optionReplyId = (node, optionId) => `${node.id}${SEP}${optionId}`;

const PROMPTS = {
  start: async () => ({ next: 'next' }),

  message: async (run, node) => {
    await run.send.text(run.t(run.data(node).text));
    return { next: 'next' };
  },

  buttons: async (run, node) => {
    const d = run.data(node);
    await run.send.buttons({
      text: run.t(d.text),
      header: run.t(d.header),
      footer: run.t(d.footer),
      options: (d.options || []).map((o) => ({ id: optionReplyId(node, o.id), title: run.t(o.title) })),
    });
    return { wait: { kind: 'options' } };
  },

  list: async (run, node) => {
    const d = run.data(node);
    await run.send.list({
      text: run.t(d.text),
      header: run.t(d.header),
      footer: run.t(d.footer),
      buttonText: run.t(d.buttonText) || 'Menu',
      sectionTitle: d.sectionTitle,
      options: (d.options || []).map((o) => ({ id: optionReplyId(node, o.id), title: run.t(o.title), description: run.t(o.description) })),
    });
    return { wait: { kind: 'options' } };
  },

  language: async (run, node) => {
    const d = node.data || {};
    const langs = run.flow.languages?.length ? run.flow.languages : ['en'];
    const options = langs.map((l) => ({ id: optionReplyId(node, l), title: d.labels?.[l] || LANGUAGE_LABELS[l] || l }));
    const payload = { text: d.text || 'Choose your language', options, buttonText: 'Language' };
    if (options.length <= 3) await run.send.buttons(payload);
    else await run.send.list(payload);
    return { wait: { kind: 'language' } };
  },

  question: async (run, node) => {
    await run.send.text(run.t(run.data(node).text));
    return { wait: { kind: 'question' } };
  },

  condition: async (run, node) => {
    const d = node.data || {};
    const raw = getPath(run.vars, String(d.variable).replace(/^\{\{\s*|\s*\}\}$/g, ''));
    const left = plainValue(raw).trim().toLowerCase();
    const right = run.t(d.value).trim().toLowerCase();
    const num = (v) => Number.parseFloat(v);
    const ops = {
      equals: () => left === right,
      not_equals: () => left !== right,
      contains: () => left.includes(right),
      exists: () => left !== '',
      not_exists: () => left === '',
      gt: () => num(left) > num(right),
      lt: () => num(left) < num(right),
    };
    const ok = Boolean(ops[d.operator]?.());
    return { next: ok ? 'true' : 'false', note: `${d.variable} ${d.operator} ${d.value ?? ''} -> ${ok}` };
  },

  set_variable: async (run, node) => {
    const d = node.data || {};
    setVar(run.session, d.variable, run.t(d.value));
    return { next: 'next' };
  },

  verify_customer: async (run) => {
    const c = await run.customer();
    return { next: c ? 'found' : 'not_found', note: c ? `customer ${c.id}` : 'not registered' };
  },

  show_orders: async (run, node) => {
    const d = run.data(node);
    const user = await run.requireCustomer();
    if (!user) return { end: 'not_registered' };

    const orders = await company.listOrdersForUser(user, { scope: d.scope || 'recent', limit: d.limit || 5 });
    setVar(run.session, 'orders_count', orders.length);
    if (orders.length === 0) {
      if (d.emptyText) await run.send.text(run.t(d.emptyText));
      return { next: 'none' };
    }
    const item = d.itemTemplate || '*{{orderId}}* · {{status}}\n{{brand}} {{model}}\n{{date}} {{time}}';
    const lines = orders.map((o, i) => interpolate(item, { ...orderVars(o), n: i + 1 }));
    const header = run.t(d.text);
    await run.send.text([header, ...lines].filter(Boolean).join('\n\n'));
    if (orders.length === 1) setVar(run.session, 'order', orderVars(orders[0]));
    return { next: 'found' };
  },

  company_choice: async (run, node) => {
    const d = run.data(node);
    const options = await loadChoices(run, d);
    if (options === null) return { end: 'not_registered' };
    if (options.length === 0) {
      if (d.emptyText) await run.send.text(run.t(d.emptyText));
      return { next: 'empty' };
    }
    const awaiting = { kind: 'choice', options, page: 0 };
    await sendChoicePage(run, node, awaiting);
    return { wait: awaiting };
  },

  create_order: async (run, node) => {
    const d = node.data || {};
    const user = await run.requireCustomer();
    if (!user) return { end: 'not_registered' };

    const m = d.mapping || {};
    const val = (key) => {
      const v = resolveValue(m[key], run.vars);
      return typeof v === 'object' && v !== null && !Array.isArray(v) ? v.value ?? v.title : v;
    };
    const rawServices = resolveValue(m.services, run.vars);
    const serviceList = (Array.isArray(rawServices) ? rawServices : [rawServices]).filter((s) => s != null && s !== '');

    try {
      const order = await company.createOrder(user, {
        selectedBrand: val('selectedBrand'),
        selectedModel: val('selectedModel'),
        cc: val('cc'),
        services: serviceList.map((s) => (typeof s === 'object' ? s.value ?? s.title : s)),
        serviceIds: serviceList.filter((s) => typeof s === 'object' && s.kind === 'service').map((s) => s.id),
        preferredDate: val('preferredDate'),
        preferredTime: val('preferredTime'),
        address: val('address'),
        city: val('city'),
        issues: val('issues'),
        serviceType: val('serviceType'),
      });
      setVar(run.session, d.saveAs || 'order', orderVars(order));
      return { next: 'success', note: `created ${order.orderId}` };
    } catch (error) {
      setVar(run.session, 'error', error.message);
      return { next: 'failed', note: error.message };
    }
  },

  cancel_order: async (run, node) => {
    const d = node.data || {};
    const user = await run.requireCustomer();
    if (!user) return { end: 'not_registered' };
    const ref = plainValue(getPath(run.vars, String(d.orderVar).replace(/^\{\{\s*|\s*\}\}$/g, '')));
    try {
      const order = await company.cancelOrder(user, ref, { reason: run.t(d.reason) || 'Cancelled by customer on WhatsApp' });
      setVar(run.session, 'order', orderVars(order));
      return { next: 'success', note: `cancelled ${order.orderId}` };
    } catch (error) {
      setVar(run.session, 'error', error.message);
      return { next: 'failed', note: error.message };
    }
  },

  handoff: async (run, node) => {
    const d = run.data(node);
    if (d.text) await run.send.text(run.t(d.text));
    const hours = Math.min(Math.max(Number(node.data?.pauseHours) || 24, 1), 168);
    const conversation = await Conversation.findOneAndUpdate(
      { ...own(run.scope), waId: run.waId },
      { $set: { botPausedUntil: new Date(Date.now() + hours * 3600000), handoff: { team: node.data?.team || 'Support', flowName: run.flow.name, at: new Date() } } },
      { returnDocument: 'after' }
    );
    if (conversation) {
      publish(run.scope, 'handoff', { conversation: toConversationDTO(conversation) });
    }
    return { end: 'handoff' };
  },

  end: async (run, node) => {
    const d = run.data(node);
    if (d.text) await run.send.text(run.t(d.text));
    return { end: 'completed' };
  },
};

/* ------------------------------------------------ dynamic company choices */

function nextDays(count, skipToday) {
  const out = [];
  const todayYmd = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const base = new Date(`${todayYmd}T12:00:00+05:30`);
  for (let i = skipToday ? 1 : 0; out.length < count; i += 1) {
    const d = new Date(base.getTime() + i * 86400000);
    const ymd = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const title = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
    out.push({ id: ymd, title, value: ymd, description: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : '' });
  }
  return out;
}

/** Options for a company_choice step; null when the customer must be registered and is not. */
async function loadChoices(run, d) {
  const varValue = (name) => plainValue(getPath(run.vars, String(name || '').replace(/^\{\{\s*|\s*\}\}$/g, '')));

  switch (d.source) {
    case 'brands':
      return (await company.listBrands()).map((b) => ({ id: b.id, title: b.name, value: b.name }));
    case 'models':
      return (await company.listModels(varValue(d.brandVar))).map((m) => ({ id: m.id, title: m.name, value: m.name }));
    case 'services':
      return (await company.listServices(varValue(d.brandVar), varValue(d.modelVar))).map((s) => ({
        id: s.id,
        kind: 'service',
        title: s.name,
        value: s.name,
        price: s.price,
        description: [s.price != null ? `₹${s.price}` : '', s.estimatedMinutes ? `~${s.estimatedMinutes} min` : ''].filter(Boolean).join(' · '),
      }));
    case 'dates':
      return nextDays(Math.min(Math.max(Number(d.days) || 7, 1), 30), Boolean(d.skipToday));
    case 'slots':
      return (await company.listSlots(varValue(d.dateVar))).map((s) => ({ id: s.id, title: s.label, value: s.value }));
    case 'orders': {
      const user = await run.requireCustomer();
      if (!user) return null;
      const orders = await company.listOrdersForUser(user, { scope: d.orderScope || 'cancellable', limit: 10 });
      return orders.map((o) => ({
        ...orderVars(o),
        id: o.orderId,
        description: [o.status, `${o.brand} ${o.model}`.trim(), fmtDate(o.preferredDate)].filter(Boolean).join(' · '),
      }));
    }
    default:
      return [];
  }
}

function choicePage(awaiting) {
  const all = awaiting.options || [];
  if (all.length <= 10) return { rows: all.map((o, i) => ({ o, i })), more: false };
  const page = awaiting.page || 0;
  const start = page * CHOICE_PAGE;
  const rows = all.slice(start, start + CHOICE_PAGE).map((o, k) => ({ o, i: start + k }));
  return { rows, more: start + CHOICE_PAGE < all.length };
}

async function sendChoicePage(run, node, awaiting) {
  const d = run.data(node);
  const { rows, more } = choicePage(awaiting);
  const options = rows.map(({ o, i }) => ({ id: `${node.id}${SEP}${i}`, title: o.title, description: o.description }));
  if (more) options.push({ id: `${node.id}${SEP}__more`, title: run.t(d.moreText) || 'More options ›' });
  await run.send.list({
    text: run.t(d.text),
    header: run.t(d.header),
    footer: run.t(d.footer),
    buttonText: run.t(d.buttonText) || 'Choose',
    options,
  });
}

/* ---------------------------------------------- step: reading the answer */

function pickOption(node, options, input) {
  if (input.replyId) {
    const [nid, oid] = input.replyId.split(SEP);
    if (nid === node.id) return options.find((o) => String(o.id) === oid) || null;
  }
  const t = normalize(input.text);
  if (!t) return null;
  const byTitle = options.find((o) => normalize(o.title) === t);
  if (byTitle) return byTitle;
  const n = Number.parseInt(t, 10);
  if (String(n) === t && n >= 1 && n <= options.length) return options[n - 1];
  return null;
}

const DEFAULT_ERRORS = {
  text: 'Please type your answer.',
  number: 'Please reply with a number, e.g. 150.',
  email: 'That does not look like an email address. Please try again.',
  phone: 'Please send a valid phone number with country code.',
  date: 'Please send a date like 25/12/2026.',
};

function parseAnswer(type, input) {
  const text = input.text;
  switch (type || 'text') {
    case 'any':
      return { ok: true, value: text || `[${input.kind}]` };
    case 'number': {
      const m = /-?\d+(?:\.\d+)?/.exec(text.replace(/,/g, ''));
      return m ? { ok: true, value: m[0] } : { ok: false };
    }
    case 'email':
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text) ? { ok: true, value: text.toLowerCase() } : { ok: false };
    case 'phone': {
      const d = text.replace(/\D/g, '');
      return d.length >= 8 && d.length <= 15 ? { ok: true, value: d } : { ok: false };
    }
    case 'date': {
      let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(text);
      let ymd = null;
      if (m) {
        const y = m[3].length === 2 ? `20${m[3]}` : m[3];
        ymd = `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      } else if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text))) {
        ymd = text;
      }
      const d = ymd && new Date(`${ymd}T12:00:00+05:30`);
      return d && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === ymd ? { ok: true, value: ymd } : { ok: false };
    }
    default:
      return text.length >= 1 ? { ok: true, value: text.slice(0, 1000) } : { ok: false };
  }
}

const ANSWERS = {
  buttons: async (run, node, input) => {
    const d = run.data(node);
    const opt = pickOption(node, (d.options || []).map((o) => ({ ...o, title: run.t(o.title) })), input);
    if (!opt) return { retry: d.errorText || run.flow.settings?.invalidReplyText };
    if (d.saveAs) setVar(run.session, d.saveAs, { id: opt.id, title: opt.title, value: opt.value || opt.title });
    return { next: String(opt.id) };
  },

  list: async (run, node, input) => ANSWERS.buttons(run, node, input),

  language: async (run, node, input) => {
    const d = node.data || {};
    const langs = run.flow.languages?.length ? run.flow.languages : ['en'];
    const options = langs.map((l) => ({ id: l, title: d.labels?.[l] || LANGUAGE_LABELS[l] || l }));
    const opt = pickOption(node, options, input);
    if (!opt) return { retry: d.errorText || run.flow.settings?.invalidReplyText };
    run.session.language = opt.id;
    setVar(run.session, 'language', opt.id);
    return { next: 'next' };
  },

  question: async (run, node, input) => {
    const d = run.data(node);
    const parsed = parseAnswer(d.inputType, input);
    if (!parsed.ok) return { retry: d.errorText || DEFAULT_ERRORS[d.inputType] || DEFAULT_ERRORS.text };
    setVar(run.session, d.saveAs, parsed.value);
    return { next: 'next' };
  },

  company_choice: async (run, node, input, awaiting) => {
    const d = run.data(node);
    if (input.replyId === `${node.id}${SEP}__more` || (normalize(input.text) && normalize(input.text) === normalize(run.t(d.moreText) || 'More options ›'))) {
      return { page: (awaiting.page || 0) + 1 };
    }
    const all = awaiting.options || [];
    let opt = null;
    if (input.replyId?.startsWith(`${node.id}${SEP}`)) {
      opt = all[Number(input.replyId.split(SEP)[1])] || null;
    } else {
      const t = normalize(input.text);
      opt = all.find((o) => normalize(o.title) === t) || null;
      const n = Number.parseInt(t, 10);
      if (!opt && String(n) === t) {
        const { rows } = choicePage(awaiting);
        opt = rows[n - 1]?.o || null;
      }
    }
    if (!opt) return { retry: d.errorText || run.flow.settings?.invalidReplyText };
    setVar(run.session, d.saveAs, opt);
    return { next: 'selected' };
  },
};

/* -------------------------------------------------------------- entry */

async function handle({ scope, waId, msg, profileName }) {
  if (['reaction', 'system', 'unsupported', 'order'].includes(msg?.type)) return;

  const conversation = await Conversation.findOne({ ...own(scope), waId }).select('botPausedUntil').lean();
  if (conversation?.botPausedUntil && conversation.botPausedUntil.getTime() > Date.now()) return;

  const input = readInput(msg);
  const flows = await Flow.find({ ...own(scope), status: 'active' }).sort({ updatedAt: -1 }).lean();

  let session = await FlowSession.findOne({ ...own(scope), waId, status: 'active' }).sort({ _id: -1 });
  if (session && session.expiresAt.getTime() < Date.now()) {
    session.status = 'ended';
    session.endReason = 'expired';
    session.endedAt = new Date();
    await session.save();
    session = null;
  }

  // Taps on the bot's own buttons answer the session; they never count as trigger keywords.
  const botReply = Boolean(session && input.replyId && input.replyId.includes(SEP));
  const triggered = botReply ? null : matchTrigger(flows, input.text, { hasSession: Boolean(session) });

  if (session && !triggered) {
    const flow = flows.find((f) => String(f._id) === String(session.flow));
    if (!flow) {
      session.status = 'ended';
      session.endReason = 'flow_changed';
      session.endedAt = new Date();
      await session.save();
      return;
    }
    const run = new Run({ scope, waId, profileName, flow, session });
    await run.resume(input);
    return;
  }

  if (!triggered) return;
  if (session) {
    session.status = 'ended';
    session.endReason = 'restarted';
    session.endedAt = new Date();
    await session.save();
  }

  const graph = graphOf(triggered);
  if (!graph.start) return;

  const minutes = triggered.settings?.sessionTimeoutMinutes || 30;
  const fresh = await FlowSession.create({
    ...own(scope),
    flow: triggered._id,
    waId,
    language: triggered.languages?.[0] || 'en',
    vars: {
      contact: { name: profileName || '', phone: `+${waId}`, waId },
      language: triggered.languages?.[0] || 'en',
      trigger: input.text,
    },
    expiresAt: new Date(Date.now() + minutes * 60000),
  });
  await Flow.updateOne({ _id: triggered._id }, { $inc: { 'stats.runs': 1 }, $set: { 'stats.lastRunAt': new Date() } });

  const run = new Run({ scope, waId, profileName, flow: triggered, session: fresh });
  await run.runFrom(graph.start.id);
}

/** Called by the webhook for every stored inbound message. Never throws. */
function handleInbound(args) {
  return withLock(`${scopeKey(args.scope)}:${args.waId}`, () => handle(args)).catch((error) => {
    console.error('[flows] inbound handling failed:', error.message);
  });
}

module.exports = { handleInbound, matchTrigger, parseAnswer, readInput, LANGUAGE_LABELS };

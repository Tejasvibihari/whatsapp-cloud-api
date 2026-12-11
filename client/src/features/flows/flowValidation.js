import { LIMITS, NODE_TYPES } from './nodeCatalog';

const VAR_RE = /^[a-zA-Z_][a-zA-Z0-9_]{0,39}$/;
const str = (v) => (typeof v === 'string' ? v : '');

/**
 * Same rules as the server (flow.nodes.js validateGraph). Errors block turning
 * the flow on; warnings are advice. Returns { errors, warnings, byNode }.
 */
export function validateFlow(nodes, edges) {
  const errors = [];
  const warnings = [];
  const err = (nodeId, message) => errors.push({ nodeId, message, level: 'error' });
  const warn = (nodeId, message) => warnings.push({ nodeId, message, level: 'warning' });

  const starts = nodes.filter((n) => n.type === 'start');
  if (starts.length === 0) err(null, 'Add a Start step');
  if (starts.length > 1) err(starts[1].id, 'A flow can have only one Start step');

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out = new Set();
  const incoming = new Set();
  for (const e of edges) {
    const src = byId.get(e.source);
    if (!src || !byId.has(e.target)) continue;
    const handles = NODE_TYPES[src.type]?.outputs(src.data || {}).map((h) => h.id) ?? [];
    if (!handles.includes(String(e.sourceHandle))) continue;
    out.add(`${e.source}:${e.sourceHandle}`);
    incoming.add(e.target);
  }

  for (const n of nodes) {
    const d = n.data || {};
    const type = NODE_TYPES[n.type];
    if (!type) {
      err(n.id, 'Unknown step type');
      continue;
    }
    if (n.type !== 'start' && !incoming.has(n.id)) warn(n.id, 'Nothing leads here, so this step never runs');
    const loose = type.outputs(d).filter((h) => !out.has(`${n.id}:${h.id}`));
    if (loose.length) warn(n.id, loose.length === 1 && !loose[0].label ? 'Not connected to a next step; the chat ends here' : `Not connected: ${loose.map((h) => h.label || 'next').join(', ')}`);

    switch (n.type) {
      case 'start':
        if (d.triggerType !== 'any' && !(d.keywords || []).some((k) => str(k).trim())) err(n.id, 'Add at least one keyword');
        break;
      case 'message':
        if (!str(d.text).trim()) err(n.id, 'Write the message');
        break;
      case 'buttons':
      case 'list': {
        const isList = n.type === 'list';
        const max = isList ? LIMITS.listRows : LIMITS.buttons;
        const titleMax = isList ? LIMITS.rowTitle : LIMITS.buttonTitle;
        if (!str(d.text).trim()) err(n.id, 'Write the message above the options');
        const opts = d.options || [];
        if (!opts.length) err(n.id, 'Add at least one option');
        if (opts.length > max) err(n.id, `At most ${max} ${isList ? 'rows' : 'buttons'}`);
        const seen = new Set();
        for (const o of opts) {
          const t = str(o.title).trim();
          if (!t) err(n.id, 'An option has no title');
          else if (t.length > titleMax) err(n.id, `“${t}” is over ${titleMax} characters`);
          if (seen.has(t.toLowerCase())) err(n.id, `Two options are called “${t}”`);
          seen.add(t.toLowerCase());
        }
        if (d.saveAs && !VAR_RE.test(d.saveAs)) err(n.id, 'Variable names use letters, numbers and _');
        break;
      }
      case 'question':
        if (!str(d.text).trim()) err(n.id, 'Write the question');
        if (!VAR_RE.test(str(d.saveAs))) err(n.id, 'Name the variable the answer is saved in');
        break;
      case 'language':
        if (!str(d.text).trim()) err(n.id, 'Write the language question');
        break;
      case 'condition':
        if (!str(d.variable).trim()) err(n.id, 'Choose a variable to check');
        break;
      case 'set_variable':
        if (!VAR_RE.test(str(d.variable))) err(n.id, 'Name the variable');
        break;
      case 'company_choice':
        if (!str(d.text).trim()) err(n.id, 'Write the message above the list');
        if (!VAR_RE.test(str(d.saveAs))) err(n.id, 'Name the variable the choice is saved in');
        if (d.source === 'models' && !d.brandVar) err(n.id, 'Choose the brand variable');
        if (d.source === 'slots' && !d.dateVar) err(n.id, 'Choose the date variable');
        break;
      case 'cancel_order':
        if (!d.orderVar) err(n.id, 'Choose the variable that holds the order');
        break;
      default:
        break;
    }
  }

  const byNode = {};
  for (const i of [...errors, ...warnings]) {
    if (!i.nodeId) continue;
    (byNode[i.nodeId] ||= []).push(i);
  }
  return { errors, warnings, byNode };
}

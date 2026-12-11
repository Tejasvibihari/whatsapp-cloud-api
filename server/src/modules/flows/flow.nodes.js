/**
 * Node catalog shared by the validator and the engine. The client has a
 * matching catalog in client/src/features/flows/nodeCatalog.js.
 *
 *   outputs(data) -> the handle ids an edge can leave this node from
 *   terminal      -> the session ends after this node
 */
const LIMITS = {
  body: 1024,
  header: 60,
  footer: 60,
  buttonTitle: 20,
  buttons: 3,
  listRows: 10,
  rowTitle: 24,
  rowDescription: 72,
  listButton: 20,
};

const optionIds = (d) => (Array.isArray(d?.options) ? d.options.map((o) => String(o.id)) : []);

const NODE_TYPES = {
  start: { outputs: () => ['next'] },
  message: { outputs: () => ['next'] },
  buttons: { outputs: optionIds },
  list: { outputs: optionIds },
  question: { outputs: () => ['next'] },
  language: { outputs: () => ['next'] },
  condition: { outputs: () => ['true', 'false'] },
  set_variable: { outputs: () => ['next'] },
  verify_customer: { outputs: () => ['found', 'not_found'] },
  show_orders: { outputs: () => ['found', 'none'] },
  company_choice: { outputs: () => ['selected', 'empty'] },
  create_order: { outputs: () => ['success', 'failed'] },
  cancel_order: { outputs: () => ['success', 'failed'] },
  handoff: { outputs: () => [], terminal: true },
  end: { outputs: () => [], terminal: true },
};

const COMPANY_SOURCES = ['brands', 'models', 'services', 'dates', 'slots', 'orders'];
const ORDER_SCOPES = ['recent', 'upcoming', 'active', 'completed', 'cancellable'];
const INPUT_TYPES = ['text', 'number', 'email', 'phone', 'date', 'any'];
const OPERATORS = ['equals', 'not_equals', 'contains', 'exists', 'not_exists', 'gt', 'lt'];
const VAR_RE = /^[a-zA-Z_][a-zA-Z0-9_]{0,39}$/;

const str = (v) => (typeof v === 'string' ? v : '');

/**
 * Checks a graph. `errors` block publishing; `warnings` are shown but allowed.
 * Each issue: { nodeId, message }.
 */
function validateGraph({ nodes, edges }) {
  const errors = [];
  const warnings = [];
  const err = (nodeId, message) => errors.push({ nodeId, message });
  const warn = (nodeId, message) => warnings.push({ nodeId, message });

  if (!Array.isArray(nodes) || !Array.isArray(edges)) {
    return { errors: [{ nodeId: null, message: 'Flow must have nodes and edges' }], warnings };
  }

  const byId = new Map();
  for (const n of nodes) {
    if (!n || typeof n.id !== 'string' || !n.id) {
      err(null, 'A node is missing its id');
      continue;
    }
    if (byId.has(n.id)) err(n.id, 'Two nodes share the same id');
    if (!NODE_TYPES[n.type]) err(n.id, `Unknown node type "${n.type}"`);
    byId.set(n.id, n);
  }

  const starts = nodes.filter((n) => n?.type === 'start');
  if (starts.length !== 1) err(starts[1]?.id ?? null, 'A flow needs exactly one Start node');

  const outgoing = new Map();
  const incoming = new Set();
  for (const e of edges) {
    const src = byId.get(e?.source);
    const tgt = byId.get(e?.target);
    if (!src || !tgt) {
      err(null, 'A connection points to a node that no longer exists');
      continue;
    }
    const handles = NODE_TYPES[src.type]?.outputs(src.data || {}) || [];
    if (!handles.includes(String(e.sourceHandle))) {
      err(src.id, 'A connection leaves from an output that no longer exists');
      continue;
    }
    const key = `${src.id}:${e.sourceHandle}`;
    if (outgoing.has(key)) err(src.id, 'One output is connected to two nodes; keep one');
    outgoing.set(key, tgt.id);
    incoming.add(tgt.id);
  }

  for (const n of byId.values()) {
    const d = n.data || {};
    const type = NODE_TYPES[n.type];
    if (!type) continue;

    if (n.type !== 'start' && !incoming.has(n.id)) warn(n.id, 'Nothing leads to this step, so it never runs');
    const loose = type.outputs(d).filter((h) => !outgoing.has(`${n.id}:${h}`));
    if (loose.length) warn(n.id, `${loose.length === 1 ? 'An output is' : `${loose.length} outputs are`} not connected; the conversation ends there`);

    switch (n.type) {
      case 'start':
        if (d.triggerType !== 'any' && !(Array.isArray(d.keywords) && d.keywords.some((k) => str(k).trim()))) {
          err(n.id, 'Add at least one keyword, or start on any message');
        }
        break;
      case 'message':
        if (!str(d.text).trim()) err(n.id, 'Write the message text');
        if (str(d.text).length > 4096) err(n.id, 'Message is longer than 4096 characters');
        break;
      case 'buttons':
      case 'list': {
        const isList = n.type === 'list';
        const max = isList ? LIMITS.listRows : LIMITS.buttons;
        const titleMax = isList ? LIMITS.rowTitle : LIMITS.buttonTitle;
        if (!str(d.text).trim()) err(n.id, 'Write the message shown above the options');
        if (str(d.text).length > LIMITS.body) err(n.id, `Message text is longer than ${LIMITS.body} characters`);
        const opts = Array.isArray(d.options) ? d.options : [];
        if (opts.length === 0) err(n.id, 'Add at least one option');
        if (opts.length > max) err(n.id, `WhatsApp allows at most ${max} ${isList ? 'list rows' : 'buttons'}`);
        const titles = new Set();
        for (const o of opts) {
          const t = str(o.title).trim();
          if (!t) err(n.id, 'Every option needs a title');
          else if (t.length > titleMax) err(n.id, `Option "${t}" is longer than ${titleMax} characters`);
          if (titles.has(t.toLowerCase())) err(n.id, `Two options are called "${t}"`);
          titles.add(t.toLowerCase());
        }
        if (isList && str(d.buttonText).length > LIMITS.listButton) err(n.id, `Menu button text is longer than ${LIMITS.listButton} characters`);
        if (d.saveAs && !VAR_RE.test(d.saveAs)) err(n.id, 'Variable name can use letters, numbers and _ only');
        break;
      }
      case 'question':
        if (!str(d.text).trim()) err(n.id, 'Write the question');
        if (!VAR_RE.test(str(d.saveAs))) err(n.id, 'Choose a variable name to save the answer in');
        if (d.inputType && !INPUT_TYPES.includes(d.inputType)) err(n.id, 'Unknown answer type');
        break;
      case 'language':
        if (!str(d.text).trim()) err(n.id, 'Write the language question');
        break;
      case 'condition':
        if (!str(d.variable).trim()) err(n.id, 'Choose the variable to check');
        if (!OPERATORS.includes(d.operator)) err(n.id, 'Choose how to compare');
        break;
      case 'set_variable':
        if (!VAR_RE.test(str(d.variable))) err(n.id, 'Choose a variable name');
        break;
      case 'show_orders':
        if (!ORDER_SCOPES.includes(d.scope)) err(n.id, 'Choose which orders to show');
        break;
      case 'company_choice':
        if (!COMPANY_SOURCES.includes(d.source)) err(n.id, 'Choose what the customer picks from');
        if (!str(d.text).trim()) err(n.id, 'Write the message shown above the list');
        if (!VAR_RE.test(str(d.saveAs))) err(n.id, 'Choose a variable name to save the choice in');
        if (d.source === 'models' && !str(d.brandVar)) err(n.id, 'Choose the variable that holds the brand');
        if (d.source === 'slots' && !str(d.dateVar)) err(n.id, 'Choose the variable that holds the date');
        break;
      case 'create_order':
        if (!d.mapping || typeof d.mapping !== 'object') err(n.id, 'Map the booking fields');
        break;
      case 'cancel_order':
        if (!str(d.orderVar)) err(n.id, 'Choose the variable that holds the order to cancel');
        break;
      default:
        break;
    }
  }

  return { errors, warnings };
}

/* ------------------------------------------------------------- templating */

function getPath(obj, path) {
  return String(path)
    .split('.')
    .reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
}

/** Display text for a variable value: selections show their title, arrays join. */
function displayValue(v) {
  if (v == null) return '';
  if (Array.isArray(v)) return v.map(displayValue).filter(Boolean).join(', ');
  if (typeof v === 'object') return String(v.title ?? v.name ?? v.value ?? '');
  return String(v);
}

/** "Hi {{customer.firstName}}" -> "Hi Ravi". Unknown variables become empty. */
function interpolate(text, vars) {
  return str(text).replace(/\{\{\s*([a-zA-Z_][\w.]*)\s*\}\}/g, (_, path) => displayValue(getPath(vars, path)));
}

/**
 * For field mapping: "{{brand}}" alone returns the raw value (object, array),
 * anything else is interpolated to text.
 */
function resolveValue(expr, vars) {
  const only = /^\s*\{\{\s*([a-zA-Z_][\w.]*)\s*\}\}\s*$/.exec(str(expr));
  if (only) return getPath(vars, only[1]);
  return interpolate(expr, vars);
}

/** Node data with the session language applied (data.i18n[lang] overrides). */
function localize(data, lang) {
  const t = lang && data?.i18n?.[lang];
  if (!t) return data;
  const out = { ...data };
  for (const key of ['text', 'header', 'footer', 'buttonText', 'errorText', 'emptyText', 'itemTemplate', 'moreText']) {
    if (str(t[key]).trim()) out[key] = t[key];
  }
  if (Array.isArray(data.options) && t.options) {
    out.options = data.options.map((o) => (str(t.options[o.id]).trim() ? { ...o, title: t.options[o.id] } : o));
  }
  return out;
}

module.exports = {
  NODE_TYPES,
  LIMITS,
  COMPANY_SOURCES,
  ORDER_SCOPES,
  INPUT_TYPES,
  OPERATORS,
  VAR_RE,
  validateGraph,
  interpolate,
  resolveValue,
  displayValue,
  getPath,
  localize,
};

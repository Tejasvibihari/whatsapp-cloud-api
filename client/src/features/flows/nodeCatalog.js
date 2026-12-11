import {
  Ban,
  CalendarCheck,
  CircleStop,
  Equal,
  GitBranch,
  Headset,
  Languages,
  List,
  ListChecks,
  MessageCircleQuestion,
  MessageSquareText,
  PackageSearch,
  SquareMousePointer,
  UserCheck,
  Zap,
} from 'lucide-react';

/**
 * Every step type the builder offers. Mirrors server/src/modules/flows/flow.nodes.js:
 * the `outputs` here must match the handle ids the server engine follows.
 */

export const LIMITS = { body: 1024, buttonTitle: 20, buttons: 3, listRows: 10, rowTitle: 24, rowDescription: 72, listButton: 20, header: 60, footer: 60 };

export const CATEGORIES = [
  { id: 'send', label: 'Talk to the customer' },
  { id: 'company', label: 'Company data' },
  { id: 'logic', label: 'Logic' },
  { id: 'finish', label: 'Finish' },
];

/** Tailwind classes per category (tokens from index.css). */
export const TONES = {
  trigger: { chip: 'bg-accent-soft text-accent-ink', bar: 'bg-accent' },
  send: { chip: 'bg-info-soft text-info-ink', bar: 'bg-info' },
  company: { chip: 'bg-data-soft text-data-ink', bar: 'bg-data' },
  logic: { chip: 'bg-warning-soft text-warning-ink', bar: 'bg-warning' },
  finish: { chip: 'bg-raised text-ink-2', bar: 'bg-ink-3' },
};

let seq = 0;
export const uid = (prefix = 'n') => `${prefix}_${Date.now().toString(36).slice(-4)}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

const options = (data) => (data.options || []).map((o) => ({ id: String(o.id), label: o.title || 'Untitled option' }));
const NEXT = () => [{ id: 'next', label: '' }];

export const ORDER_SCOPES = [
  { value: 'recent', label: 'Most recent orders' },
  { value: 'active', label: 'Active orders (not completed or cancelled)' },
  { value: 'upcoming', label: 'Upcoming bookings (today or later)' },
  { value: 'completed', label: 'Completed orders' },
  { value: 'cancellable', label: 'Orders that can still be cancelled' },
];

export const CHOICE_SOURCES = [
  { value: 'brands', label: 'Bike brands' },
  { value: 'models', label: 'Models of a brand' },
  { value: 'services', label: 'Services for a brand and model' },
  { value: 'dates', label: 'Upcoming dates' },
  { value: 'slots', label: 'Booking time slots for a date' },
  { value: 'orders', label: "The customer's own orders" },
];

export const INPUT_TYPES = [
  { value: 'text', label: 'Any text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date (DD/MM/YYYY)' },
  { value: 'email', label: 'Email address' },
  { value: 'phone', label: 'Phone number' },
  { value: 'any', label: 'Anything, including photos' },
];

export const OPERATORS = [
  { value: 'equals', label: 'is' },
  { value: 'not_equals', label: 'is not' },
  { value: 'contains', label: 'contains' },
  { value: 'exists', label: 'has a value' },
  { value: 'not_exists', label: 'is empty' },
  { value: 'gt', label: 'is greater than' },
  { value: 'lt', label: 'is less than' },
];

export const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिंदी (Hindi)' },
  { value: 'bn', label: 'বাংলা (Bengali)' },
  { value: 'mr', label: 'मराठी (Marathi)' },
  { value: 'ta', label: 'தமிழ் (Tamil)' },
  { value: 'te', label: 'తెలుగు (Telugu)' },
  { value: 'gu', label: 'ગુજરાતી (Gujarati)' },
  { value: 'kn', label: 'ಕನ್ನಡ (Kannada)' },
  { value: 'pa', label: 'ਪੰਜਾਬੀ (Punjabi)' },
  { value: 'ur', label: 'اردو (Urdu)' },
];
export const LANGUAGE_NAMES = Object.fromEntries(LANGUAGE_OPTIONS.map((l) => [l.value, l.label.split(' (')[0]]));

/** Fields of an order the Create order step can fill, in display order. */
export const ORDER_FIELDS = [
  { key: 'selectedBrand', label: 'Bike brand', required: true, placeholder: '{{brand}}' },
  { key: 'selectedModel', label: 'Bike model', required: true, placeholder: '{{model}}' },
  { key: 'cc', label: 'Engine cc', required: true, placeholder: '{{cc}}' },
  { key: 'services', label: 'Service', required: true, placeholder: '{{service}}' },
  { key: 'preferredDate', label: 'Date', required: true, placeholder: '{{date}}', hint: 'A date picked from "Upcoming dates" or typed as YYYY-MM-DD' },
  { key: 'preferredTime', label: 'Time slot', required: true, placeholder: '{{slot}}' },
  { key: 'address', label: 'Address', required: true, placeholder: '{{address}}' },
  { key: 'city', label: 'City', required: true, placeholder: '{{city}}' },
  { key: 'issues', label: 'Problem description', placeholder: '{{issues}}' },
];

const scopeLabel = (v) => ORDER_SCOPES.find((s) => s.value === v)?.label ?? 'Orders';
const sourceLabel = (v) => CHOICE_SOURCES.find((s) => s.value === v)?.label ?? 'Choose a source';

export const NODE_TYPES = {
  start: {
    label: 'Start',
    description: 'When a customer sends a keyword',
    icon: Zap,
    category: 'trigger',
    defaults: () => ({ triggerType: 'keyword', keywords: ['hi'], match: 'exact' }),
    outputs: NEXT,
    summary: (d) =>
      d.triggerType === 'any' ? 'Any message that no other flow handles' : `Keyword: ${(d.keywords || []).join(', ') || '—'}${d.match === 'contains' ? ' (anywhere in message)' : ''}`,
  },
  message: {
    label: 'Send message',
    description: 'Text with variables like {{customer.name}}',
    icon: MessageSquareText,
    category: 'send',
    defaults: () => ({ text: '' }),
    outputs: NEXT,
    summary: (d) => d.text,
  },
  buttons: {
    label: 'Reply buttons',
    description: 'Up to 3 buttons, each with its own path',
    icon: SquareMousePointer,
    category: 'send',
    defaults: () => ({ text: '', options: [{ id: uid('o'), title: 'Yes' }, { id: uid('o'), title: 'No' }] }),
    outputs: options,
    summary: (d) => d.text,
  },
  list: {
    label: 'Menu list',
    description: 'Up to 10 choices in a WhatsApp list',
    icon: List,
    category: 'send',
    defaults: () => ({ text: '', buttonText: 'Menu', options: [{ id: uid('o'), title: 'Option 1' }, { id: uid('o'), title: 'Option 2' }] }),
    outputs: options,
    summary: (d) => d.text,
  },
  question: {
    label: 'Ask a question',
    description: 'Wait for an answer and save it',
    icon: MessageCircleQuestion,
    category: 'send',
    defaults: () => ({ text: '', inputType: 'text', saveAs: '' }),
    outputs: NEXT,
    summary: (d) => d.text,
  },
  language: {
    label: 'Choose language',
    description: 'Customer picks a language for the rest of the chat',
    icon: Languages,
    category: 'send',
    defaults: () => ({ text: 'Please choose your language.' }),
    outputs: NEXT,
    summary: (d) => d.text,
  },
  verify_customer: {
    label: 'Check registered number',
    description: 'Is this WhatsApp number a customer in the app?',
    icon: UserCheck,
    category: 'company',
    defaults: () => ({}),
    outputs: () => [
      { id: 'found', label: 'Registered' },
      { id: 'not_found', label: 'Not registered' },
    ],
    summary: () => 'Looks up the sender’s number in the company database',
  },
  show_orders: {
    label: 'Show orders',
    description: 'Send the customer a list of their orders',
    icon: PackageSearch,
    category: 'company',
    defaults: () => ({ scope: 'recent', limit: 5, text: '*Your recent orders*', emptyText: 'You have no orders yet.' }),
    outputs: () => [
      { id: 'found', label: 'Has orders' },
      { id: 'none', label: 'No orders' },
    ],
    summary: (d) => `${scopeLabel(d.scope)} · up to ${d.limit || 5}`,
  },
  company_choice: {
    label: 'Pick from company data',
    description: 'Brands, models, services, dates, slots or orders',
    icon: ListChecks,
    category: 'company',
    defaults: () => ({ source: 'brands', text: '', buttonText: 'Choose', saveAs: '' }),
    outputs: () => [
      { id: 'selected', label: 'Picked' },
      { id: 'empty', label: 'Nothing to show' },
    ],
    summary: (d) => `${sourceLabel(d.source)}${d.saveAs ? ` → {{${d.saveAs}}}` : ''}`,
  },
  create_order: {
    label: 'Create order',
    description: 'Book a service in the company app',
    icon: CalendarCheck,
    category: 'company',
    defaults: () => ({
      saveAs: 'order',
      mapping: {
        selectedBrand: '{{brand}}',
        selectedModel: '{{model}}',
        cc: '{{cc}}',
        services: '{{service}}',
        preferredDate: '{{date}}',
        preferredTime: '{{slot}}',
        address: '{{address}}',
        city: '{{city}}',
        issues: '',
        serviceType: 'Schedule Repair',
      },
    }),
    outputs: () => [
      { id: 'success', label: 'Booked' },
      { id: 'failed', label: 'Failed' },
    ],
    summary: (d) => `Saves the booking as {{${d.saveAs || 'order'}}}`,
  },
  cancel_order: {
    label: 'Cancel order',
    description: 'Cancel one of the customer’s orders',
    icon: Ban,
    category: 'company',
    defaults: () => ({ orderVar: '', reason: 'Cancelled by customer on WhatsApp' }),
    outputs: () => [
      { id: 'success', label: 'Cancelled' },
      { id: 'failed', label: 'Failed' },
    ],
    summary: (d) => (d.orderVar ? `Cancels {{${d.orderVar}}}` : 'Choose the order variable'),
  },
  condition: {
    label: 'Condition',
    description: 'Branch on a variable',
    icon: GitBranch,
    category: 'logic',
    defaults: () => ({ variable: '', operator: 'equals', value: '' }),
    outputs: () => [
      { id: 'true', label: 'Yes' },
      { id: 'false', label: 'No' },
    ],
    summary: (d) => (d.variable ? `{{${d.variable}}} ${OPERATORS.find((o) => o.value === d.operator)?.label ?? ''} ${['exists', 'not_exists'].includes(d.operator) ? '' : `“${d.value ?? ''}”`}` : 'No rule yet'),
  },
  set_variable: {
    label: 'Set variable',
    description: 'Store a value to use later',
    icon: Equal,
    category: 'logic',
    defaults: () => ({ variable: '', value: '' }),
    outputs: NEXT,
    summary: (d) => (d.variable ? `{{${d.variable}}} = ${d.value || '""'}` : 'No variable yet'),
  },
  handoff: {
    label: 'Talk to customer care',
    description: 'Hand the chat to your team and pause the bot',
    icon: Headset,
    category: 'finish',
    defaults: () => ({ text: 'Connecting you to our customer care team. Someone will reply here shortly.', team: 'Support', pauseHours: 24 }),
    outputs: () => [],
    summary: (d) => `${d.team || 'Support'} team · bot paused ${d.pauseHours || 24}h`,
  },
  end: {
    label: 'End conversation',
    description: 'Optional goodbye, then stop',
    icon: CircleStop,
    category: 'finish',
    defaults: () => ({ text: '' }),
    outputs: () => [],
    summary: (d) => d.text || 'Ends silently',
  },
};

export const PALETTE = CATEGORIES.map((c) => ({
  ...c,
  types: Object.entries(NODE_TYPES)
    .filter(([, t]) => t.category === c.id)
    .map(([type]) => type),
}));

/** Variables every flow has, grouped for the variable picker. */
export const BUILTIN_VARIABLES = [
  { name: 'contact.name', label: 'WhatsApp profile name' },
  { name: 'contact.phone', label: 'WhatsApp number' },
  { name: 'language', label: 'Chosen language code' },
  { name: 'customer.name', label: 'Customer full name', needs: 'verify' },
  { name: 'customer.firstName', label: 'Customer first name', needs: 'verify' },
  { name: 'customer.phone', label: 'Registered phone', needs: 'verify' },
  { name: 'customer.email', label: 'Email', needs: 'verify' },
  { name: 'customer.city', label: 'City', needs: 'verify' },
  { name: 'customer.address', label: 'Address', needs: 'verify' },
  { name: 'order.orderId', label: 'Order ID (after create / cancel)' },
  { name: 'order.status', label: 'Order status' },
  { name: 'order.date', label: 'Order date' },
  { name: 'order.time', label: 'Order time slot' },
  { name: 'error', label: 'Why the last step failed' },
];

/** Variables a node saves, from its own settings. */
export function savedVariables(node) {
  const d = node.data || {};
  switch (node.type) {
    case 'buttons':
    case 'list':
    case 'question':
    case 'company_choice':
      return d.saveAs ? [d.saveAs] : [];
    case 'set_variable':
      return d.variable ? [d.variable] : [];
    case 'create_order':
      return [d.saveAs || 'order'];
    default:
      return [];
  }
}

export function collectVariables(nodes) {
  const custom = new Map();
  for (const n of nodes) {
    for (const v of savedVariables(n)) {
      if (!custom.has(v)) custom.set(v, `${NODE_TYPES[n.type]?.label ?? n.type}`);
    }
    if (n.type === 'company_choice' && n.data?.source === 'orders' && n.data?.saveAs) {
      custom.set(`${n.data.saveAs}.orderId`, 'Picked order id');
      custom.set(`${n.data.saveAs}.status`, 'Picked order status');
    }
  }
  return [
    ...[...custom.entries()].map(([name, label]) => ({ name, label: `Saved by ${label}`, custom: true })),
    ...BUILTIN_VARIABLES,
  ];
}

import { Clock, FileText, GitBranch, Headset, MessageSquareText, Tag, Zap } from 'lucide-react';

const EVENTS = {
  'order.shipped': 'Order status changes to shipped',
  'cart.idle': 'Cart idle',
  'message.keyword': 'Inbound message contains a keyword',
  'message.received': 'Any inbound message',
  'payment.pending': 'Payment pending',
  'contact.tagged': 'Contact gets a tag',
};

export const TRIGGER_EVENTS = Object.entries(EVENTS).map(([value, label]) => ({ value, label }));

/** Icon, label, default config and one-line summary for each step type. */
export const STEP_META = {
  trigger: { icon: Zap, label: 'Trigger', defaults: { event: 'message.received' }, summary: (c) => EVENTS[c.event] + (c.keyword ? ` “${c.keyword}”` : '') + (c.tag ? ` ${c.tag}` : '') },
  message: { icon: MessageSquareText, label: 'Send message', defaults: { text: '' }, summary: (c) => c.text || 'No text yet' },
  template: { icon: FileText, label: 'Send template', defaults: { templateName: '' }, summary: (c) => c.templateName || 'No template chosen' },
  wait: { icon: Clock, label: 'Wait', defaults: { amount: 1, unit: 'hours' }, summary: (c) => `${c.amount} ${c.amount === 1 ? c.unit.replace(/s$/, '') : c.unit}` },
  condition: { icon: GitBranch, label: 'Condition', defaults: { rule: '' }, summary: (c) => (c.rule ? `Continue if: ${c.rule}` : 'No rule yet') },
  tag: { icon: Tag, label: 'Add tag', defaults: { tag: '' }, summary: (c) => (c.tag ? `Tag contact ${c.tag}` : 'No tag chosen') },
  handoff: { icon: Headset, label: 'Hand off to agent', defaults: { team: 'Support' }, summary: (c) => `Assign to ${c.team} team, stop automation` },
};

export const ADDABLE_STEPS = ['message', 'template', 'wait', 'condition', 'tag', 'handoff'];

/** A step is incomplete when its required field is empty. */
export const isStepIncomplete = (s) =>
  (s.type === 'message' && !s.config.text?.trim()) ||
  (s.type === 'template' && !s.config.templateName) ||
  (s.type === 'condition' && !s.config.rule?.trim()) ||
  (s.type === 'tag' && !s.config.tag);

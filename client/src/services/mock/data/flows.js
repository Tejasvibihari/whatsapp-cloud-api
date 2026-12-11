import { ago } from './time';

export const STEP_TYPES = {
  trigger: { label: 'Trigger' },
  message: { label: 'Send message' },
  template: { label: 'Send template' },
  wait: { label: 'Wait' },
  condition: { label: 'Condition' },
  tag: { label: 'Add tag' },
  handoff: { label: 'Hand off to agent' },
};

export const flows = [
  {
    id: 'fl_1', name: 'Order shipped follow-up', status: 'active', trigger: 'Order status changes to shipped',
    runs7d: 1842, completionRate: 0.91, updatedAt: ago({ d: 4 }), updatedBy: 'Arjun Mehta',
    steps: [
      { id: 's1', type: 'trigger', config: { event: 'order.shipped' } },
      { id: 's2', type: 'template', config: { templateName: 'order_shipped' } },
      { id: 's3', type: 'wait', config: { amount: 3, unit: 'days' } },
      { id: 's4', type: 'condition', config: { rule: 'Order status is delivered' } },
      { id: 's5', type: 'template', config: { templateName: 'feedback_request' } },
    ],
  },
  {
    id: 'fl_2', name: 'Abandoned cart recovery', status: 'active', trigger: 'Cart idle for 2 hours',
    runs7d: 624, completionRate: 0.38, updatedAt: ago({ d: 9 }), updatedBy: 'Farah Siddiqui',
    steps: [
      { id: 's1', type: 'trigger', config: { event: 'cart.idle' } },
      { id: 's2', type: 'wait', config: { amount: 2, unit: 'hours' } },
      { id: 's3', type: 'template', config: { templateName: 'cart_reminder_hi' } },
      { id: 's4', type: 'tag', config: { tag: 'cart-abandoned' } },
    ],
  },
  {
    id: 'fl_3', name: 'Wholesale enquiry routing', status: 'active', trigger: 'Inbound message contains "wholesale"',
    runs7d: 37, completionRate: 1, updatedAt: ago({ d: 15 }), updatedBy: 'Kunal Bose',
    steps: [
      { id: 's1', type: 'trigger', config: { event: 'message.keyword', keyword: 'wholesale' } },
      { id: 's2', type: 'message', config: { text: 'Thanks for reaching out. A member of our wholesale team will reply within 2 working hours.' } },
      { id: 's3', type: 'tag', config: { tag: 'wholesale' } },
      { id: 's4', type: 'handoff', config: { team: 'Wholesale' } },
    ],
  },
  {
    id: 'fl_4', name: 'Payment reminder', status: 'paused', trigger: 'Payment pending for 24 hours',
    runs7d: 0, completionRate: 0.72, updatedAt: ago({ d: 2 }), updatedBy: 'Meera Iyer',
    steps: [
      { id: 's1', type: 'trigger', config: { event: 'payment.pending' } },
      { id: 's2', type: 'wait', config: { amount: 24, unit: 'hours' } },
      { id: 's3', type: 'template', config: { templateName: 'payment_reminder' } },
    ],
  },
  {
    id: 'fl_5', name: 'Subscriber welcome', status: 'draft', trigger: 'Contact tagged subscriber',
    runs7d: 0, completionRate: null, updatedAt: ago({ h: 20 }), updatedBy: 'Arjun Mehta',
    steps: [
      { id: 's1', type: 'trigger', config: { event: 'contact.tagged', tag: 'subscriber' } },
      { id: 's2', type: 'message', config: { text: 'Welcome to the Saanjh monthly box. Your first box ships on the 15th.' } },
    ],
  },
];

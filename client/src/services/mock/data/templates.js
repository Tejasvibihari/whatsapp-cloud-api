import { ago } from './time';

export const templates = [
  {
    id: 'tpl_1', name: 'order_shipped', category: 'utility', language: 'en', status: 'approved', updatedAt: ago({ d: 21 }),
    header: 'Your order is on the way',
    body: 'Hi {{1}}, your order {{2}} has shipped with {{3}}. Track it here: {{4}}',
    footer: 'Saanjh Foods', buttons: ['Track order'], sample: ['Priya', '#SF-20418', 'Delhivery', 'sjh.in/t/20418'],
  },
  {
    id: 'tpl_2', name: 'payment_reminder', category: 'utility', language: 'en', status: 'approved', updatedAt: ago({ d: 34 }),
    body: 'Hi {{1}}, payment of ₹{{2}} for order {{3}} is pending. Pay before {{4}} to keep your delivery slot.',
    footer: 'Reply STOP to opt out', buttons: ['Pay now'], sample: ['Rahul', '1,240', '#SF-20391', '13 Dec'],
  },
  {
    id: 'tpl_3', name: 'login_otp', category: 'authentication', language: 'en', status: 'approved', updatedAt: ago({ d: 90 }),
    body: '{{1}} is your Saanjh verification code. It expires in 10 minutes. Do not share it.',
    buttons: ['Copy code'], sample: ['482910'],
  },
  {
    id: 'tpl_4', name: 'feedback_request', category: 'marketing', language: 'en', status: 'approved', updatedAt: ago({ d: 12 }),
    body: 'Hi {{1}}, how was your {{2}}? Rate it in one tap, it helps our kitchen get better.',
    buttons: ['Loved it', 'It was okay', 'Not great'], sample: ['Ananya', 'mango pickle'],
  },
  {
    id: 'tpl_5', name: 'year_end_sale_2026', category: 'marketing', language: 'en', status: 'pending', updatedAt: ago({ h: 5 }),
    header: 'Year-end sale',
    body: 'Hi {{1}}, our year-end sale is live until 31 Dec. Take 20% off pickles and podis with code {{2}}.',
    footer: 'Reply STOP to opt out', buttons: ['Shop the sale'], sample: ['Vikram', 'YEAR20'],
  },
  {
    id: 'tpl_6', name: 'cart_reminder_hi', category: 'marketing', language: 'hi', status: 'pending', updatedAt: ago({ d: 1 }),
    body: 'नमस्ते {{1}}, आपकी कार्ट में {{2}} अभी भी है। ऑर्डर पूरा करने के लिए यहाँ टैप करें।',
    buttons: ['कार्ट देखें'], sample: ['सुनीता', 'आम का अचार'],
  },
  {
    id: 'tpl_7', name: 'restock_alert', category: 'marketing', language: 'en', status: 'rejected', updatedAt: ago({ d: 3 }),
    body: 'Great news {{1}}! {{2}} is BACK and selling fast!!! Grab yours before it is gone forever',
    buttons: ['Buy now'], sample: ['Karan', 'Gongura pickle'],
    rejectionReason: 'Promotional content uses misleading urgency. Remove "selling fast" and "gone forever", then resubmit.',
  },
  {
    id: 'tpl_8', name: 'delivery_delayed', category: 'utility', language: 'en', status: 'approved', updatedAt: ago({ d: 8 }),
    body: 'Hi {{1}}, order {{2}} is delayed by a day because of weather on the route. New delivery date: {{3}}.',
    sample: ['Sneha', '#SF-20377', '13 Dec'],
  },
  {
    id: 'tpl_9', name: 'subscription_renewal', category: 'utility', language: 'en', status: 'rejected', updatedAt: ago({ d: 6 }),
    body: 'Your monthly box renews on {{1}}. Reply YES to confirm.',
    sample: ['15 Dec'],
    rejectionReason: 'Utility templates must refer to a specific transaction. Add the subscription ID and the amount being charged.',
  },
];

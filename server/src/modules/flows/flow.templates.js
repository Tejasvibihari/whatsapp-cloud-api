/**
 * Starting points offered when an admin creates a flow. Everything here is
 * ordinary nodes and edges, so admins can change any of it on the canvas.
 */

const X = 340; // column width
const Y = 190; // row height

function builder() {
  const nodes = [];
  const edges = [];
  return {
    nodes,
    edges,
    node(id, type, col, row, data) {
      nodes.push({ id, type, position: { x: col * X, y: row * Y }, data });
      return id;
    },
    link(source, sourceHandle, target) {
      edges.push({ id: `e_${source}_${sourceHandle}_${target}`, source, sourceHandle, target });
    },
  };
}

function blank() {
  const b = builder();
  b.node('start', 'start', 0, 0, { triggerType: 'keyword', keywords: ['hi', 'hello'], match: 'exact' });
  b.node('welcome', 'message', 1, 0, { text: 'Hi {{contact.name}}! Thanks for messaging us.' });
  b.link('start', 'next', 'welcome');
  return { name: 'Untitled flow', languages: ['en'], nodes: b.nodes, edges: b.edges };
}

function customerService() {
  const b = builder();
  const hi = (fields) => ({ i18n: { hi: fields } });

  b.node('start', 'start', 0, 3, { triggerType: 'keyword', keywords: ['hi', 'hello', 'hey', 'menu', 'start', 'namaste'], match: 'exact' });

  b.node('lang', 'language', 1, 3, {
    text: 'Welcome to RepairoMoto! 🏍️\nPlease choose your language.\n\nकृपया अपनी भाषा चुनें।',
    labels: { en: 'English', hi: 'हिंदी' },
  });

  b.node('verify', 'verify_customer', 2, 3, {});

  // Not registered with this number
  b.node('guest', 'buttons', 3, 6, {
    text: "We couldn't find a RepairoMoto account for this WhatsApp number.\n\nTo see your orders or book a service, please message us from the number you use to log in to the app.",
    options: [
      { id: 'support', title: 'Talk to support' },
      { id: 'ok', title: 'Okay' },
    ],
    ...hi({
      text: 'इस WhatsApp नंबर से कोई RepairoMoto अकाउंट नहीं मिला।\n\nअपने ऑर्डर देखने या सर्विस बुक करने के लिए, कृपया उसी नंबर से मैसेज करें जिससे आप ऐप में लॉग इन करते हैं।',
      options: { support: 'सपोर्ट से बात करें', ok: 'ठीक है' },
    }),
  });

  b.node('menu', 'list', 3, 3, {
    header: 'Main menu',
    text: 'Hi {{customer.firstName}} 👋\nHow can we help you today?',
    buttonText: 'View options',
    sectionTitle: 'Choose one',
    options: [
      { id: 'account', title: 'Account details', description: 'Your name, phone and address' },
      { id: 'book', title: 'Book a service', description: 'Schedule a mechanic visit' },
      { id: 'status', title: 'Order status', description: 'Track your active orders' },
      { id: 'upcoming', title: 'Upcoming bookings', description: 'Services scheduled ahead' },
      { id: 'recent', title: 'Recent orders', description: 'Your last 5 orders' },
      { id: 'cancel', title: 'Cancel an order', description: 'Before the mechanic leaves' },
      { id: 'support', title: 'Talk to customer care', description: 'Chat with our team' },
    ],
    ...hi({
      header: 'मुख्य मेन्यू',
      text: 'नमस्ते {{customer.firstName}} 👋\nआज हम आपकी क्या मदद कर सकते हैं?',
      buttonText: 'विकल्प देखें',
      options: {
        account: 'अकाउंट की जानकारी',
        book: 'सर्विस बुक करें',
        status: 'ऑर्डर का स्टेटस',
        upcoming: 'आने वाली बुकिंग',
        recent: 'हाल के ऑर्डर',
        cancel: 'ऑर्डर कैंसिल करें',
        support: 'कस्टमर केयर से बात',
      },
    }),
  });

  // Shared "anything else?" step after each answer
  b.node('more', 'buttons', 9, 1, {
    text: 'Is there anything else we can help you with?',
    options: [
      { id: 'menu', title: 'Main menu' },
      { id: 'done', title: "No, that's all" },
    ],
    ...hi({ text: 'क्या हम आपकी और कोई मदद कर सकते हैं?', options: { menu: 'मुख्य मेन्यू', done: 'नहीं, धन्यवाद' } }),
  });
  b.node('bye', 'end', 10, 1, {
    text: 'Thank you for choosing RepairoMoto! Type *menu* any time to start again.',
    ...hi({ text: 'RepairoMoto चुनने के लिए धन्यवाद! दोबारा शुरू करने के लिए कभी भी *menu* लिखें।' }),
  });

  // Account details
  b.node('account', 'message', 4, 0, {
    text: '*Your account*\nName: {{customer.name}}\nPhone: {{customer.phone}}\nEmail: {{customer.email}}\nCity: {{customer.city}}\nAddress: {{customer.address}}',
    ...hi({ text: '*आपका अकाउंट*\nनाम: {{customer.name}}\nफ़ोन: {{customer.phone}}\nईमेल: {{customer.email}}\nशहर: {{customer.city}}\nपता: {{customer.address}}' }),
  });

  // Order status / upcoming / recent
  b.node('status', 'show_orders', 4, 1, {
    scope: 'active',
    limit: 5,
    text: '*Your active orders*',
    emptyText: 'You have no active orders right now.',
    ...hi({ text: '*आपके चालू ऑर्डर*', emptyText: 'अभी आपका कोई चालू ऑर्डर नहीं है।' }),
  });
  b.node('upcoming', 'show_orders', 4, 2, {
    scope: 'upcoming',
    limit: 5,
    text: '*Your upcoming bookings*',
    emptyText: 'You have no upcoming bookings.',
    ...hi({ text: '*आपकी आने वाली बुकिंग*', emptyText: 'आपकी कोई आने वाली बुकिंग नहीं है।' }),
  });
  b.node('recent', 'show_orders', 4, -1, {
    scope: 'recent',
    limit: 5,
    text: '*Your recent orders*',
    emptyText: "You haven't placed any orders yet.",
    ...hi({ text: '*आपके हाल के ऑर्डर*', emptyText: 'आपने अभी तक कोई ऑर्डर नहीं किया है।' }),
  });

  // Book a service
  const choice = (id, col, source, extra, en, hiText) =>
    b.node(id, 'company_choice', col, 4, { source, buttonText: 'Choose', ...extra, text: en, emptyText: 'Sorry, nothing is available for this right now.', ...hi({ text: hiText, buttonText: 'चुनें', emptyText: 'माफ़ कीजिए, अभी इसके लिए कुछ उपलब्ध नहीं है।' }) });

  choice('brand', 4, 'brands', { saveAs: 'brand' }, 'Which brand is your bike?', 'आपकी बाइक किस ब्रांड की है?');
  choice('model', 5, 'models', { saveAs: 'model', brandVar: 'brand' }, 'Which {{brand}} model do you have?', 'आपके पास {{brand}} का कौन सा मॉडल है?');
  choice('service', 6, 'services', { saveAs: 'service', brandVar: 'brand', modelVar: 'model' }, 'Which service do you need?', 'आपको कौन सी सर्विस चाहिए?');
  b.node('cc', 'question', 7, 4, {
    text: "What is your bike's engine capacity in cc? (e.g. 110, 125, 150)",
    inputType: 'number',
    saveAs: 'cc',
    ...hi({ text: 'आपकी बाइक का इंजन कितने cc का है? (जैसे 110, 125, 150)', errorText: 'कृपया सिर्फ़ नंबर लिखें, जैसे 150' }),
  });
  choice('date', 8, 'dates', { saveAs: 'date', days: 7 }, 'Which day should the mechanic come?', 'मैकेनिक किस दिन आए?');
  choice('slot', 9, 'slots', { saveAs: 'slot', dateVar: 'date' }, 'Pick a time slot for {{date}}.', '{{date}} के लिए समय चुनें।');
  b.node('city', 'question', 10, 4, {
    text: 'Which city are you in?',
    inputType: 'text',
    saveAs: 'city',
    ...hi({ text: 'आप किस शहर में हैं?' }),
  });
  b.node('address', 'question', 11, 4, {
    text: 'Please send the full address where the mechanic should come (house no., street, landmark).',
    inputType: 'text',
    saveAs: 'address',
    ...hi({ text: 'कृपया पूरा पता भेजें जहाँ मैकेनिक को आना है (मकान नं., गली, लैंडमार्क)।' }),
  });
  b.node('confirm', 'buttons', 12, 4, {
    text: '*Please confirm your booking*\nBike: {{brand}} {{model}} ({{cc}} cc)\nService: {{service}}\nDate: {{date}} at {{slot}}\nAddress: {{address}}, {{city}}',
    options: [
      { id: 'yes', title: 'Confirm booking' },
      { id: 'no', title: 'Cancel' },
    ],
    ...hi({
      text: '*कृपया बुकिंग की पुष्टि करें*\nबाइक: {{brand}} {{model}} ({{cc}} cc)\nसर्विस: {{service}}\nतारीख: {{date}}, {{slot}}\nपता: {{address}}, {{city}}',
      options: { yes: 'कन्फ़र्म करें', no: 'रद्द करें' },
    }),
  });
  b.node('create', 'create_order', 13, 4, {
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
  });
  b.node('booked', 'message', 14, 3, {
    text: '✅ Your service is booked!\nOrder ID: *{{order.orderId}}*\n{{order.date}} at {{order.time}}\n\nYou can track it in the RepairoMoto app.',
    ...hi({ text: '✅ आपकी सर्विस बुक हो गई है!\nऑर्डर ID: *{{order.orderId}}*\n{{order.date}}, {{order.time}}\n\nआप इसे RepairoMoto ऐप में ट्रैक कर सकते हैं।' }),
  });
  b.node('book_failed', 'message', 14, 5, {
    text: "Sorry, we couldn't complete the booking ({{error}}). Please try again or talk to our team.",
    ...hi({ text: 'माफ़ कीजिए, बुकिंग पूरी नहीं हो सकी ({{error}})। कृपया दोबारा कोशिश करें या हमारी टीम से बात करें।' }),
  });
  b.node('book_cancelled', 'message', 13, 6, {
    text: 'No problem, the booking was not made.',
    ...hi({ text: 'कोई बात नहीं, बुकिंग नहीं की गई।' }),
  });

  // Cancel an order
  b.node('pick_cancel', 'company_choice', 4, 7, {
    source: 'orders',
    orderScope: 'cancellable',
    saveAs: 'cancel_order',
    buttonText: 'Choose order',
    text: 'Which order do you want to cancel?',
    emptyText: 'You have no orders that can be cancelled. Orders can only be cancelled before the mechanic is on the way.',
    ...hi({
      text: 'आप कौन सा ऑर्डर कैंसिल करना चाहते हैं?',
      buttonText: 'ऑर्डर चुनें',
      emptyText: 'आपका कोई ऐसा ऑर्डर नहीं है जिसे कैंसिल किया जा सके। मैकेनिक के निकलने से पहले ही ऑर्डर कैंसिल हो सकता है।',
    }),
  });
  b.node('confirm_cancel', 'buttons', 5, 7, {
    text: 'Cancel order *{{cancel_order.orderId}}* ({{cancel_order.brand}} {{cancel_order.model}}, {{cancel_order.date}})?',
    options: [
      { id: 'yes', title: 'Yes, cancel it' },
      { id: 'no', title: 'No, keep it' },
    ],
    ...hi({ text: 'ऑर्डर *{{cancel_order.orderId}}* कैंसिल करें?', options: { yes: 'हाँ, कैंसिल करें', no: 'नहीं, रहने दें' } }),
  });
  b.node('do_cancel', 'cancel_order', 6, 7, { orderVar: 'cancel_order', reason: 'Cancelled by customer on WhatsApp' });
  b.node('cancelled', 'message', 7, 6, {
    text: 'Order *{{order.orderId}}* has been cancelled.',
    ...hi({ text: 'ऑर्डर *{{order.orderId}}* कैंसिल कर दिया गया है।' }),
  });
  b.node('cancel_failed', 'message', 7, 8, {
    text: "Sorry, we couldn't cancel this order ({{error}}).",
    ...hi({ text: 'माफ़ कीजिए, यह ऑर्डर कैंसिल नहीं हो सका ({{error}})।' }),
  });

  // Customer care
  b.node('support', 'handoff', 4, 9, {
    team: 'Support',
    pauseHours: 24,
    text: 'Connecting you to our customer care team. Someone will reply here shortly. 🙏',
    ...hi({ text: 'हम आपको हमारी कस्टमर केयर टीम से जोड़ रहे हैं। कोई जल्द ही यहाँ जवाब देगा। 🙏' }),
  });

  // Wiring
  b.link('start', 'next', 'lang');
  b.link('lang', 'next', 'verify');
  b.link('verify', 'found', 'menu');
  b.link('verify', 'not_found', 'guest');
  b.link('guest', 'support', 'support');
  b.link('guest', 'ok', 'bye');

  b.link('menu', 'account', 'account');
  b.link('menu', 'book', 'brand');
  b.link('menu', 'status', 'status');
  b.link('menu', 'upcoming', 'upcoming');
  b.link('menu', 'recent', 'recent');
  b.link('menu', 'cancel', 'pick_cancel');
  b.link('menu', 'support', 'support');

  for (const id of ['account', 'booked', 'book_failed', 'book_cancelled', 'cancelled', 'cancel_failed']) b.link(id, 'next', 'more');
  for (const id of ['status', 'upcoming', 'recent']) {
    b.link(id, 'found', 'more');
    b.link(id, 'none', 'more');
  }
  b.link('more', 'menu', 'menu');
  b.link('more', 'done', 'bye');

  b.link('brand', 'selected', 'model');
  b.link('model', 'selected', 'service');
  b.link('service', 'selected', 'cc');
  b.link('cc', 'next', 'date');
  b.link('date', 'selected', 'slot');
  b.link('slot', 'selected', 'city');
  b.link('city', 'next', 'address');
  b.link('address', 'next', 'confirm');
  b.link('confirm', 'yes', 'create');
  b.link('confirm', 'no', 'book_cancelled');
  b.link('create', 'success', 'booked');
  b.link('create', 'failed', 'book_failed');
  for (const id of ['brand', 'model', 'service', 'date', 'slot']) b.link(id, 'empty', 'more');

  b.link('pick_cancel', 'selected', 'confirm_cancel');
  b.link('pick_cancel', 'empty', 'more');
  b.link('confirm_cancel', 'yes', 'do_cancel');
  b.link('confirm_cancel', 'no', 'more');
  b.link('do_cancel', 'success', 'cancelled');
  b.link('do_cancel', 'failed', 'cancel_failed');

  return {
    name: 'Customer service menu',
    description: 'Language choice, account check by WhatsApp number, then account details, bookings, order status, cancellation and customer care.',
    languages: ['en', 'hi'],
    nodes: b.nodes,
    edges: b.edges,
  };
}

const TEMPLATES = {
  blank: { title: 'Blank flow', description: 'A start trigger and one welcome message.', build: blank },
  customer_service: {
    title: 'Customer service menu',
    description: 'Language → account check → menu with account details, booking, order status, cancellation and customer care.',
    build: customerService,
  },
};

module.exports = { TEMPLATES };

const Plan = require('./plan.model');

const DEFAULT_PLANS = [
  {
    name: 'Monthly',
    slug: 'monthly',
    billingCycle: 'monthly',
    durationDays: 30,
    price: 2000,
    currency: 'INR',
    pricePerMonthDisplay: '₹2,000 / month',
    badge: 'Flexible, cancel anytime',
    description: 'Billed every month',
    sortOrder: 1,
    features: [
      'All platform features',
      'Unlimited numbers & bots',
      'Unlimited broadcasts & flows',
      'Email & chat support',
      'Free setup guidance',
    ],
  },
  {
    name: 'Half-Yearly',
    slug: 'half-yearly',
    billingCycle: 'half_yearly',
    durationDays: 180,
    price: 10000,
    currency: 'INR',
    pricePerMonthDisplay: 'Just ₹1,667 / month',
    badge: 'SAVE ₹2,000',
    description: 'Billed every 6 months',
    sortOrder: 2,
    features: [
      'All platform features',
      'Unlimited numbers & bots',
      'Unlimited broadcasts & flows',
      'Priority support',
      'Free setup + 5 templates',
    ],
  },
  {
    name: 'Yearly',
    slug: 'yearly',
    billingCycle: 'yearly',
    durationDays: 365,
    price: 16000,
    currency: 'INR',
    pricePerMonthDisplay: 'Just ₹1,333 / month',
    badge: 'BEST VALUE • SAVE ₹8,000',
    description: 'Early-bird annual offer',
    sortOrder: 3,
    features: [
      'All platform features',
      'Unlimited numbers & bots',
      'Unlimited broadcasts & flows',
      'Priority + dedicated manager',
      'Free setup + 15 templates',
      'Price locked for the year',
    ],
  },
];

async function seedDefaultPlans() {
  const count = await Plan.countDocuments();
  if (count > 0) return;
  await Plan.insertMany(DEFAULT_PLANS);
  console.log('[plans] Seeded default Billsettle.tech plans (Monthly, Half-Yearly, Yearly)');
}

module.exports = { seedDefaultPlans, DEFAULT_PLANS };

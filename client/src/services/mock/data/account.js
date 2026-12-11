import { ago, ahead } from './time';

export const businessAccount = {
  businessName: 'Saanjh Foods Pvt Ltd',
  businessId: '1029384756102938',
  wabaId: '284716395027164',
  appId: '771905332846120',
  verification: 'verified',
  timezone: 'Asia/Kolkata',
};

export const phoneNumbers = [
  {
    id: 'pn_1', displayNumber: '+91 80 4718 2290', displayName: 'Saanjh Foods', phoneNumberId: '118204937561203',
    status: 'connected', qualityRating: 'high', messagingTier: 'TIER_10K', isDefault: true,
  },
  {
    id: 'pn_2', displayNumber: '+91 80 4718 2291', displayName: 'Saanjh Wholesale', phoneNumberId: '118204937561377',
    status: 'degraded', qualityRating: 'medium', messagingTier: 'TIER_1K', isDefault: false,
  },
];

export const connection = {
  apiVersion: 'v21.0',
  webhook: {
    url: 'https://api.saanjhfoods.in/webhooks/whatsapp',
    status: 'connected',
    lastEventAt: ago({ m: 1 }),
    subscribedFields: { messages: true, message_template_status_update: true, account_update: true, phone_number_quality_update: false },
  },
  token: { type: 'System user', lastFour: 'Q7ZD', expiresAt: ahead({ d: 47 }), rotatedAt: ago({ d: 13 }), rotatedBy: 'Meera Iyer' },
  verifyToken: 'saanjh-relay-verify-7c19',
};

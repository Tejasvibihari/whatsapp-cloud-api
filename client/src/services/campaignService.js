import { mockRequest, newId } from './mock/request';
import { campaigns } from './mock/data/campaigns';
import { templates } from './mock/data/templates';
import { CONTACT_TAGS, TAG_AUDIENCE, TOTAL_OPTED_IN } from './mock/data/contacts';

/**
 * Real API:
 *   list:        GET    /campaigns
 *   audiences:   GET    /contacts/segments
 *   estimate:    POST   /campaigns/estimate  { tags }
 *   create:      POST   /campaigns
 *   cancel:      POST   /campaigns/:id/cancel
 */
export const campaignService = {
  list() {
    return mockRequest('campaigns', () =>
      [...campaigns].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    );
  },

  audiences() {
    return mockRequest('campaigns', () => ({
      total: TOTAL_OPTED_IN,
      tags: CONTACT_TAGS.map((tag) => ({ tag, count: TAG_AUDIENCE[tag] })),
    }));
  },

  /** Rough reach for a tag union: sum, minus a fixed overlap factor per extra tag. */
  estimateRecipients(tags) {
    if (tags.length === 0) return TOTAL_OPTED_IN;
    const raw = tags.reduce((s, t) => s + (TAG_AUDIENCE[t] ?? 0), 0);
    return Math.min(TOTAL_OPTED_IN, Math.round(raw * (1 - 0.12 * (tags.length - 1))));
  },

  /** Company audiences pass `recipients` (resolved count) and `audienceLabel`. */
  create({ name, templateId, audience, recipients, audienceLabel, audienceSource, sendNow, scheduledAt }) {
    return mockRequest('campaigns', () => {
      const tpl = templates.find((t) => t.id === templateId);
      const campaign = {
        id: newId('cmp'),
        name,
        templateId,
        templateName: tpl?.name,
        audience: audienceSource === 'company' ? [audienceLabel] : audience,
        recipients: recipients ?? campaignService.estimateRecipients(audience),
        status: sendNow ? 'sending' : 'scheduled',
        scheduledAt: sendNow ? new Date().toISOString() : scheduledAt,
        stats: sendNow ? { sent: 0, delivered: 0, read: 0, failed: 0 } : null,
        createdBy: 'You',
        createdAt: new Date().toISOString(),
      };
      campaigns.unshift(campaign);
      return campaign;
    }, { ms: 800 });
  },

  cancel(id) {
    return mockRequest('campaigns', () => {
      const c = campaigns.find((x) => x.id === id);
      c.status = 'draft';
      c.scheduledAt = null;
      return c;
    });
  },
};

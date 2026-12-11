import { mockRequest } from './mock/request';
import { dailyVolume, failureReasons, summary } from './mock/data/dashboard';
import { campaigns } from './mock/data/campaigns';

/** Real API: GET /analytics/overview?range=7d */
export const dashboardService = {
  getOverview() {
    return mockRequest('dashboard', () => ({
      summary,
      dailyVolume,
      failureReasons,
      recentCampaigns: [...campaigns]
        .filter((c) => c.status !== 'draft')
        .sort((a, b) => new Date(b.scheduledAt) - new Date(a.scheduledAt))
        .slice(0, 5),
    }));
  },
};

// Status → label + Badge tone. One map per entity so every page renders the same words and colors.

export const TEMPLATE_STATUS = {
  approved: { label: 'Approved', tone: 'accent' },
  pending: { label: 'In review', tone: 'warning' },
  rejected: { label: 'Rejected', tone: 'danger' },
  paused: { label: 'Paused', tone: 'warning' },
  disabled: { label: 'Disabled', tone: 'neutral' },
};

export const CAMPAIGN_STATUS = {
  draft: { label: 'Draft', tone: 'neutral' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  sending: { label: 'Sending', tone: 'accent' },
  completed: { label: 'Completed', tone: 'outline' },
  failed: { label: 'Failed', tone: 'danger' },
};

export const FLOW_STATUS = {
  active: { label: 'Active', tone: 'accent' },
  paused: { label: 'Paused', tone: 'warning' },
  draft: { label: 'Draft', tone: 'neutral' },
};

export const USER_STATUS = {
  active: { label: 'Active', tone: 'accent' },
  invited: { label: 'Invited', tone: 'info' },
  suspended: { label: 'Suspended', tone: 'danger' },
};

export const CONNECTION_STATUS = {
  connected: { label: 'Connected', tone: 'accent' },
  degraded: { label: 'Degraded', tone: 'warning' },
  disconnected: { label: 'Disconnected', tone: 'danger' },
};

export const TEMPLATE_CATEGORIES = {
  marketing: 'Marketing',
  utility: 'Utility',
  authentication: 'Authentication',
};

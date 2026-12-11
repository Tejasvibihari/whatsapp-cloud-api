/** Status labels and badge tones for leads from the company admin panel. */
export const COMPANY_LEAD_STATUS = {
  new: { label: 'New', tone: 'info' },
  called: { label: 'Called', tone: 'neutral' },
  interested: { label: 'Interested', tone: 'accent' },
  follow_up: { label: 'Follow up', tone: 'warning' },
  booked: { label: 'Booked', tone: 'accent' },
  not_interested: { label: 'Not interested', tone: 'neutral' },
  not_reachable: { label: 'Not reachable', tone: 'danger' },
  completed: { label: 'Completed', tone: 'outline' },
  direct_booking: { label: 'Direct booking', tone: 'outline' },
};

export const statusLabel = (s) => COMPANY_LEAD_STATUS[s]?.label || s;

export const humanize = (s) => String(s || '').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase());

export const vehicleText = (v) => [v?.brand, v?.model].filter(Boolean).join(' ');

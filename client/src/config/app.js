// Product-wide constants. Rename the product here and nowhere else.
export const PRODUCT_NAME = 'Bill Settle';
export const PRODUCT_TAGLINE = 'WhatsApp Business console';

// Keys keep their original prefix so renaming the product doesn't sign everyone out.
export const STORAGE_KEYS = {
  session: 'relay.session',
  sidebarCollapsed: 'relay.sidebar.collapsed',
  // Set localStorage['relay.mock.fail'] to 'all' or a service name to preview error states.
  mockFail: 'relay.mock.fail',
};

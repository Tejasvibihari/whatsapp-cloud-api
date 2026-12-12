import { createContext } from 'react';

/** Selected WhatsApp account + the list. Provided by <AccountProvider>, read with useAccounts(). */
export const AccountContext = createContext(null);

import { mockRequest, newId, ValidationError } from './mock/request';
import { CONTACT_TAGS, contacts } from './mock/data/contacts';

const digits = (s) => s.replace(/\D/g, '');

/**
 * Real API:
 *   list:   GET    /contacts
 *   tags:   GET    /contacts/tags
 *   create: POST   /contacts
 *   remove: DELETE /contacts/:id
 */
export const contactService = {
  list() {
    return mockRequest('contacts', () => contacts);
  },

  tags() {
    return mockRequest('contacts', () => CONTACT_TAGS, { ms: 150 });
  },

  create({ name, phone, tags }) {
    return mockRequest('contacts', () => {
      if (contacts.some((c) => digits(c.phone) === digits(phone))) {
        throw new ValidationError('A contact with this number already exists.', { phone: 'Already in contacts' });
      }
      const contact = {
        id: newId('ct'),
        name,
        phone,
        tags,
        optedIn: true,
        lastMessageAt: null,
        createdAt: new Date().toISOString(),
      };
      contacts.unshift(contact);
      return contact;
    });
  },

  remove(id) {
    return mockRequest('contacts', () => {
      const idx = contacts.findIndex((c) => c.id === id);
      if (idx >= 0) contacts.splice(idx, 1);
    });
  },
};

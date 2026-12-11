import { mockRequest, newId, ValidationError } from './mock/request';
import { users } from './mock/data/users';

/**
 * Real API (super admin only):
 *   list:      GET    /users
 *   invite:    POST   /users/invite
 *   setStatus: PATCH  /users/:id  { status }
 *   remove:    DELETE /users/:id
 */
export const userService = {
  list() {
    return mockRequest('users', () => users);
  },

  invite({ name, email, role }) {
    return mockRequest('users', () => {
      if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
        throw new ValidationError('This email already has an account.', { email: 'Already invited or active' });
      }
      const user = { id: newId('usr'), name, email, role, status: 'invited', lastActiveAt: null, createdAt: new Date().toISOString() };
      users.push(user);
      return user;
    }, { ms: 700 });
  },

  setStatus(id, status) {
    return mockRequest('users', () => {
      const user = users.find((u) => u.id === id);
      user.status = status;
      return user;
    });
  },

  remove(id) {
    return mockRequest('users', () => {
      const idx = users.findIndex((u) => u.id === id);
      if (idx >= 0) users.splice(idx, 1);
    });
  },
};

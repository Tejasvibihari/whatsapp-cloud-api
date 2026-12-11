import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';
import { ROLES } from '@/config/navigation';

const unwrap = ({ data }) => data.data;
const base = (role) => (role === ROLES.SUPER_ADMIN ? ENDPOINTS.SUPER_ADMIN_ME : ENDPOINTS.ADMIN_ME);
const passwordUrl = (role) => (role === ROLES.SUPER_ADMIN ? '/v1/super-admin/change-password' : '/v1/admin/change-password');

/** The signed-in user's own account. */
export const profileService = {
  /** Admin: { name, email, mobileNumber, businessName }. Super admin: { name, email }. */
  update: (role, profile) => axiosClient.patch(base(role), profile).then(unwrap),
  changePassword: (role, { current, next }) => axiosClient.patch(passwordUrl(role), { currentPassword: current, newPassword: next }).then(unwrap),
};

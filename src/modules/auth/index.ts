export { normaliseEmail } from './normalise-email';
export {
  parsePlatformAdminEmails,
  isPlatformAdminEmail,
} from './platform-admins';
export {
  canUsePlatformAdminCredentials,
  platformAdminPasswordMatches,
} from './admin-password';
export { canEmailSignIn, type AuthDb, type CanSignInOptions } from './invite';
export {
  resolveRolesForProductUser,
  type AgencyMembership,
  type ResolvedRoles,
} from './roles';
export {
  ensureProductUserLinked,
  findProductUserByAuthUserId,
  findProductUserByEmail,
  type LinkUserOptions,
  type LinkUserResult,
} from './link-user';

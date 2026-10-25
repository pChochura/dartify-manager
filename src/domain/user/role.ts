export type UserRole = 'player' | 'organizer' | 'admin';
export type OrganizerStatus = 'none' | 'pending' | 'approved' | 'rejected';

export interface UserRoleProfile {
  id: string;
  email: string;
  role: UserRole | string;
  organizerStatus: OrganizerStatus | string;
}

/** Check if the user has platform administrator privileges. */
export function isAdmin(role: string | null | undefined): boolean {
  return role === 'admin';
}

/** Check if the user is an active, approved organizer or platform admin. */
export function isOrganizer(
  role: string | null | undefined,
  status?: string | null | undefined
): boolean {
  if (isAdmin(role)) return true;
  return role === 'organizer' && status === 'approved';
}

/** Check if the user is allowed to access the Organizer Console / Dashboard. */
export function canAccessOrganizerDashboard(
  role: string | null | undefined,
  status?: string | null | undefined
): boolean {
  return isOrganizer(role, status);
}

/** Check if the user can create tournaments, clubs, or leagues. */
export function canCreateTournaments(
  role: string | null | undefined,
  status?: string | null | undefined
): boolean {
  return isOrganizer(role, status);
}

/** Check if the user is in a state where they can submit an organizer application. */
export function canApplyForOrganizer(
  status: string | null | undefined
): boolean {
  return !status || status === 'none' || status === 'rejected';
}

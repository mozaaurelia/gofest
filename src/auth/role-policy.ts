import type { AuthUser } from '@/api/types';

export type MobileAccountMode = 'guest' | 'buyer' | 'staff_only' | 'web_only';

export type WebOnlyRoleKey = 'SUPERADMIN' | 'ADMIN' | 'ORGANIZER';

export function getWebOnlyRole(user: AuthUser | null | undefined): WebOnlyRoleKey | null {
  if (!user) return null;
  const roles = user.roles ?? [];
  if (roles.includes('SUPERADMIN')) return 'SUPERADMIN';
  if (roles.includes('ADMIN')) return 'ADMIN';
  if (
    roles.includes('ORGANIZER') ||
    roles.includes('CREATOR') ||
    user.organizerStatus === 'ACTIVE'
  ) {
    return 'ORGANIZER';
  }
  return null;
}

export function resolveMobileAccountMode(user: AuthUser | null | undefined): MobileAccountMode {
  if (!user) return 'guest';
  if (getWebOnlyRole(user)) return 'web_only';
  if ((user.roles ?? []).includes('STAFF')) return 'staff_only';
  return 'buyer';
}

export function getWebOnlyRoleLabel(role: WebOnlyRoleKey, locale: 'id' | 'en' = 'id'): string {
  if (locale === 'en') {
    if (role === 'SUPERADMIN') return 'Super Admin';
    if (role === 'ADMIN') return 'Admin';
    return 'Organizer';
  }
  if (role === 'SUPERADMIN') return 'Super Admin';
  if (role === 'ADMIN') return 'Admin';
  return 'Penyelenggara';
}

export function getWebPortalPathForRole(role: WebOnlyRoleKey): string {
  if (role === 'SUPERADMIN' || role === 'ADMIN') return '/admin';
  return '/creator';
}

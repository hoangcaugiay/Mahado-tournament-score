import type { AuthUser } from '~/types';

export type AdminTabKey = 'seasons' | 'tournaments' | 'scores' | 'players' | 'admins';

export interface AdminTabMeta {
  key: AdminTabKey;
  label: string;
}

const BASE_ADMIN_TABS: readonly AdminTabMeta[] = [
  { key: 'seasons', label: 'Mùa giải' },
  { key: 'tournaments', label: 'Giải đấu' },
  { key: 'scores', label: 'Nhập điểm nhanh' },
  { key: 'players', label: 'Người chơi' },
];

const ADMIN_ONLY_TAB: AdminTabMeta = {
  key: 'admins',
  label: 'Quản trị viên',
};

export function isTournamentAdmin(user?: AuthUser | null): boolean {
  if (!user || user.blocked) {
    return false;
  }
  return String(user.role?.type || '').trim().toLowerCase() === 'tournament_admin';
}

export function getVisibleAdminTabs(isAdmin: boolean): AdminTabMeta[] {
  return isAdmin ? [...BASE_ADMIN_TABS, ADMIN_ONLY_TAB] : [...BASE_ADMIN_TABS];
}

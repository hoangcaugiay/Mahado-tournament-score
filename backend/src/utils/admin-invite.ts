export class AdminInviteError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'AdminInviteError';
    this.status = status;
  }
}

export interface AdminInviteRoleSummary {
  id: number;
  name: string;
  type: string;
}

export interface AdminInviteLinkedPlayerSummary {
  id: number;
  documentId: string;
  name: string;
}

export interface AdminInviteUserSummary {
  id: number;
  documentId?: string;
  username: string;
  email: string;
  confirmed: boolean;
  blocked: boolean;
  role: AdminInviteRoleSummary | null;
  linkedPlayer: AdminInviteLinkedPlayerSummary | null;
}

export interface AdminInviteCandidatePlayer {
  id: number;
  documentId: string;
  name: string;
  nickname: string | null;
  challonge_username: string | null;
  avatar_url: string | null;
  linkedUser: AdminInviteUserSummary | null;
  inviteStatus: 'no_account' | 'has_user' | 'already_admin';
}

export interface AdminInviteCandidatesResult {
  admins: AdminInviteUserSummary[];
  eligibleUsers: AdminInviteUserSummary[];
  players: AdminInviteCandidatePlayer[];
  defaultPasswordConfigured: boolean;
}

export type InviteAdminPayload =
  | {
      targetType: 'user';
      userId: number | string;
    }
  | {
      targetType: 'player';
      playerId: string | number;
      username?: string;
      password?: string;
      email?: string;
    };

export interface InviteAdminResult {
  status: 'created_and_invited' | 'promoted' | 'already_admin';
  accountCreated: boolean;
  message: string;
  user: AdminInviteUserSummary;
  player: AdminInviteLinkedPlayerSummary | null;
  defaultPassword?: string;
}

const DEFAULT_PAGE_SIZE = 200;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,50}$/;

function normalizeIdentity(value?: string | null): string {
  return String(value ?? '').trim().toLowerCase();
}

function sanitizePageSize(pageSize?: number): number {
  return typeof pageSize === 'number' && Number.isFinite(pageSize)
    ? Math.max(1, Math.floor(pageSize))
    : DEFAULT_PAGE_SIZE;
}

export function isTournamentAdminRole(role?: { type?: string | null } | null): boolean {
  return String(role?.type || '').trim().toLowerCase() === 'tournament_admin';
}

export function isActiveTournamentAdminUser(
  user?: { blocked?: boolean | null; role?: { type?: string | null } | null } | null
): boolean {
  return Boolean(user && !user.blocked && isTournamentAdminRole(user.role));
}

export async function assertTournamentAdmin(strapi: any, ctx: any): Promise<any> {
  const authUser = ctx?.state?.user;
  if (!authUser?.id) {
    throw new AdminInviteError(401, 'Bạn cần đăng nhập để thực hiện thao tác này.');
  }

  let resolvedUser = authUser;
  const hasRoleType = Boolean(authUser.role && typeof authUser.role === 'object' && 'type' in authUser.role);
  const hasBlockedFlag = typeof authUser.blocked === 'boolean';

  if (!hasRoleType || !hasBlockedFlag) {
    resolvedUser = null;
    if (typeof strapi?.query === 'function') {
      resolvedUser = await strapi.query('plugin::users-permissions.user').findOne({
        where: { id: authUser.id },
        populate: ['role'],
      });
    }
    if (!resolvedUser && typeof strapi?.documents === 'function') {
      const matches = await strapi.documents('plugin::users-permissions.user').findMany({
        filters: { id: authUser.id },
        populate: ['role'],
        limit: 1,
      });
      resolvedUser = Array.isArray(matches) ? matches[0] : null;
    }
  }

  if (!resolvedUser) {
    throw new AdminInviteError(401, 'Phiên đăng nhập không hợp lệ.');
  }

  if (resolvedUser.blocked || !isTournamentAdminRole(resolvedUser.role)) {
    throw new AdminInviteError(
      403,
      'Chỉ tài khoản Quản trị viên (tournament_admin) mới có quyền thực hiện thao tác này.'
    );
  }

  return resolvedUser;
}

export function normalizeUsernameBase(baseName?: string | null): string {
  const stripped = String(baseName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .replace(/_{2,}/g, '_');

  if (!stripped) {
    return 'user_player';
  }
  const base = stripped.length >= 3 ? stripped : `${stripped}_player`;
  return base.slice(0, 44);
}

export function buildUniqueUsername(
  baseName: string,
  existingUsers: Array<{ username?: string | null }>
): string {
  const base = normalizeUsernameBase(baseName);

  const taken = new Set(
    existingUsers
      .map((u) => normalizeIdentity(u?.username))
      .filter((name) => name.length > 0)
  );

  if (!taken.has(base.toLowerCase())) {
    return base;
  }

  let suffix = 2;
  while (true) {
    const candidate = `${base}_${suffix}`;
    if (!taken.has(candidate.toLowerCase())) {
      return candidate;
    }
    suffix += 1;
  }
}

function slugifyEmailLocalPart(username: string, fallbackId?: string | number): string {
  const stripped = String(username || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');

  if (stripped.length >= 2) {
    return stripped;
  }
  if (stripped.length === 1) {
    return `${stripped}1`;
  }

  const rawFallback =
    fallbackId != null && String(fallbackId).trim().length > 0
      ? String(fallbackId).trim().toLowerCase().replace(/[^a-z0-9]+/g, '')
      : '';
  return `player-${rawFallback || Date.now()}`;
}

export function buildUniqueEmail(
  username: string,
  existingUsers: Array<{ email?: string | null }>,
  explicitEmail?: string | null,
  fallbackId?: string | number
): string {
  const takenEmails = new Set(
    existingUsers
      .map((u) => normalizeIdentity(u?.email))
      .filter((email) => email.length > 0)
  );

  const trimmedExplicit = typeof explicitEmail === 'string' ? explicitEmail.trim() : '';
  if (trimmedExplicit.length > 0) {
    const normalized = trimmedExplicit.toLowerCase();
    if (normalized.length < 6 || !EMAIL_REGEX.test(normalized)) {
      throw new AdminInviteError(400, 'Địa chỉ email không hợp lệ.');
    }
    if (takenEmails.has(normalized)) {
      throw new AdminInviteError(409, 'Email này đã được sử dụng bởi tài khoản khác.');
    }
    return normalized;
  }

  const localBase = slugifyEmailLocalPart(username, fallbackId);
  let candidate = `${localBase}@mahado.local`;
  let suffix = 2;

  while (takenEmails.has(candidate.toLowerCase())) {
    candidate = `${localBase}.${suffix}@mahado.local`;
    suffix += 1;
  }

  return candidate;
}

export function resolveDefaultInvitePassword(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.DEFAULT_INVITE_PASSWORD;
  const resolved = typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : 'Mahado@123';
  if (resolved.length < 6) {
    throw new AdminInviteError(
      400,
      'Mật khẩu mặc định (DEFAULT_INVITE_PASSWORD) phải có ít nhất 6 ký tự.'
    );
  }
  return resolved;
}

export async function loadAllUsersWithRoles(strapi: any, pageSize = DEFAULT_PAGE_SIZE): Promise<any[]> {
  const safePageSize = sanitizePageSize(pageSize);
  const all: any[] = [];
  let start = 0;

  while (true) {
    const batch = await strapi.documents('plugin::users-permissions.user').findMany({
      start,
      limit: safePageSize,
      populate: ['role'],
      sort: ['id:asc'],
    });
    if (!Array.isArray(batch) || batch.length === 0) {
      break;
    }
    all.push(...batch);
    if (batch.length < safePageSize) {
      break;
    }
    start += batch.length;
  }

  return all;
}

export async function loadAllPlayersWithUsers(strapi: any, pageSize = DEFAULT_PAGE_SIZE): Promise<any[]> {
  const safePageSize = sanitizePageSize(pageSize);
  const all: any[] = [];
  let start = 0;

  while (true) {
    const batch = await strapi.documents('api::player.player').findMany({
      start,
      limit: safePageSize,
      populate: ['user', 'avatar'],
      sort: ['id:asc'],
    });
    if (!Array.isArray(batch) || batch.length === 0) {
      break;
    }
    all.push(...batch);
    if (batch.length < safePageSize) {
      break;
    }
    start += batch.length;
  }

  return all;
}

function buildPlayerOwnershipMaps(players: any[]) {
  const userIdToPlayer = new Map<number, any>();
  const userIdToPlayerDocId = new Map<number, string>();

  for (const player of players) {
    const userId = player?.user?.id;
    if (userId != null && player?.documentId) {
      const numericId = Number(userId);
      if (Number.isFinite(numericId) && !userIdToPlayer.has(numericId)) {
        userIdToPlayer.set(numericId, player);
        userIdToPlayerDocId.set(numericId, String(player.documentId));
      }
    }
  }

  return { userIdToPlayer, userIdToPlayerDocId };
}

export function findMatchedUserForPlayer(
  player: any,
  users: any[],
  userIdToPlayerDocId: Map<number, string>
): any | null {
  if (!player) return null;

  // 1. Explicit link via player.user
  if (player.user) {
    const linkedId = typeof player.user === 'object' ? player.user.id : player.user;
    const linkedDocId = typeof player.user === 'object' ? player.user.documentId : undefined;
    const explicitMatch = users.find(
      (u) =>
        (linkedId != null && Number(u.id) === Number(linkedId)) ||
        (linkedDocId && u.documentId === linkedDocId)
    );
    if (explicitMatch) {
      return explicitMatch;
    }
  }

  const isLinkedToAnotherPlayer = (u: any): boolean => {
    const ownerDocId = userIdToPlayerDocId.get(Number(u.id));
    return Boolean(ownerDocId && ownerDocId !== player.documentId);
  };

  // 2. Case-insensitive trimmed match against player.name
  const normName = normalizeIdentity(player.name);
  if (normName.length > 0) {
    const byName = users.find(
      (u) => !isLinkedToAnotherPlayer(u) && normalizeIdentity(u.username) === normName
    );
    if (byName) {
      return byName;
    }
  }

  // 3. Case-insensitive trimmed match against player.challonge_username
  const normChallonge = normalizeIdentity(player.challonge_username);
  if (normChallonge.length > 0) {
    const byChallonge = users.find(
      (u) => !isLinkedToAnotherPlayer(u) && normalizeIdentity(u.username) === normChallonge
    );
    if (byChallonge) {
      return byChallonge;
    }
  }

  return null;
}

function toLinkedPlayerSummary(player: any | null | undefined): AdminInviteLinkedPlayerSummary | null {
  if (!player) return null;
  return {
    id: Number(player.id),
    documentId: String(player.documentId),
    name: String(player.name),
  };
}

export function formatUserSummary(
  user: any,
  linkedPlayer?: any | null
): AdminInviteUserSummary {
  return {
    id: Number(user.id),
    ...(user.documentId ? { documentId: String(user.documentId) } : {}),
    username: String(user.username || ''),
    email: String(user.email || ''),
    confirmed: Boolean(user.confirmed),
    blocked: Boolean(user.blocked),
    role: user.role
      ? {
          id: Number(user.role.id),
          name: String(user.role.name || ''),
          type: String(user.role.type || ''),
        }
      : null,
    linkedPlayer: toLinkedPlayerSummary(linkedPlayer),
  };
}

export async function getAdminInviteCandidates(
  strapi: any,
  options?: { pageSize?: number; env?: NodeJS.ProcessEnv }
): Promise<AdminInviteCandidatesResult> {
  const [users, players] = await Promise.all([
    loadAllUsersWithRoles(strapi, options?.pageSize),
    loadAllPlayersWithUsers(strapi, options?.pageSize),
  ]);

  const { userIdToPlayer, userIdToPlayerDocId } = buildPlayerOwnershipMaps(players);

  const userSummaryById = new Map<number, AdminInviteUserSummary>();
  const admins: AdminInviteUserSummary[] = [];
  const eligibleUsers: AdminInviteUserSummary[] = [];

  for (const user of users) {
    const summary = formatUserSummary(user, userIdToPlayer.get(Number(user.id)) ?? null);
    userSummaryById.set(summary.id, summary);
    if (isTournamentAdminRole(summary.role)) {
      admins.push(summary);
    } else {
      eligibleUsers.push(summary);
    }
  }

  admins.sort((a, b) => a.username.localeCompare(b.username));
  eligibleUsers.sort((a, b) => a.username.localeCompare(b.username));

  const candidatePlayers: AdminInviteCandidatePlayer[] = players.map((player) => {
    const matchedUser = findMatchedUserForPlayer(player, users, userIdToPlayerDocId);
    const linkedUser = matchedUser
      ? userSummaryById.get(Number(matchedUser.id)) ??
        formatUserSummary(matchedUser, userIdToPlayer.get(Number(matchedUser.id)) ?? null)
      : null;

    let inviteStatus: AdminInviteCandidatePlayer['inviteStatus'] = 'no_account';
    if (linkedUser) {
      inviteStatus = isTournamentAdminRole(linkedUser.role) ? 'already_admin' : 'has_user';
    }

    return {
      id: Number(player.id),
      documentId: String(player.documentId),
      name: String(player.name),
      nickname: player.nickname || null,
      challonge_username: player.challonge_username || null,
      avatar_url: player.avatar?.url || null,
      linkedUser,
      inviteStatus,
    };
  });

  candidatePlayers.sort((a, b) => a.name.localeCompare(b.name));

  const env = options?.env ?? process.env;
  const defaultPasswordConfigured = Boolean(
    typeof env.DEFAULT_INVITE_PASSWORD === 'string' && env.DEFAULT_INVITE_PASSWORD.trim().length > 0
  );

  return {
    admins,
    eligibleUsers,
    players: candidatePlayers,
    defaultPasswordConfigured,
  };
}

async function resolveTournamentAdminRole(strapi: any): Promise<any> {
  const role = await strapi.query('plugin::users-permissions.role').findOne({
    where: { type: 'tournament_admin' },
  });
  if (!role) {
    throw new AdminInviteError(500, 'Không tìm thấy vai trò tournament_admin trong hệ thống.');
  }
  return role;
}

function mergeRoleIntoUser(user: any, role: any) {
  return {
    ...user,
    confirmed: user?.confirmed ?? true,
    role: user?.role && user.role.type ? user.role : role,
  };
}

export async function inviteAdminTarget(
  strapi: any,
  rawPayload: InviteAdminPayload | Record<string, unknown>,
  options?: { pageSize?: number; env?: NodeJS.ProcessEnv }
): Promise<InviteAdminResult> {
  const payload = (rawPayload || {}) as Record<string, unknown>;
  const targetType = payload.targetType;

  if (targetType !== 'user' && targetType !== 'player') {
    throw new AdminInviteError(400, 'targetType không hợp lệ (chỉ hỗ trợ "user" hoặc "player").');
  }

  const tournamentAdminRole = await resolveTournamentAdminRole(strapi);
  const [users, players] = await Promise.all([
    loadAllUsersWithRoles(strapi, options?.pageSize),
    loadAllPlayersWithUsers(strapi, options?.pageSize),
  ]);
  const { userIdToPlayer, userIdToPlayerDocId } = buildPlayerOwnershipMaps(players);
  const userService = strapi.plugin('users-permissions').service('user');

  if (targetType === 'user') {
    const rawUserId = payload.userId;
    if (rawUserId === undefined || rawUserId === null || String(rawUserId).trim() === '') {
      throw new AdminInviteError(400, 'Thiếu userId cần mời.');
    }

    const userIdStr = String(rawUserId).trim();
    const isNumeric = /^\d+$/.test(userIdStr);
    const targetUser = users.find((u) =>
      isNumeric ? Number(u.id) === Number(userIdStr) : u.documentId === userIdStr
    );

    if (!targetUser) {
      throw new AdminInviteError(404, 'Không tìm thấy tài khoản người dùng.');
    }
    if (targetUser.blocked) {
      throw new AdminInviteError(400, 'Tài khoản này đang bị khóa, không thể mời làm quản trị.');
    }

    const linkedPlayer = userIdToPlayer.get(Number(targetUser.id)) ?? null;
    const playerSummary = toLinkedPlayerSummary(linkedPlayer);

    if (isTournamentAdminRole(targetUser.role)) {
      return {
        status: 'already_admin',
        accountCreated: false,
        message: `Tài khoản "${targetUser.username}" đã có quyền Quản trị viên.`,
        user: formatUserSummary(targetUser, linkedPlayer),
        player: playerSummary,
      };
    }

    const editedUser = await userService.edit(Number(targetUser.id), {
      role: tournamentAdminRole.id,
      confirmed: true,
    });

    const resolvedUser = mergeRoleIntoUser(editedUser || targetUser, tournamentAdminRole);

    return {
      status: 'promoted',
      accountCreated: false,
      message: `Đã cấp quyền Quản trị viên cho tài khoản "${resolvedUser.username}".`,
      user: formatUserSummary(resolvedUser, linkedPlayer),
      player: playerSummary,
    };
  }

  // Mode B: targetType === 'player'
  const rawPlayerId = payload.playerId;
  if (rawPlayerId === undefined || rawPlayerId === null || String(rawPlayerId).trim() === '') {
    throw new AdminInviteError(400, 'Thiếu playerId cần mời.');
  }

  const playerIdStr = String(rawPlayerId).trim();
  const isNumericPlayerId = /^\d+$/.test(playerIdStr);
  const player = players.find(
    (p) =>
      p.documentId === playerIdStr ||
      (isNumericPlayerId && Number(p.id) === Number(playerIdStr))
  );

  if (!player) {
    throw new AdminInviteError(404, 'Không tìm thấy người chơi.');
  }

  const playerSummary = toLinkedPlayerSummary(player)!;
  const matchedUser = findMatchedUserForPlayer(player, users, userIdToPlayerDocId);

  if (matchedUser) {
    if (matchedUser.blocked) {
      throw new AdminInviteError(
        400,
        'Tài khoản liên kết với người chơi này đang bị khóa, không thể mời làm quản trị.'
      );
    }

    if (!player.user && !userIdToPlayerDocId.has(Number(matchedUser.id))) {
      await strapi.documents('api::player.player').update({
        documentId: player.documentId,
        data: { user: matchedUser.documentId ?? matchedUser.id },
      });
    }

    if (isTournamentAdminRole(matchedUser.role)) {
      return {
        status: 'already_admin',
        accountCreated: false,
        message: `Người chơi "${player.name}" (tài khoản "${matchedUser.username}") đã có quyền Quản trị viên.`,
        user: formatUserSummary(matchedUser, player),
        player: playerSummary,
      };
    }

    const editedUser = await userService.edit(Number(matchedUser.id), {
      role: tournamentAdminRole.id,
      confirmed: true,
    });
    const resolvedUser = mergeRoleIntoUser(editedUser || matchedUser, tournamentAdminRole);

    return {
      status: 'promoted',
      accountCreated: false,
      message: `Đã cấp quyền Quản trị viên cho người chơi "${player.name}" (tài khoản "${resolvedUser.username}").`,
      user: formatUserSummary(resolvedUser, player),
      player: playerSummary,
    };
  }

  // Auto-create account for unlinked player
  const rawExplicitUsername =
    typeof payload.username === 'string' ? payload.username.trim() : '';
  let username: string;
  if (rawExplicitUsername.length > 0) {
    if (!USERNAME_REGEX.test(rawExplicitUsername)) {
      throw new AdminInviteError(
        400,
        'Tên đăng nhập chỉ được dùng chữ cái không dấu, số, dấu gạch dưới (_), gạch ngang (-) hoặc dấu chấm (.), không chứa khoảng trắng và từ 3–50 ký tự.'
      );
    }
    const duplicateUser = users.some(
      (u) => normalizeIdentity(u?.username) === normalizeIdentity(rawExplicitUsername)
    );
    if (duplicateUser) {
      throw new AdminInviteError(
        409,
        `Tên đăng nhập "${rawExplicitUsername}" đã tồn tại. Vui lòng chọn tên khác.`
      );
    }
    username = rawExplicitUsername;
  } else {
    username = buildUniqueUsername(player.name, users);
  }

  const explicitEmail = typeof payload.email === 'string' ? payload.email : undefined;
  const email = buildUniqueEmail(username, users, explicitEmail, player.id);

  const rawExplicitPassword =
    typeof payload.password === 'string' ? payload.password.trim() : '';
  let chosenPassword: string;
  if (rawExplicitPassword.length > 0) {
    if (rawExplicitPassword.length < 6) {
      throw new AdminInviteError(400, 'Mật khẩu phải có ít nhất 6 ký tự.');
    }
    chosenPassword = rawExplicitPassword;
  } else {
    chosenPassword = resolveDefaultInvitePassword(options?.env);
  }

  const createdUser = await userService.add({
    username,
    email,
    password: chosenPassword,
    provider: 'local',
    confirmed: true,
    blocked: false,
    role: tournamentAdminRole.id,
  });

  try {
    await strapi.documents('api::player.player').update({
      documentId: player.documentId,
      data: { user: createdUser.documentId ?? createdUser.id },
    });
  } catch (linkErr) {
    try {
      if (typeof userService.remove === 'function' && createdUser?.id != null) {
        await userService.remove({ id: createdUser.id });
      } else if (createdUser?.documentId) {
        await strapi.documents('plugin::users-permissions.user').delete({
          documentId: createdUser.documentId,
        });
      }
    } catch {
      // Best-effort orphan cleanup; rethrow the original linking error.
    }
    throw linkErr;
  }

  const resolvedCreatedUser = mergeRoleIntoUser(createdUser, tournamentAdminRole);

  return {
    status: 'created_and_invited',
    accountCreated: true,
    message: `Đã tạo tài khoản "${resolvedCreatedUser.username}" và cấp quyền Quản trị viên cho người chơi "${player.name}".`,
    user: formatUserSummary(resolvedCreatedUser, player),
    player: playerSummary,
    defaultPassword: chosenPassword,
  };
}

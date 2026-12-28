import { normalizeScoringRule, pointsForResult, ScoringRule } from './scoring';

export function extractChallongeSlug(urlOrSlug?: string | null): string | null {
  if (!urlOrSlug) return null;
  const trimmed = urlOrSlug.trim();
  if (!trimmed) return null;

  if (!trimmed.includes('://') && !trimmed.includes('challonge.com')) {
    return trimmed.replace(/^\/+|\/+$/g, '');
  }

  try {
    const normalized = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
    const parsed = new URL(normalized);
    const pathParts = parsed.pathname.split('/').filter(Boolean);
    if (pathParts.length === 0) return null;
    const slug = pathParts[pathParts.length - 1];
    const hostParts = parsed.hostname.split('.');
    // Subdomain tournaments use "subdomain-slug" format in Challonge v1 API
    if (hostParts.length > 2 && hostParts[0] !== 'www' && hostParts[0] !== 'api') {
      return `${hostParts[0]}-${slug}`;
    }
    return slug;
  } catch {
    return null;
  }
}

export class ChallongeSyncError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

interface ChallongeParticipant {
  id: number;
  name?: string;
  display_name?: string;
  challonge_username?: string;
  username?: string;
}

interface ChallongeMatch {
  id: number;
  round: number;
  state: string;
  player1_id: number | null;
  player2_id: number | null;
  winner_id: number | null;
  loser_id: number | null;
  scores_csv?: string;
}

export interface ImportedRoundEntry {
  participant: ChallongeParticipant;
  round_number: number;
  result: 'win' | 'draw' | 'loss' | 'bye';
  points: number;
  opponent_name: string | null;
  note: string | null;
}

export interface ChallongeCredentials {
  apiKey?: string;
  clientId?: string;
  clientSecret?: string;
}

interface ChallongeV2Resource {
  id?: string | number;
  type?: string;
  attributes?: Record<string, any>;
  relationships?: Record<string, { data?: { id?: string | number; type?: string } | Array<{ id?: string | number; type?: string }> | null }>;
}

const CHALLONGE_BYE_OPPONENT = 'BYE';
const CHALLONGE_BYE_NOTE = 'Đồng bộ từ Challonge (BYE)';

interface CachedOAuthToken {
  accessToken: string;
  expiresAtMs: number;
}

const oauthTokenCache = new Map<string, CachedOAuthToken>();

async function fetchChallongeV2AccessToken(
  clientId: string,
  clientSecret: string
): Promise<string> {
  const cacheKey = `${clientId}:${clientSecret}`;
  const cached = oauthTokenCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAtMs) {
    return cached.accessToken;
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });

  const tokenRes = await fetch('https://api.challonge.com/oauth/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: body.toString(),
  });

  if (!tokenRes.ok) {
    const detail = await tokenRes.text().catch(() => '');
    throw new ChallongeSyncError(
      `Không thể xác thực Challonge OAuth (${tokenRes.status}). Kiểm tra lại CHALLONGE_CLIENT_ID và CHALLONGE_CLIENT_SECRET.${detail ? ` (${detail.slice(0, 120)})` : ''}`,
      tokenRes.status === 401 ? 401 : 400
    );
  }

  const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!tokenJson.access_token) {
    throw new ChallongeSyncError(
      'Challonge OAuth không trả về access_token hợp lệ.',
      502
    );
  }

  const expiresInSec = Number(tokenJson.expires_in);
  const ttlSeconds = Number.isFinite(expiresInSec) ? Math.max(0, expiresInSec - 60) : 0;
  if (ttlSeconds > 0) {
    oauthTokenCache.set(cacheKey, {
      accessToken: tokenJson.access_token,
      expiresAtMs: Date.now() + ttlSeconds * 1000,
    });
  }

  return tokenJson.access_token;
}

async function fetchChallongeV2Json(
  path: string,
  headers: Record<string, string>,
  onUnauthorized?: () => void
): Promise<any> {
  const res = await fetch(`https://api.challonge.com/v2.1/${path}`, {
    method: 'GET',
    headers,
  });

  if (res.status === 401 || res.status === 403) {
    if (res.status === 401) onUnauthorized?.();
    throw new ChallongeSyncError(
      'Challonge API v2.1 từ chối truy cập (401/403). Kiểm tra lại quyền ứng dụng trên connect.challonge.com hoặc đảm bảo giải đấu không ở chế độ riêng tư.',
      res.status
    );
  }
  if (res.status === 404) {
    throw new ChallongeSyncError(
      'Không tìm thấy giải đấu trên Challonge API v2.1 (404). Kiểm tra lại slug, hoặc đảm bảo giải đấu thuộc tài khoản / quyền Admin của bạn (API v2.1 không cho phép đọc giải của người khác tạo).',
      404
    );
  }
  if (res.status === 429) {
    throw new ChallongeSyncError(
      'Challonge API đã vượt giới hạn request (429). Vui lòng thử lại sau.',
      429
    );
  }
  if (!res.ok) {
    throw new ChallongeSyncError(
      `Lỗi khi gọi Challonge API v2.1 (HTTP ${res.status}).`,
      502
    );
  }

  return res.json();
}

async function fetchChallongeV2Paginated(
  basePath: string,
  perPage: number,
  headers: Record<string, string>,
  onUnauthorized?: () => void
): Promise<ChallongeV2Resource[]> {
  const all: ChallongeV2Resource[] = [];
  let page = 1;
  const maxPages = 100;

  while (page <= maxPages) {
    const separator = basePath.includes('?') ? '&' : '?';
    const payload = await fetchChallongeV2Json(
      `${basePath}${separator}page=${page}&per_page=${perPage}`,
      headers,
      onUnauthorized
    );
    const items: ChallongeV2Resource[] = Array.isArray(payload?.data) ? payload.data : [];
    all.push(...items);

    const meta = payload?.meta;
    const totalPages = Number(meta?.total_pages ?? meta?.totalPages);
    const currentPage = Number(meta?.current_page ?? meta?.currentPage ?? page);
    const nextPage = meta?.next_page ?? meta?.nextPage;
    const hasExplicitNullNextLink =
      payload?.links && 'next' in payload.links && !payload.links.next;

    const reachedLastPageByMeta =
      (Number.isFinite(totalPages) && totalPages > 0 && currentPage >= totalPages) ||
      nextPage === null ||
      Boolean(hasExplicitNullNextLink);

    if (items.length < perPage || reachedLastPageByMeta) {
      break;
    }

    page += 1;
  }

  return all;
}

function getRelId(
  item: ChallongeV2Resource,
  relKey: string
): number | null {
  const data = item.relationships?.[relKey]?.data;
  if (!data || Array.isArray(data) || data.id == null) return null;
  const num = Number(data.id);
  return Number.isFinite(num) ? num : null;
}

export type MappedTournamentStatus = 'upcoming' | 'ongoing' | 'completed';

export interface ParsedChallongeTournament {
  tournamentName: string | null;
  tournamentStatus: MappedTournamentStatus;
  tournamentStartDate: string | null;
  participants: ChallongeParticipant[];
  entries: ImportedRoundEntry[];
  totalRounds: number;
}

function mapChallongeStateToStatus(state?: string | null): MappedTournamentStatus {
  const s = String(state || '').toLowerCase();
  if (s === 'complete' || s === 'awaiting_review') return 'completed';
  if (s === 'underway' || s === 'checking_in' || s === 'checked_in') return 'ongoing';
  return 'upcoming';
}

async function fetchChallongeV2Tournament(
  slug: string,
  creds: { apiKey?: string; clientId?: string; clientSecret?: string },
  rule: Partial<ScoringRule>
): Promise<ParsedChallongeTournament> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/vnd.api+json',
    Accept: 'application/json',
  };

  let invalidateToken: (() => void) | undefined;

  if (creds.clientId && creds.clientSecret) {
    const cacheKey = `${creds.clientId}:${creds.clientSecret}`;
    invalidateToken = () => oauthTokenCache.delete(cacheKey);
    const token = await fetchChallongeV2AccessToken(creds.clientId, creds.clientSecret);
    headers['Authorization-Type'] = 'v2';
    headers.Authorization = `Bearer ${token}`;
  } else if (creds.apiKey) {
    headers['Authorization-Type'] = 'v1';
    headers.Authorization = creds.apiKey;
  }

  const encodedSlug = encodeURIComponent(slug);
  const [tournamentPayload, rawParticipants, rawMatches] = await Promise.all([
    fetchChallongeV2Json(`tournaments/${encodedSlug}.json`, headers, invalidateToken),
    fetchChallongeV2Paginated(
      `tournaments/${encodedSlug}/participants.json`,
      200,
      headers,
      invalidateToken
    ),
    fetchChallongeV2Paginated(
      `tournaments/${encodedSlug}/matches.json`,
      500,
      headers,
      invalidateToken
    ),
  ]);

  const tournamentAttrs = tournamentPayload?.data?.attributes ?? {};
  const tournamentName: string | null = tournamentAttrs?.name
    ? String(tournamentAttrs.name).trim() || null
    : null;
  const tournamentStatus = mapChallongeStateToStatus(tournamentAttrs?.state);
  const tournamentStartDate: string | null =
    tournamentAttrs?.timestamps?.started_at ||
    tournamentAttrs?.timestamps?.starts_at ||
    tournamentAttrs?.timestamps?.created_at ||
    tournamentAttrs?.starts_at ||
    null;

  const participants: ChallongeParticipant[] = [];
  const participantMap = new Map<number, ChallongeParticipant>();

  for (const item of rawParticipants) {
    const attrs = item.attributes ?? {};
    const id = Number(item.id);
    if (!Number.isFinite(id)) continue;
    const rawName = String(attrs.display_name || attrs.name || attrs.username || `Player ${id}`).trim();
    const username = attrs.username ? String(attrs.username).trim() : null;
    const p: ChallongeParticipant = {
      id,
      name: rawName,
      display_name: rawName,
      username,
    };
    participants.push(p);
    participantMap.set(id, p);
  }

  const normalizedRule = normalizeScoringRule(rule);
  const winPts = normalizedRule.win;
  const drawPts = normalizedRule.draw;
  const lossPts = normalizedRule.loss;
  const byePts = normalizedRule.bye;

  // Map negative round numbers (losers bracket) after positive rounds to match v1
  let maxPositiveRound = 0;
  for (const item of rawMatches) {
    const r = Number(item.attributes?.round ?? 0);
    if (Number.isFinite(r) && r > maxPositiveRound) {
      maxPositiveRound = r;
    }
  }

  const entries: ImportedRoundEntry[] = [];
  let maxRound = 0;

  for (const item of rawMatches) {
    const attrs = item.attributes ?? {};
    if (attrs.state !== 'complete') continue;

    const rawRound = Number(attrs.round ?? 0);
    if (!Number.isFinite(rawRound) || rawRound === 0) continue;
    const roundNumber =
      rawRound > 0 ? rawRound : maxPositiveRound + Math.abs(rawRound);
    if (roundNumber > maxRound) maxRound = roundNumber;

    const p1Id = Number(attrs.player1_id ?? getRelId(item, 'player1') ?? NaN);
    const p2Id = Number(attrs.player2_id ?? getRelId(item, 'player2') ?? NaN);
    const winnerId =
      attrs.winner_id != null
        ? Number(attrs.winner_id)
        : getRelId(item, 'winner');
    const scoreNote =
      typeof attrs.scores === 'string' && attrs.scores.trim()
        ? attrs.scores.trim()
        : undefined;

    const p1 = Number.isFinite(p1Id) ? participantMap.get(p1Id) : undefined;
    const p2 = Number.isFinite(p2Id) ? participantMap.get(p2Id) : undefined;

    if (p1 && !p2) {
      entries.push({
        participant: p1,
        round_number: roundNumber,
        result: 'bye',
        points: byePts,
        opponent_name: CHALLONGE_BYE_OPPONENT,
        note: CHALLONGE_BYE_NOTE,
      });
      continue;
    }

    if (!p1 && p2) {
      entries.push({
        participant: p2,
        round_number: roundNumber,
        result: 'bye',
        points: byePts,
        opponent_name: CHALLONGE_BYE_OPPONENT,
        note: CHALLONGE_BYE_NOTE,
      });
      continue;
    }

    if (p1 && p2) {
      const isDraw = winnerId == null || !Number.isFinite(winnerId);
      const p1Result: 'win' | 'draw' | 'loss' = isDraw
        ? 'draw'
        : winnerId === p1.id
          ? 'win'
          : 'loss';
      const p2Result: 'win' | 'draw' | 'loss' = isDraw
        ? 'draw'
        : winnerId === p2.id
          ? 'win'
          : 'loss';

      entries.push({
        participant: p1,
        round_number: roundNumber,
        result: p1Result,
        points: p1Result === 'win' ? winPts : p1Result === 'draw' ? drawPts : lossPts,
        opponent_name: p2.name,
        note: scoreNote ?? null,
      });

      entries.push({
        participant: p2,
        round_number: roundNumber,
        result: p2Result,
        points: p2Result === 'win' ? winPts : p2Result === 'draw' ? drawPts : lossPts,
        opponent_name: p1.name,
        note: scoreNote ?? null,
      });
    }
  }

  return {
    tournamentName,
    tournamentStatus,
    tournamentStartDate,
    participants,
    entries,
    totalRounds: maxRound,
  };
}

export async function fetchAndParseChallongeTournament(
  slug: string,
  credentials: string | ChallongeCredentials,
  rule: Partial<ScoringRule>
): Promise<ParsedChallongeTournament> {
  const creds: ChallongeCredentials =
    typeof credentials === 'string' ? { apiKey: credentials } : credentials;
  const apiKey = creds.apiKey?.trim() || '';
  const clientId = creds.clientId?.trim() || '';
  const clientSecret = creds.clientSecret?.trim() || '';

  if (!apiKey && !(clientId && clientSecret)) {
    throw new ChallongeSyncError(
      'Chưa cấu hình CHALLONGE_CLIENT_ID / CHALLONGE_CLIENT_SECRET (hoặc CHALLONGE_API_KEY) trong file .env của backend. Vui lòng tạo app tại connect.challonge.com hoặc nhập điểm thủ công.',
      400
    );
  }

  if (clientId && clientSecret) {
    return fetchChallongeV2Tournament(slug, { clientId, clientSecret }, rule);
  }

  const endpoint = `https://api.challonge.com/v1/tournaments/${encodeURIComponent(
    slug
  )}.json?api_key=${encodeURIComponent(apiKey)}&include_participants=1&include_matches=1`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      headers: {
        Accept: 'application/json',
      },
    });
  } catch {
    throw new ChallongeSyncError(
      'Không thể kết nối tới Challonge API. Vui lòng kiểm tra mạng hoặc nhập điểm thủ công.',
      502
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new ChallongeSyncError(
      'Không có quyền truy cập giải đấu trên Challonge (API key không hợp lệ hoặc giải đang ở chế độ private).',
      403
    );
  }

  if (response.status === 404) {
    throw new ChallongeSyncError(
      `Không tìm thấy giải đấu Challonge với slug "${slug}". Vui lòng kiểm tra lại link/slug.`,
      404
    );
  }

  if (!response.ok) {
    throw new ChallongeSyncError(
      `Challonge API trả về lỗi HTTP ${response.status}. Vui lòng thử lại sau hoặc nhập điểm thủ công.`,
      502
    );
  }

  const payload = (await response.json()) as any;
  const tournamentData = payload?.tournament;
  if (!tournamentData) {
    throw new ChallongeSyncError('Dữ liệu trả về từ Challonge không hợp lệ.', 502);
  }

  const participants: ChallongeParticipant[] = (tournamentData.participants || []).map(
    (item: any) => item.participant || item
  );
  const participantMap = new Map<number, ChallongeParticipant>();
  for (const p of participants) {
    participantMap.set(p.id, p);
  }

  const matches: ChallongeMatch[] = (tournamentData.matches || []).map(
    (item: any) => item.match || item
  );

  // Map negative round numbers (losers bracket) after positive rounds to keep round_number >= 1
  const positiveRounds = matches
    .filter((m) => m.round > 0)
    .map((m) => m.round);
  const maxPositiveRound = positiveRounds.length > 0 ? Math.max(...positiveRounds) : 0;

  const entries: ImportedRoundEntry[] = [];
  let maxRound = 0;

  for (const match of matches) {
    if (match.state !== 'complete') continue;
    const mappedRound =
      match.round > 0 ? match.round : maxPositiveRound + Math.abs(match.round);
    if (mappedRound > maxRound) maxRound = mappedRound;

    const p1 = match.player1_id ? participantMap.get(match.player1_id) : undefined;
    const p2 = match.player2_id ? participantMap.get(match.player2_id) : undefined;
    const p1Name = p1?.display_name || p1?.name || p1?.challonge_username || null;
    const p2Name = p2?.display_name || p2?.name || p2?.challonge_username || null;
    const scoreNote = match.scores_csv ? `Challonge: ${match.scores_csv}` : 'Đồng bộ từ Challonge';

    if (p1 && p2) {
      if (match.winner_id === p1.id) {
        entries.push({
          participant: p1,
          round_number: mappedRound,
          result: 'win',
          points: pointsForResult('win', rule),
          opponent_name: p2Name,
          note: scoreNote,
        });
        entries.push({
          participant: p2,
          round_number: mappedRound,
          result: 'loss',
          points: pointsForResult('loss', rule),
          opponent_name: p1Name,
          note: scoreNote,
        });
      } else if (match.winner_id === p2.id) {
        entries.push({
          participant: p1,
          round_number: mappedRound,
          result: 'loss',
          points: pointsForResult('loss', rule),
          opponent_name: p2Name,
          note: scoreNote,
        });
        entries.push({
          participant: p2,
          round_number: mappedRound,
          result: 'win',
          points: pointsForResult('win', rule),
          opponent_name: p1Name,
          note: scoreNote,
        });
      } else {
        entries.push({
          participant: p1,
          round_number: mappedRound,
          result: 'draw',
          points: pointsForResult('draw', rule),
          opponent_name: p2Name,
          note: scoreNote,
        });
        entries.push({
          participant: p2,
          round_number: mappedRound,
          result: 'draw',
          points: pointsForResult('draw', rule),
          opponent_name: p1Name,
          note: scoreNote,
        });
      }
    } else if (p1 && !p2 && match.winner_id === p1.id) {
      entries.push({
        participant: p1,
        round_number: mappedRound,
        result: 'bye',
        points: pointsForResult('bye', rule),
        opponent_name: CHALLONGE_BYE_OPPONENT,
        note: CHALLONGE_BYE_NOTE,
      });
    } else if (p2 && !p1 && match.winner_id === p2.id) {
      entries.push({
        participant: p2,
        round_number: mappedRound,
        result: 'bye',
        points: pointsForResult('bye', rule),
        opponent_name: CHALLONGE_BYE_OPPONENT,
        note: CHALLONGE_BYE_NOTE,
      });
    }
  }

  return {
    tournamentName: tournamentData.name ? String(tournamentData.name).trim() || null : null,
    tournamentStatus: mapChallongeStateToStatus(tournamentData.state),
    tournamentStartDate:
      tournamentData.started_at || tournamentData.start_at || tournamentData.created_at || null,
    participants,
    entries,
    totalRounds: maxRound,
  };
}

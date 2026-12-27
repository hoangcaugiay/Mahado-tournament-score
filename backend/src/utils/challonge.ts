import { pointsForResult, ScoringRule } from './scoring';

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
  note: string;
}

export async function fetchAndParseChallongeTournament(
  slug: string,
  apiKey: string,
  rule: Partial<ScoringRule>
): Promise<{
  tournamentName: string | null;
  participants: ChallongeParticipant[];
  entries: ImportedRoundEntry[];
  totalRounds: number;
}> {
  if (!apiKey) {
    throw new ChallongeSyncError(
      'Chưa cấu hình CHALLONGE_API_KEY trong file .env của backend. Vui lòng thêm API key hoặc nhập điểm thủ công.',
      400
    );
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
        opponent_name: 'BYE',
        note: 'Đồng bộ từ Challonge (BYE)',
      });
    } else if (p2 && !p1 && match.winner_id === p2.id) {
      entries.push({
        participant: p2,
        round_number: mappedRound,
        result: 'bye',
        points: pointsForResult('bye', rule),
        opponent_name: 'BYE',
        note: 'Đồng bộ từ Challonge (BYE)',
      });
    }
  }

  return {
    tournamentName: tournamentData.name || null,
    participants,
    entries,
    totalRounds: maxRound,
  };
}

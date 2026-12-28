import { ParsedChallongeTournament } from './challonge';
import { isSameRoundScore, normalizeOptionalText, runInChunks } from './scoring';

export function normalizePlayerIdentity(value?: string | null): string {
  return String(value ?? '').trim().toLowerCase();
}

export async function loadAllPlayers(strapi: any, pageSize = 200): Promise<any[]> {
  const safePageSize = Number.isFinite(pageSize) ? Math.max(1, Math.floor(pageSize)) : 200;
  const all: any[] = [];
  let start = 0;

  while (true) {
    const batch = await strapi.documents('api::player.player').findMany({
      start,
      limit: safePageSize,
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

interface ExtractedParticipantIdentity {
  participant: ParsedChallongeTournament['participants'][number];
  displayName: string;
  username: string;
  normDisplayName: string;
  normUsername: string;
}

function extractParticipantIdentity(
  participant: ParsedChallongeTournament['participants'][number]
): ExtractedParticipantIdentity {
  const rawDisplayName =
    participant.display_name ||
    participant.name ||
    participant.challonge_username ||
    participant.username ||
    `Player ${participant.id}`;
  const displayName = String(rawDisplayName).trim() || `Player ${participant.id}`;
  const username = String(participant.challonge_username || participant.username || '').trim();

  return {
    participant,
    displayName,
    username,
    normDisplayName: normalizePlayerIdentity(displayName),
    normUsername: normalizePlayerIdentity(username),
  };
}

function findPhaseAMatch(
  existingPlayers: any[],
  usedPlayerDocIds: Set<string>,
  normDisplayName: string,
  normUsername: string
): any | null {
  if (normUsername === '') return null;

  const candidates = existingPlayers.filter(
    (p) =>
      Boolean(p?.documentId) &&
      !usedPlayerDocIds.has(p.documentId) &&
      normalizePlayerIdentity(p.challonge_username) === normUsername
  );
  if (candidates.length === 0) return null;

  return (
    candidates.find((p) => normalizePlayerIdentity(p.name) === normDisplayName) ||
    candidates.find((p) => normalizePlayerIdentity(p.nickname) === normDisplayName) ||
    candidates[0]
  );
}

function findPhaseBMatch(
  existingPlayers: any[],
  usedPlayerDocIds: Set<string>,
  normDisplayName: string,
  normUsername: string
): any | null {
  const eligible = existingPlayers.filter((p) => {
    if (!p?.documentId || usedPlayerDocIds.has(p.documentId)) return false;
    const candUsername = normalizePlayerIdentity(p.challonge_username);
    const hasConflict =
      normUsername !== '' && candUsername !== '' && candUsername !== normUsername;
    return !hasConflict;
  });

  if (eligible.length === 0) return null;

  return (
    eligible.find((p) => normalizePlayerIdentity(p.name) === normDisplayName) ||
    eligible.find((p) => normalizePlayerIdentity(p.nickname) === normDisplayName) ||
    null
  );
}

export async function syncParsedChallongeIntoTournament(
  strapi: any,
  tournament: any,
  parsed: ParsedChallongeTournament,
  slug: string,
  challongeUrl?: string | null,
  options?: { syncName?: boolean; playerPageSize?: number }
) {
  const existingPlayers = await loadAllPlayers(strapi, options?.playerPageSize);
  const usedPlayerDocIds = new Set<string>();
  const participantToPlayer = new Map<number, any>();
  const playerBackfillOps: Array<{ documentId: string; challonge_username: string }> = [];
  let createdPlayers = 0;

  const extractedParticipants = parsed.participants.map(extractParticipantIdentity);

  const bindMatchedPlayer = (
    item: ExtractedParticipantIdentity,
    matched: any
  ) => {
    if (
      item.username !== '' &&
      normalizePlayerIdentity(matched.challonge_username) === ''
    ) {
      matched.challonge_username = item.username;
      playerBackfillOps.push({
        documentId: matched.documentId,
        challonge_username: item.username,
      });
    }
    usedPlayerDocIds.add(matched.documentId);
    participantToPlayer.set(item.participant.id, matched);
  };

  // Phase A: match challonge_username across all participants first
  for (const item of extractedParticipants) {
    if (item.normUsername === '') continue;
    const matched = findPhaseAMatch(
      existingPlayers,
      usedPlayerDocIds,
      item.normDisplayName,
      item.normUsername
    );
    if (matched) {
      bindMatchedPlayer(item, matched);
    }
  }

  // Phase B: fallback matching (with-username first, then without-username) and creation
  const unresolvedWithUsername = extractedParticipants.filter(
    (item) => !participantToPlayer.has(item.participant.id) && item.normUsername !== ''
  );
  const unresolvedWithoutUsername = extractedParticipants.filter(
    (item) => !participantToPlayer.has(item.participant.id) && item.normUsername === ''
  );

  for (const item of [...unresolvedWithUsername, ...unresolvedWithoutUsername]) {
    const matched = findPhaseBMatch(
      existingPlayers,
      usedPlayerDocIds,
      item.normDisplayName,
      item.normUsername
    );

    if (matched) {
      bindMatchedPlayer(item, matched);
      continue;
    }

    let candidateName = item.displayName;
    let suffix = 1;
    while (
      existingPlayers.some(
        (p: any) =>
          normalizePlayerIdentity(p.name) === normalizePlayerIdentity(candidateName)
      )
    ) {
      suffix += 1;
      candidateName = `${item.displayName} (${suffix})`;
    }

    const created = await strapi.documents('api::player.player').create({
      data: {
        name: candidateName,
        nickname: item.username || null,
        challonge_username: item.username || null,
      },
    });
    existingPlayers.push(created);
    if (created?.documentId) {
      usedPlayerDocIds.add(created.documentId);
    }
    participantToPlayer.set(item.participant.id, created);
    createdPlayers += 1;
  }

  await runInChunks(playerBackfillOps, 20, async (op) => {
    await strapi.documents('api::player.player').update({
      documentId: op.documentId,
      data: { challonge_username: op.challonge_username },
    });
  });

  const existingScores = await strapi.documents('api::round-score.round-score').findMany({
    filters: {
      tournament: { documentId: tournament.documentId },
    },
    populate: {
      player: {
        fields: ['documentId'],
      },
    },
    limit: 5000,
  });

  const existingScoreKey = new Map<string, any>();
  for (const s of existingScores) {
    if (s.player?.documentId) {
      existingScoreKey.set(`${s.player.documentId}:${s.round_number}`, s);
    }
  }

  const updateOpsMap = new Map<string, { documentId: string; data: Record<string, any> }>();
  const createOpsMap = new Map<string, Record<string, any>>();

  for (const entry of parsed.entries) {
    const player = participantToPlayer.get(entry.participant.id);
    if (!player) continue;

    const key = `${player.documentId}:${entry.round_number}`;
    const existing = existingScoreKey.get(key);
    const nextOpponent = normalizeOptionalText(entry.opponent_name);
    const nextNote = normalizeOptionalText(entry.note);

    if (existing) {
      if (
        isSameRoundScore(existing, {
          points: entry.points,
          result: entry.result,
          opponent_name: nextOpponent,
          note: nextNote,
        })
      ) {
        continue;
      }
      updateOpsMap.set(key, {
        documentId: existing.documentId,
        data: {
          points: entry.points,
          result: entry.result,
          opponent_name: nextOpponent,
          note: nextNote,
        },
      });
    } else {
      createOpsMap.set(key, {
        tournament: tournament.documentId,
        player: player.documentId,
        round_number: entry.round_number,
        points: entry.points,
        result: entry.result,
        opponent_name: nextOpponent,
        note: nextNote,
      });
    }
  }

  const updateOps = Array.from(updateOpsMap.values());
  const createOps = Array.from(createOpsMap.values());

  await runInChunks(updateOps, 20, async (op) => {
    await strapi.documents('api::round-score.round-score').update({
      documentId: op.documentId,
      data: op.data,
    });
  });

  await runInChunks(createOps, 20, async (data) => {
    await strapi.documents('api::round-score.round-score').create({ data });
  });

  const createdScores = createOps.length;
  const updatedScores = updateOps.length;

  const nextTotalRounds = Math.max(tournament.total_rounds || 0, parsed.totalRounds);
  const nextStatus = parsed.tournamentStatus || tournament.status || 'upcoming';
  const nextStartDate =
    tournament.start_date || parsed.tournamentStartDate || new Date().toISOString();

  const currentName = String(tournament.name || '').trim();
  const nameLooksUncustomized =
    !currentName ||
    currentName === slug ||
    (tournament.challonge_slug && currentName === String(tournament.challonge_slug).trim());
  const parsedName = parsed.tournamentName ? parsed.tournamentName.trim() : '';
  const shouldSyncName =
    parsedName.length >= 2 && (Boolean(options?.syncName) || nameLooksUncustomized);
  const nextName = shouldSyncName ? parsedName : tournament.name;

  await strapi.documents('api::tournament.tournament').update({
    documentId: tournament.documentId,
    data: {
      challonge_slug: slug,
      ...(challongeUrl ? { challonge_url: challongeUrl } : {}),
      ...(shouldSyncName ? { name: nextName } : {}),
      total_rounds: nextTotalRounds,
      status: nextStatus,
      start_date: nextStartDate,
    },
  });

  return {
    message: `Đồng bộ thành công từ Challonge (${slug}): ${createdScores} điểm mới, ${updatedScores} điểm cập nhật, ${createdPlayers} người chơi mới.`,
    challonge_slug: slug,
    tournament_name: nextName || parsed.tournamentName,
    status: nextStatus,
    start_date: nextStartDate,
    participants_count: parsed.participants.length,
    total_rounds: nextTotalRounds,
    created_players: createdPlayers,
    created_scores: createdScores,
    updated_scores: updatedScores,
  };
}

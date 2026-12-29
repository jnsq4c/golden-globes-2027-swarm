/**
 * Native Awards Voting Systems (`shared/voting-systems.mjs`)
 *
 * Implements three generalized, deterministic, zero-leak awards voting rulesets:
 * 1. `plurality`        — Single-choice plurality (Golden Globes, Grammys, Critics' Choice, BAFTA, Actor Awards)
 * 2. `nomination_slate` — Multi-slot branch nominating ballots (Jan 21 Oscar Nominations)
 * 3. `preferential_irv` — Full Instant-Runoff / Preferential Ranked-Choice Ballot (Mar 14 Oscars Best Picture)
 */

export const VOTING_SYSTEMS = Object.freeze({
  PLURALITY: 'plurality',
  NOMINATION_SLATE: 'nomination_slate',
  PREFERENTIAL_IRV: 'preferential_irv',
});

/**
 * 1. PLURALITY VOTING
 * Each voter casts 1 vote for their top-choice nominee.
 * Highest vote count wins.
 */
export function tallyPlurality({ nomineeIds, singleChoices }) {
  const counts = Object.fromEntries(nomineeIds.map((id) => [id, 0]));
  let totalVotes = 0;

  for (const choiceId of singleChoices) {
    if (choiceId in counts) {
      counts[choiceId] += 1;
      totalVotes += 1;
    }
  }

  let winnerId = nomineeIds[0] ?? null;
  let bestCount = -1;
  const sharesPct = {};

  for (const id of nomineeIds) {
    const count = counts[id];
    sharesPct[id] = totalVotes > 0 ? Number(((count / totalVotes) * 100).toFixed(1)) : 0;
    if (count > bestCount) {
      bestCount = count;
      winnerId = id;
    }
  }

  return {
    votingSystem: VOTING_SYSTEMS.PLURALITY,
    winnerId,
    counts,
    sharesPct,
    totalVotes,
  };
}

/**
 * 2. NOMINATION SLATE VOTING (Multi-Slot Branch Nominating Ballots)
 * Each eligible voter submits a ranked top-K ballot (e.g., top 5 for Acting/Director,
 * top 10 for Best Picture). Contenders earn weighted ballot mentions + #1 passion points,
 * and the top K contenders secure nomination slots.
 *
 * Emits:
 * - `nominatedIds`: exact array of K nominated contender IDs
 * - `ballotMentionPct`: % of eligible voters who placed each contender on their top-K ballot
 * - `firstPlaceCounts`: #1 placement count per contender
 * - `slotScore`: normalized composite nomination score
 * - `bubbleContenders`: contenders around slots K-1..K+2
 */
export function tallyNominationSlate({ nomineeIds, rankedBallots, slots = 5 }) {
  const k = Math.max(1, Math.min(slots, nomineeIds.length));
  const mentionCounts = Object.fromEntries(nomineeIds.map((id) => [id, 0]));
  const firstPlaceCounts = Object.fromEntries(nomineeIds.map((id) => [id, 0]));
  const weightedPoints = Object.fromEntries(nomineeIds.map((id) => [id, 0]));
  const totalVoters = rankedBallots.length;

  for (const ballot of rankedBallots) {
    const topK = ballot.slice(0, k);
    for (let rank = 0; rank < topK.length; rank++) {
      const id = topK[rank];
      if (!(id in mentionCounts)) continue;
      mentionCounts[id] += 1;
      if (rank === 0) firstPlaceCounts[id] += 1;
      // Preferential nomination weight: #1 rank carries stronger passion weight than slot K
      const weight = 1 + (k - rank) / k;
      weightedPoints[id] += weight;
    }
  }

  const ranked = [...nomineeIds].sort((a, b) => {
    const diff = weightedPoints[b] - weightedPoints[a];
    if (Math.abs(diff) > 1e-9) return diff;
    const firstDiff = firstPlaceCounts[b] - firstPlaceCounts[a];
    if (firstDiff !== 0) return firstDiff;
    return a.localeCompare(b);
  });

  const nominatedIds = ranked.slice(0, k);
  const ballotMentionPct = {};
  const totalPoints = Object.values(weightedPoints).reduce((acc, v) => acc + v, 0);
  const sharesPct = {};

  for (const id of nomineeIds) {
    ballotMentionPct[id] =
      totalVoters > 0 ? Number(((mentionCounts[id] / totalVoters) * 100).toFixed(1)) : 0;
    sharesPct[id] =
      totalPoints > 0 ? Number(((weightedPoints[id] / totalPoints) * 100).toFixed(1)) : 0;
  }

  const bubbleStart = Math.max(0, k - 2);
  const bubbleEnd = Math.min(ranked.length, k + 2);
  const bubbleContenders = ranked.slice(bubbleStart, bubbleEnd);

  return {
    votingSystem: VOTING_SYSTEMS.NOMINATION_SLATE,
    slots: k,
    nominatedIds,
    winnerId: nominatedIds[0] ?? null,
    mentionCounts,
    firstPlaceCounts,
    ballotMentionPct,
    sharesPct,
    bubbleContenders,
    totalVotes: totalVoters,
  };
}

/**
 * 3. PREFERENTIAL INSTANT-RUNOFF VOTING (Oscars Best Picture Ranked-Choice Ballot)
 *
 * Each voter submits a full ranked preference ordering over all nominees.
 * In each round:
 * - Count active #1 votes among remaining contenders (strict conservation: sum == totalActiveBallots)
 * - If any contender has > 50% of active votes, they win immediately
 * - Otherwise eliminate the contender with the fewest votes (deterministic tie-break)
 *   and redistribute their ballots to each ballot's next highest-ranked active contender.
 *
 * Emits complete round-by-round elimination telemetry for the UI and invariant checks.
 */
export function tallyPreferentialIrv({ nomineeIds, rankedBallots }) {
  const activeSet = new Set(nomineeIds);
  const rounds = [];
  const totalBallots = rankedBallots.length;

  if (nomineeIds.length === 0 || totalBallots === 0) {
    return {
      votingSystem: VOTING_SYSTEMS.PREFERENTIAL_IRV,
      winnerId: nomineeIds[0] ?? null,
      firstRoundSharesPct: Object.fromEntries(nomineeIds.map((id) => [id, 0])),
      finalRoundSharesPct: Object.fromEntries(nomineeIds.map((id) => [id, 0])),
      rounds: [],
      totalVotes: 0,
    };
  }

  let winnerId = null;
  let roundNum = 0;

  while (activeSet.size > 0) {
    roundNum += 1;
    const activeIds = [...activeSet];
    const counts = Object.fromEntries(activeIds.map((id) => [id, 0]));
    const rankSums = Object.fromEntries(activeIds.map((id) => [id, 0]));
    let activeBallotCount = 0;

    for (const ballot of rankedBallots) {
      let topActive = null;
      for (let i = 0; i < ballot.length; i++) {
        const candidate = ballot[i];
        if (activeSet.has(candidate)) {
          if (topActive === null) topActive = candidate;
          rankSums[candidate] += i + 1;
        }
      }
      if (topActive !== null) {
        counts[topActive] += 1;
        activeBallotCount += 1;
      }
    }

    const voteSharesPct = {};
    for (const id of activeIds) {
      voteSharesPct[id] =
        activeBallotCount > 0
          ? Number(((counts[id] / activeBallotCount) * 100).toFixed(2))
          : 0;
    }

    // Check for strict >50% majority (or last remaining contender)
    const sortedDesc = [...activeIds].sort((a, b) => {
      if (counts[b] !== counts[a]) return counts[b] - counts[a];
      if (rankSums[a] !== rankSums[b]) return rankSums[a] - rankSums[b];
      return a.localeCompare(b);
    });

    const leaderId = sortedDesc[0];
    const majorityThreshold = activeBallotCount / 2;
    const majorityReached = counts[leaderId] > majorityThreshold || activeIds.length === 1;

    if (majorityReached) {
      winnerId = leaderId;
      rounds.push({
        round: roundNum,
        activeContenders: activeIds,
        voteCounts: counts,
        voteSharesPct,
        totalVotes: activeBallotCount,
        eliminatedId: null,
        redistributedVotes: 0,
        majorityReached: true,
        leaderId,
      });
      break;
    }

    // Eliminate lowest-vote contender (tie-break: worst cumulative rank, then reverse alpha)
    const sortedAsc = [...activeIds].sort((a, b) => {
      if (counts[a] !== counts[b]) return counts[a] - counts[b];
      if (rankSums[b] !== rankSums[a]) return rankSums[b] - rankSums[a];
      return b.localeCompare(a);
    });
    const eliminatedId = sortedAsc[0];
    const redistributedVotes = counts[eliminatedId];

    rounds.push({
      round: roundNum,
      activeContenders: activeIds,
      voteCounts: counts,
      voteSharesPct,
      totalVotes: activeBallotCount,
      eliminatedId,
      redistributedVotes,
      majorityReached: false,
      leaderId,
    });

    activeSet.delete(eliminatedId);
  }

  const firstRound = rounds[0];
  const finalRound = rounds[rounds.length - 1];

  const firstRoundSharesPct = Object.fromEntries(
    nomineeIds.map((id) => [id, firstRound?.voteSharesPct?.[id] ?? 0])
  );
  const finalRoundSharesPct = Object.fromEntries(
    nomineeIds.map((id) => [id, finalRound?.voteSharesPct?.[id] ?? 0])
  );

  return {
    votingSystem: VOTING_SYSTEMS.PREFERENTIAL_IRV,
    winnerId,
    firstRoundSharesPct,
    finalRoundSharesPct,
    rounds,
    totalVotes: totalBallots,
  };
}

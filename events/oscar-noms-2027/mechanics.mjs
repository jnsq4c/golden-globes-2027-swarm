/**
 * 99th Academy Awards — Nominations (`oscar-noms-2027`) Mechanics Scaffold
 *
 * Status: SCAFFOLD (awaiting verified Jan 2027 dossier before data lock).
 * Designed for `nomination_slate` branch voting:
 * - Branch-gated nominating ballots (Actors -> 4 Acting races, Directors -> Director, All -> Picture)
 * - Number-one passion weight vs. broad consensus bubble variance
 */

export const BASE_MERIT_PRECURSOR = {};
export const BLOC_AFFINITIES = {};
export const BALLOT_EVAL_ORDER = [
  'oscar-nom-picture',
  'oscar-nom-director',
  'oscar-nom-actor',
  'oscar-nom-actress',
  'oscar-nom-supporting-actor',
  'oscar-nom-supporting-actress',
];

export function getRegionalSeenBump() {
  return 0;
}

export function getNewsShockModifier() {
  return 0;
}

export function getDiscoursePromptSection(enableDiscourseLayer) {
  if (!enableDiscourseLayer) return '';
  return `
ACADEMY BRANCH NOMINATION DYNAMICS (neutral industry context):
- Branch Specialization: Acting categories are nominated exclusively by the Actors Branch, Directing by the Directors Branch, and Best Picture by the full Academy on a ranked 10-slot slate.
- Passion vs. Consensus: Under preferential nomination slates, concentrated #1 passion votes from the International/European Wing or Directors Branch can lift a high-passion title into slots #4–#5 or #9–#10 over a tepid broad-consensus contender.`;
}

export const OSCAR_NOMS_MECHANICS = {
  eventId: 'oscar-noms-2027',
  BASE_MERIT_PRECURSOR,
  BLOC_AFFINITIES,
  BALLOT_EVAL_ORDER,
  getRegionalSeenBump,
  getNewsShockModifier,
  getDiscoursePromptSection,
};

export default OSCAR_NOMS_MECHANICS;

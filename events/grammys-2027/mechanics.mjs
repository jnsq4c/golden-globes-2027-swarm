/**
 * 69th Annual Grammy Awards (`grammys-2027`) Mechanics Scaffold
 *
 * Status: SCAFFOLD (awaiting verified Jan 2027 dossier before data lock).
 * Designed for Recording Academy `plurality` voting:
 * - General Field vs. Genre Field cross-category parking (AOTY / ROTY / SOTY split)
 * - Pop/Mainstream vote-splitting vs. cohesive genre blocs (Nashville, Hip-Hop/R&B, Producers)
 */

export const BASE_MERIT_PRECURSOR = {};
export const BLOC_AFFINITIES = {};
export const BALLOT_EVAL_ORDER = [
  'album-of-the-year',
  'record-of-the-year',
  'song-of-the-year',
  'best-new-artist',
  'best-pop-vocal-album',
  'best-rap-album',
  'best-country-album',
  'best-alternative-album',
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
RECORDING ACADEMY VOTING DYNAMICS (neutral industry context):
- General Field Split: Voters frequently split Album of the Year (body of work), Record of the Year (production & sonic craft), and Song of the Year (songwriting) rather than letting one blockbuster sweep all three.
- Pop Vote-Splitting vs. Cohesive Blocs: When 3+ mainstream pop albums share AOTY, cohesive Nashville, Producers & Engineers, or Indie/Alt blocs can decide plurality outcomes.`;
}

export const GRAMMYS_MECHANICS = {
  eventId: 'grammys-2027',
  BASE_MERIT_PRECURSOR,
  BLOC_AFFINITIES,
  BALLOT_EVAL_ORDER,
  getRegionalSeenBump,
  getNewsShockModifier,
  getDiscoursePromptSection,
};

export default GRAMMYS_MECHANICS;

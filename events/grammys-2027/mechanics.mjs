/**
 * 69th Annual Grammy Awards (`grammys-2027`) Verified Mechanistic Rules
 *
 * Strictly zero-leak Recording Academy voting mechanics:
 * - 6 genre/craft bloc affinities grounded in Recording Academy chapter & wing structure
 * - Cross-category General Field splitting (AOTY / ROTY / SOTY spread-the-wealth parking)
 * - 4x AOTY winner recency/saturation drag vs. overdue ROTY/SOTY narratives
 * - Posthumous tribute & P&E sonic-craft premiums
 */

export const BLOC_AFFINITIES = {
  BLOC_POP_MAINSTREAM: {
    'bruno-mars-aoty': 0.85,
    'bruno-mars-roty': 0.92,
    'bruno-mars-soty': 0.72,
    'bruno-mars-pop': 0.88,
    'taylor-swift-aoty': 0.72,
    'taylor-swift-roty': 0.82,
    'taylor-swift-soty': 0.78,
    'olivia-rodrigo-aoty': 0.62,
    'olivia-rodrigo-roty': 0.65,
    'olivia-rodrigo-soty': 0.62,
    'olivia-rodrigo-pop': 0.68,
    'raye-aoty': 0.58,
    'raye-roty': 0.64,
    'ariana-grande-pop': 0.65,
    'ariana-grande-soty': 0.55,
    'tame-impala-jennie-roty': 0.58,
    'cardi-b-rap': 0.68,
  },
  BLOC_HIPHOP_RNB: {
    'bruno-mars-aoty': 0.62,
    'bruno-mars-roty': 0.74,
    'raye-aoty': 0.68,
    'raye-roty': 0.72,
    'raye-soty': 0.66,
    'olivia-dean-aoty': 0.65,
    'olivia-dean-roty': 0.68,
    'don-toliver-bna': 1.15,
    'don-toliver-rap': 1.08,
    'the-womack-sisters-bna': 0.88,
    'busta-dilla-rap': 0.95,
    'rapsody-rap': 0.92,
    'cardi-b-rap': 0.62,
    'wale-rap': 0.64,
  },
  BLOC_INDIE_ALT: {
    'phoebe-bridgers-aoty': 1.18,
    'phoebe-bridgers-alt': 1.15,
    'rosalia-aoty': 0.92,
    'rosalia-roty': 0.88,
    'rosalia-soty': 0.82,
    'rosalia-alt': 0.96,
    'geese-bna': 1.18,
    'geese-alt': 0.95,
    'remi-wolf-bna': 0.72,
    'angine-de-poitrine-bna': 0.74,
    'alabama-shakes-alt': 0.82,
    'charli-xcx-alt': 0.65,
    'olivia-rodrigo-aoty': 0.42,
    'taylor-swift-aoty': -0.45,
  },
  BLOC_COUNTRY_AMERICANA: {
    'ella-langley-aoty': 1.32,
    'ella-langley-roty': 1.28,
    'ella-langley-soty': 1.35,
    'ella-langley-bna': 1.40,
    'ella-langley-cty': 1.28,
    'kacey-musgraves-cty': 1.10,
    'megan-moroney-cty': 0.76,
    'kelsea-ballerini-cty': 0.64,
    'carter-faith-cty': 0.58,
    'alabama-shakes-alt': 0.62,
    'phoebe-bridgers-aoty': 0.45,
  },
  BLOC_PRODUCERS_ENG: {
    'raye-aoty': 0.95,
    'raye-roty': 0.92,
    'raye-soty': 0.88,
    'raye-pop': 0.90,
    'bruno-mars-aoty': 0.98,
    'bruno-mars-roty': 1.05,
    'bruno-mars-pop': 0.94,
    'rosalia-aoty': 0.78,
    'rosalia-roty': 0.82,
    'rosalia-alt': 0.82,
    'olivia-dean-aoty': 0.68,
    'olivia-dean-soty': 0.72,
    'busta-dilla-rap': 1.08,
    'alabama-shakes-alt': 0.85,
    'phoebe-bridgers-alt': 0.74,
    'kanye-west-rap': -0.85,
  },
  BLOC_GLOBAL_UK: {
    'raye-aoty': 1.22,
    'raye-roty': 1.18,
    'raye-soty': 1.15,
    'raye-pop': 1.18,
    'olivia-dean-aoty': 1.12,
    'olivia-dean-roty': 1.08,
    'olivia-dean-soty': 1.05,
    'olivia-dean-pop': 1.08,
    'rosalia-aoty': 1.15,
    'rosalia-roty': 1.10,
    'rosalia-soty': 1.05,
    'rosalia-alt': 1.15,
    'sienna-spiro-bna': 0.95,
    'tame-impala-jennie-roty': 0.85,
    'gorillaz-alt': 0.82,
    'charli-xcx-alt': 0.78,
  },
};

export const BALLOT_EVAL_ORDER = [
  'album-of-the-year',
  'record-of-the-year',
  'song-of-the-year',
  'best-new-artist',
  'best-pop-vocal-album',
  'best-rap-album',
  'best-contemporary-country-album',
  'best-alternative-album',
];

export const INTERNATIONAL_WAVE_BLOCS = new Set(['BLOC_GLOBAL_UK', 'BLOC_INDIE_ALT']);

export function getRegionalSeenBump(work, blocId) {
  if (
    (work === 'THIS MUSIC MAY CONTAIN HOPE.' || work === 'The Art of Loving') &&
    blocId === 'BLOC_GLOBAL_UK'
  ) {
    return 0.06;
  }
  if (work === 'Dandelion' && blocId === 'BLOC_COUNTRY_AMERICANA') return 0.10;
  if (work === 'Getting Killed' && blocId === 'BLOC_INDIE_ALT') return 0.14;
  return 0;
}

const GENRE_ALBUM_CATEGORIES = new Set([
  'best-pop-vocal-album',
  'best-rap-album',
  'best-contemporary-country-album',
  'best-alternative-album',
]);

export function getParkingTerm(catId, nom, ballot, filmAwardsCount, repeatFilmPenalty) {
  const workKey = nom.film || nom.name;
  const priorWins = filmAwardsCount[workKey] || 0;
  let term = 0;

  // General Field split: Recording Academy frequently splits AOTY, ROTY, and SOTY
  if ((catId === 'record-of-the-year' || catId === 'song-of-the-year') && priorWins >= 1) {
    term -= repeatFilmPenalty * priorWins * 0.62;
  }

  // Genre Field coattail floor: AOTY winner rarely loses its own Genre Album category
  if (GENRE_ALBUM_CATEGORIES.has(catId) && priorWins >= 1) {
    term += repeatFilmPenalty * 0.45;
  }

  return term;
}

export function getNewsShockModifier(newsShock, blocId, nomId, roundIndex) {
  if (!newsShock || newsShock === 'NONE' || roundIndex < 2) return 0;
  const scale = roundIndex === 2 ? 0.85 : 1.05;

  if (newsShock === 'POP_VOTE_SPLIT') {
    if (
      nomId.startsWith('taylor-swift-') ||
      nomId.startsWith('olivia-rodrigo-') ||
      nomId.startsWith('olivia-dean-')
    ) {
      return blocId === 'BLOC_POP_MAINSTREAM' ? -0.35 * scale : -0.15 * scale;
    }
    if (nomId.startsWith('ella-langley-') || nomId.startsWith('rosalia-')) {
      return 0.35 * scale;
    }
  }

  if (newsShock === 'CRAFT_CONSOLIDATION') {
    if (nomId.startsWith('raye-') || nomId.startsWith('bruno-mars-')) {
      return blocId === 'BLOC_PRODUCERS_ENG' ? 0.65 * scale : 0.25 * scale;
    }
    if (nomId === 'busta-dilla-rap') return 0.55 * scale;
  }

  return 0;
}

export function getDiscoursePromptSection(enableDiscourseLayer) {
  if (!enableDiscourseLayer) return '';
  return `
69TH GRAMMY AWARDS VOTING DYNAMICS (neutral industry context):
- General Field Split: Recording Academy members frequently split Album of the Year (body of work), Record of the Year (production & sonic architecture), and Song of the Year (songwriting craft), especially when artists submit different tracks across ROTY and SOTY (Bruno Mars: "I Just Might" vs. "Risk It All"; Taylor Swift: "The Fate of Ophelia" vs. "I Knew It, I Knew You").
- Independent Craft vs. Legacy Saturation: RAYE leads the field with 11 nominations including Songwriter of the Year; Bruno Mars brings elite Producers & Engineers support; Taylor Swift faces 4-time AOTY winner fatigue alongside an overdue ROTY/SOTY narrative.
- Cohesive Genre Blocs: Ella Langley is the lone Big 4 sweeper (AOTY/ROTY/SOTY/BNA) with unified Nashville backing, while ROSALÍA and Phoebe Bridgers anchor Indie/Alt and Global crossover blocs.`;
}

export const GRAMMYS_MECHANICS = {
  eventId: 'grammys-2027',
  BASE_MERIT_PRECURSOR: {},
  BLOC_AFFINITIES,
  BALLOT_EVAL_ORDER,
  INTERNATIONAL_WAVE_BLOCS,
  getRegionalSeenBump,
  getParkingTerm,
  getNewsShockModifier,
  getDiscoursePromptSection,
};

export default GRAMMYS_MECHANICS;

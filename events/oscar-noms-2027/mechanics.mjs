/**
 * 99th Academy Awards — Nominations (`oscar-noms-2027`) Verified Mechanistic Rules
 *
 * Strictly zero-leak AMPAS branch nominating mechanics (`nomination_slate`):
 * - Branch-gated ballots (Actors -> 4 Acting races, Directors -> Director, All -> Picture)
 * - 6 AMPAS branch/wing affinities grounded in Academy demographics & precursor history
 * - Documentary-in-Best-Picture institutional friction vs. #1 passion (`You Can See Everything`)
 * - International/European Wing passion boost on Directors & Best Picture bubble slots
 */

export const BLOC_AFFINITIES = {
  BLOC_ACTORS: {
    'the-invite': 0.72,
    'wild-horse-nine': 0.68,
    'the-debut': 0.85,
    'elsinore': 0.74,
    'i-play-rocky': 0.65,
    'john-malkovich': 0.75,
    'andrew-scott': 0.82,
    'julianne-moore': 0.85,
    'olivia-wilde-act': 0.58,
    'paul-giamatti': 0.88,
    'andrew-garfield': 0.74,
    'penelope-cruz': 0.82,
    'samantha-morton': 0.76,
    'anne-hathaway': 0.68,
    'amanda-seyfried': 0.42, // Slight documentary-performance format skepticism among traditional Actors
  },
  BLOC_DIRECTORS: {
    'the-odyssey': 0.82,
    'you-can-see-everything': 0.88,
    'la-bola-negra': 0.76,
    'possible-love': 0.92,
    'all-of-a-sudden': 0.86,
    'christopher-nolan': 0.90,
    'fielder-oppenheim': 0.88,
    'ambrossi-calvo': 0.78,
    'lee-chang-dong': 0.96,
    'ryusuke-hamaguchi': 0.94,
    'alejandro-inarritu': 0.52,
    'project-hail-mary': -0.25,
    'i-play-rocky': -0.35,
  },
  BLOC_WRITERS: {
    'wild-horse-nine': 0.85,
    'the-invite': 0.84,
    'possible-love': 0.88,
    'the-debut': 0.78,
    'you-can-see-everything': 0.72,
    'la-bola-negra': 0.68,
  },
  BLOC_INTL_EURO: {
    'la-bola-negra': 1.25,
    'possible-love': 1.18,
    'all-of-a-sudden': 1.12,
    'elsinore': 0.72,
    'ambrossi-calvo': 1.18,
    'lee-chang-dong': 1.12,
    'ryusuke-hamaguchi': 1.08,
    'jeon-do-yeon': 1.15,
    'sandra-huller': 1.12,
    'sandra-huller-supp': 1.08,
    'virginie-efira': 1.05,
    'renate-reinsve': 0.96,
    'tao-okamoto': 1.02,
    'guitarricadelafuente': 1.08,
    'i-play-rocky': -0.45,
  },
  BLOC_CRAFT_TECH: {
    'the-odyssey': 1.18,
    'project-hail-mary': 0.96,
    'dune-part-three': 1.05,
    'digger': 0.58,
    'la-bola-negra': 0.62,
    'obsession': 0.45,
  },
  BLOC_PRODUCERS: {
    'the-odyssey': 0.96,
    'project-hail-mary': 0.88,
    'wild-horse-nine': 0.78,
    'i-play-rocky': 0.82,
    'the-invite': 0.74,
    'you-can-see-everything': 0.72,
    'obsession': 0.58,
    'all-of-a-sudden': -0.35,
  },
};

export const BALLOT_EVAL_ORDER = [
  'oscar-nom-picture',
  'oscar-nom-director',
  'oscar-nom-actor',
  'oscar-nom-actress',
  'oscar-nom-supporting-actor',
  'oscar-nom-supporting-actress',
];

export const INTERNATIONAL_WAVE_BLOCS = new Set(['BLOC_INTL_EURO', 'BLOC_DIRECTORS']);

export function getRegionalSeenBump(film, blocId) {
  if (
    (film === 'All of a Sudden' || film === 'Possible Love' || film === 'Rose' || film === 'Fatherland') &&
    (blocId === 'BLOC_INTL_EURO' || blocId === 'BLOC_DIRECTORS')
  ) {
    return 0.16;
  }
  if (film === 'The Only Living Pickpocket in New York' && blocId === 'BLOC_ACTORS') return 0.14;
  return 0;
}

export function getNewsShockModifier(newsShock, blocId, nomId, roundIndex) {
  if (!newsShock || newsShock === 'NONE' || roundIndex < 2) return 0;
  const scale = roundIndex === 2 ? 0.85 : 1.05;

  if (newsShock === 'GUILD_SURGE') {
    if (
      nomId === 'project-hail-mary' ||
      nomId === 'i-play-rocky' ||
      nomId === 'the-debut' ||
      nomId === 'ryan-gosling' ||
      nomId === 'martin-mcdonagh'
    ) {
      return 0.45 * scale;
    }
  }

  if (newsShock === 'INTL_PASSION_WAVE') {
    if (
      nomId === 'possible-love' ||
      nomId === 'all-of-a-sudden' ||
      nomId === 'lee-chang-dong' ||
      nomId === 'ryusuke-hamaguchi' ||
      nomId === 'virginie-efira' ||
      nomId === 'tao-okamoto' ||
      nomId === 'guitarricadelafuente'
    ) {
      return blocId === 'BLOC_INTL_EURO' || blocId === 'BLOC_DIRECTORS'
        ? 0.65 * scale
        : 0.25 * scale;
    }
  }

  return 0;
}

/**
 * Branch Nomination Coattail & Same-Category Co-Star Split Mechanic:
 * - Cross-branch (Picture -> Director / Acting): ZERO negative repeat-film penalty.
 *   Voters who rank a film highly for Best Picture lift its director and cast on
 *   nominating ballots (coattail effect).
 * - Same-category co-stars (2+ nominees from the same film in one branch slate):
 *   preserves mild intra-category splitting across double-candidate ensembles.
 */
export function getParkingTerm(
  catId,
  nom,
  ballot,
  filmAwardsCount,
  repeatFilmPenalty,
  voter,
  context = null
) {
  const workKey = nom.film || nom.work || nom.name;
  let term = 0;

  if (catId !== 'oscar-nom-picture') {
    const picRanking = context?.rankedBallot?.['oscar-nom-picture'];
    const picRankIdx = Array.isArray(picRanking) ? picRanking.indexOf(nom.filmId || '') : -1;
    const picNomByFilm =
      Array.isArray(picRanking) && context?.pictureFilmByNomId
        ? picRanking.findIndex((id) => context.pictureFilmByNomId[id] === workKey)
        : picRankIdx;

    if ((filmAwardsCount[workKey] || 0) >= 1 || (picNomByFilm >= 0 && picNomByFilm < 5)) {
      term += repeatFilmPenalty * 0.72;
    } else if (picNomByFilm >= 5 && picNomByFilm < 10) {
      term += repeatFilmPenalty * 0.36;
    }
  }

  // Same-category double-candidate splitting (e.g., two Supporting co-stars from the same film)
  const catNominees = context?.cat?.nominees;
  if (Array.isArray(catNominees) && catId !== 'oscar-nom-picture') {
    const sameFilmCount = catNominees.filter((n) => (n.film || n.work || n.name) === workKey).length;
    if (sameFilmCount >= 2) {
      term -= repeatFilmPenalty * 0.45 * (sameFilmCount - 1);
    }
  }

  return term;
}

export function getDiscoursePromptSection(enableDiscourseLayer) {
  if (!enableDiscourseLayer) return '';
  return `
99TH ACADEMY AWARDS NOMINATION DYNAMICS (neutral industry context):
- Branch Specialization: Acting categories are nominated exclusively by the Actors Branch (including ~23% international actor members), Directing by the Directors Branch (including ~23% international director members), and Best Picture by the full Academy on a ranked 10-slot slate.
- Historic Documentary Crossover: Nathan Fielder & Lance Oppenheim's You Can See Everything ($100M+ box office, Telluride breakout, 4 critics directing wins, Amanda Seyfried's 8 supporting actress critics wins) is testing whether a documentary can earn a Best Picture nomination for the first time in 99 years.
- International Wing Surge vs. Studio Craft Floor: The International/European Wing (~18% of full Academy, ~23% within Directors and Actors branches) frequently lifts 1–2 non-English auteurs (Ambrossi & Calvo, Lee Chang-dong, Ryusuke Hamaguchi) into Best Director and Picture bubble slots, while Craft/Tech and Producers anchor theatrical tentpoles (The Odyssey, Project Hail Mary, Dune: Part Three).`;
}

export const OSCAR_NOMS_MECHANICS = {
  eventId: 'oscar-noms-2027',
  BASE_MERIT_PRECURSOR: {},
  BLOC_AFFINITIES,
  BALLOT_EVAL_ORDER,
  INTERNATIONAL_WAVE_BLOCS,
  getRegionalSeenBump,
  getParkingTerm,
  getNewsShockModifier,
  getDiscoursePromptSection,
};

export default OSCAR_NOMS_MECHANICS;

/**
 * Golden Globes 2027 (`golden-globes-2027`) Event-Specific Mechanics (v1.2.0 Reference Implementation)
 *
 * Strictly mechanistic, zero-leak rules extracted from shared/sim-core.mjs:
 * - Pre-Jan 2 baseline merit/precursor/FYC/starPower priors
 * - 9-bloc regional & taste affinities
 * - Cross-category "spread the wealth" parking & double-nominee cannibalization
 * - Structural branch-snub ceiling penalty (missed both Director & Screenplay)
 * - Orthogonalized & saturated v1.2 Discourse, Politics & Backlash Layer
 * - Mid-run Dec 26–Jan 1 News Shock utility modifiers
 * - Strategic consolidation in 4-way non-English Drama & Francophone Actress splits
 */

export const BASE_MERIT_PRECURSOR = {
  // Picture - Drama
  'the-odyssey': { base: 1.78, precursor: 0.78, fyc: 0.98, starPower: 0.92 },
  'la-bola-negra': { base: 1.34, precursor: 0.88, fyc: 0.85, starPower: 0.55 },
  'possible-love': { base: 0.68, precursor: 0.98, fyc: 0.52, starPower: 0.3 },
  'all-of-a-sudden': { base: 0.62, precursor: 0.65, fyc: 0.35, starPower: 0.25 },
  'fjord': { base: 0.42, precursor: 0.48, fyc: 0.28, starPower: 0.22 },
  'club-kid': { base: -0.55, precursor: 0.2, fyc: 0.18, starPower: 0.1 },

  // Picture - Musical or Comedy
  'the-invite': { base: 1.44, precursor: 0.78, fyc: 0.74, starPower: 0.62 },
  'wild-horse-nine': { base: 1.38, precursor: 0.88, fyc: 0.84, starPower: 0.58 },
  'project-hail-mary': { base: 0.86, precursor: 0.74, fyc: 0.88, starPower: 0.85 },
  'i-play-rocky': { base: 0.68, precursor: 0.48, fyc: 0.72, starPower: 0.74 },
  'the-debut': { base: 0.78, precursor: 0.42, fyc: 0.54, starPower: 0.55 },
  'obsession': { base: 0.54, precursor: 0.4, fyc: 0.72, starPower: 0.7 },

  // Best Director
  'christopher-nolan': { base: 1.78, precursor: 0.72, fyc: 0.95, starPower: 0.85 },
  'ambrossi-calvo': { base: 1.18, precursor: 0.86, fyc: 0.82, starPower: 0.48 },
  'olivia-wilde-dir': { base: 0.68, precursor: 0.56, fyc: 0.58, starPower: 0.55 },
  'martin-mcdonagh': { base: 0.72, precursor: 0.54, fyc: 0.56, starPower: 0.42 },
  'alejandro-inarritu': { base: 0.44, precursor: 0.18, fyc: 0.45, starPower: 0.5 },
  'jesse-eisenberg': { base: 0.35, precursor: 0.22, fyc: 0.38, starPower: 0.35 },

  // Male Actor - Drama
  'andrew-scott': { base: 1.62, precursor: 0.94, fyc: 0.62, starPower: 0.52 },
  'matt-damon': { base: 1.14, precursor: 0.42, fyc: 0.92, starPower: 0.88 },
  'john-turturro': { base: 0.96, precursor: 0.96, fyc: 0.42, starPower: 0.36 },
  'robert-pattinson': { base: 0.68, precursor: 0.32, fyc: 0.58, starPower: 0.86 },
  'sebastian-stan': { base: 0.52, precursor: 0.28, fyc: 0.38, starPower: 0.48 },
  'pedro-pascal': { base: 0.42, precursor: 0.18, fyc: 0.5, starPower: 0.78 },

  // Female Actor - Drama
  'jeon-do-yeon': { base: 1.66, precursor: 1.08, fyc: 0.78, starPower: 0.46 },
  'sandra-huller': { base: 1.24, precursor: 0.88, fyc: 0.52, starPower: 0.42 },
  'virginie-efira': { base: 0.96, precursor: 0.78, fyc: 0.48, starPower: 0.38 },
  'renate-reinsve': { base: 0.58, precursor: 0.38, fyc: 0.36, starPower: 0.32 },
  'lea-seydoux': { base: 0.42, precursor: 0.24, fyc: 0.45, starPower: 0.44 },
  'emily-blunt': { base: 0.42, precursor: 0.28, fyc: 0.65, starPower: 0.75 },

  // Male Actor - Musical or Comedy
  'john-malkovich': { base: 1.78, precursor: 1.02, fyc: 0.82, starPower: 0.68 },
  'anthony-ippolito': { base: 1.16, precursor: 0.64, fyc: 0.78, starPower: 0.68 },
  'tom-cruise': { base: 0.58, precursor: 0.22, fyc: 0.88, starPower: 1.05 },
  'ryan-gosling': { base: 0.64, precursor: 0.32, fyc: 0.82, starPower: 0.92 },
  'seth-rogen': { base: 0.56, precursor: 0.34, fyc: 0.58, starPower: 0.58 },
  'yura-borisov': { base: 0.44, precursor: 0.28, fyc: 0.34, starPower: 0.28 },

  // Female Actor - Musical or Comedy
  'julianne-moore': { base: 1.76, precursor: 1.02, fyc: 0.78, starPower: 0.72 },
  'inde-navarrette': { base: 1.18, precursor: 0.68, fyc: 0.84, starPower: 0.78 },
  'zendaya': { base: 0.64, precursor: 0.28, fyc: 0.78, starPower: 1.02 },
  'olivia-wilde-act': { base: 0.64, precursor: 0.44, fyc: 0.64, starPower: 0.62 },
  'hannah-einbinder': { base: 0.48, precursor: 0.36, fyc: 0.38, starPower: 0.36 },
  'olivia-colman': { base: 0.46, precursor: 0.26, fyc: 0.36, starPower: 0.48 },
};

export const BLOC_AFFINITIES = {
  BLOC_01: {
    'la-bola-negra': 1.55,
    'ambrossi-calvo': 1.35,
    'alejandro-inarritu': 0.95,
    'wild-horse-nine': 0.72,
    'pedro-pascal': 0.82,
    'the-odyssey': -0.22,
    'christopher-nolan': -0.15,
    'jeon-do-yeon': 0.2,
    'john-malkovich': 0.38,
    'the-invite': 0.28,
  },
  BLOC_02: {
    'la-bola-negra': 0.62,
    'all-of-a-sudden': 0.88,
    'fjord': 0.7,
    'possible-love': 0.48,
    'the-odyssey': -0.15,
    'virginie-efira': 1.15,
    'sandra-huller': 1.05,
    'lea-seydoux': 0.68,
    'renate-reinsve': 0.45,
    'andrew-scott': 0.35,
    'the-invite': 0.35,
    'wild-horse-nine': 0.25,
    'ambrossi-calvo': 0.42,
  },
  BLOC_03: {
    'the-odyssey': 1.25,
    'christopher-nolan': 0.92,
    'matt-damon': 0.72,
    'john-malkovich': 0.55,
    'julianne-moore': 0.55,
    // Institutional Anti-Stunt Mechanic: aligned with BLOC_03 prose rejecting Stallone telecast tie-ins
    'i-play-rocky': -0.1,
    'anthony-ippolito': -0.1,
    'project-hail-mary': 0.52,
    'the-invite': 0.42,
    'tom-cruise': -0.95,
    'emily-blunt': 0.62,
    'zendaya': 0.48,
    'la-bola-negra': -0.35,
  },
  BLOC_04: {
    'possible-love': 1.45,
    'jeon-do-yeon': 1.4,
    'all-of-a-sudden': 0.95,
    'la-bola-negra': 0.18,
    'the-odyssey': 0.25,
    'christopher-nolan': 0.38,
    'the-invite': 0.35,
    'wild-horse-nine': 0.25,
    'andrew-scott': 0.25,
  },
  BLOC_05: {
    'the-odyssey': 0.85,
    'christopher-nolan': 1.05,
    'andrew-scott': 1.15,
    'wild-horse-nine': 0.75,
    'martin-mcdonagh': 0.85,
    'emily-blunt': 0.58,
    'olivia-colman': 0.75,
    'robert-pattinson': 0.45,
    'the-invite': 0.38,
  },
  BLOC_06: {
    'fjord': 1.38,
    'possible-love': 0.68,
    'all-of-a-sudden': 0.55,
    'la-bola-negra': 0.35,
    'the-odyssey': -0.42,
    'renate-reinsve': 1.15,
    'sandra-huller': 1.05,
    'sebastian-stan': 0.85,
    'yura-borisov': 0.95,
    'john-turturro': 0.42,
    'wild-horse-nine': 0.4,
  },
  BLOC_07: {
    'the-odyssey': 0.82,
    'la-bola-negra': 0.65,
    'possible-love': 0.38,
    'project-hail-mary': 0.72,
    'christopher-nolan': 0.75,
    'the-invite': 0.32,
    'matt-damon': 0.4,
    'jeon-do-yeon': 0.35,
  },
  BLOC_08: {
    'the-odyssey': 1.15,
    'obsession': 1.15,
    'project-hail-mary': 0.95,
    'i-play-rocky': 0.82,
    'inde-navarrette': 1.25,
    'zendaya': 0.95,
    'tom-cruise': 0.98,
    'ryan-gosling': 0.82,
    'robert-pattinson': 0.75,
    'anthony-ippolito': 0.68,
    'christopher-nolan': 0.65,
  },
  BLOC_09: {
    'the-invite': 1.08,
    'the-debut': 0.88,
    'club-kid': 0.95,
    'john-turturro': 1.12,
    'hannah-einbinder': 0.95,
    'possible-love': 0.85,
    'olivia-wilde-dir': 0.72,
    'jesse-eisenberg': 0.68,
    'julianne-moore': 0.52,
    'jeon-do-yeon': 0.55,
  },
};

export const NO_DIRECTOR_NO_SCREENPLAY_PENALTY = -0.45;
export const BRANCH_SNUBBED_PICTURE_NOMINEES = new Set([
  'project-hail-mary',
  'obsession',
  'i-play-rocky',
  'fjord',
  'club-kid',
]);

export const FORMAT_AXIS_CAP = 0.35;

export const DISCOURSE_LAYER = {
  polarization: {
    'wild-horse-nine': {
      BLOC_01: { passion: 0.12, alienation: 0.92 },
      BLOC_02: { passion: 0.08, alienation: 0.76 },
      BLOC_06: { passion: 0.05, alienation: 0.64 },
      BLOC_05: { passion: 0.15, alienation: 0.12 },
    },
    'martin-mcdonagh': {
      BLOC_01: { passion: 0.0, alienation: 0.35 },
      BLOC_02: { passion: 0.0, alienation: 0.28 },
    },
    'la-bola-negra': {
      BLOC_01: { passion: 0.42, alienation: 0.05 },
      BLOC_09: { passion: 0.46, alienation: 0.10 },
    },
    'ambrossi-calvo': {
      BLOC_01: { passion: 0.36, alienation: 0.04 },
      BLOC_09: { passion: 0.32, alienation: 0.08 },
    },
  },
  cultureWarBoomerang: {
    'the-odyssey': {
      BLOC_03: 0.22,
      BLOC_05: 0.24,
      BLOC_07: 0.20,
      BLOC_08: 0.24,
      BLOC_09: 0.26,
      BLOC_04: 0.18,
    },
    'christopher-nolan': {
      BLOC_03: 0.18,
      BLOC_05: 0.20,
      BLOC_07: 0.16,
      BLOC_08: 0.18,
      BLOC_09: 0.18,
      BLOC_04: 0.14,
    },
  },
  formatAxis: {
    'the-odyssey': {
      BLOC_02: 0.22,
      BLOC_03: 0.32,
      BLOC_05: 0.28,
    },
    'christopher-nolan': {
      BLOC_02: 0.18,
      BLOC_03: 0.28,
      BLOC_05: 0.24,
    },
    'project-hail-mary': {
      BLOC_02: 0.14,
      BLOC_03: 0.22,
      BLOC_05: 0.16,
    },
    'la-bola-negra': {
      BLOC_02: -0.32,
      BLOC_03: -0.22,
      BLOC_05: -0.30,
      BLOC_06: -0.32,
    },
    'ambrossi-calvo': {
      BLOC_02: -0.26,
      BLOC_03: -0.18,
      BLOC_05: -0.24,
      BLOC_06: -0.26,
    },
    'possible-love': {
      BLOC_02: -0.18,
      BLOC_03: -0.18,
      BLOC_05: -0.18,
    },
  },
  queerWaveNominees: {
    'la-bola-negra': 0.55,
    'ambrossi-calvo': 0.45,
    'andrew-scott': 0.52,
    'club-kid': 0.68,
    'hannah-einbinder': 0.62,
  },
  queerWaveBlocLoad: {
    BLOC_01: 0.55,
    BLOC_02: 0.42,
    BLOC_03: 0.15,
    BLOC_04: 0.28,
    BLOC_05: 0.46,
    BLOC_06: 0.26,
    BLOC_07: 0.14,
    BLOC_08: 0.25,
    BLOC_09: 0.68,
  },
  antiStuntPenalties: {
    BLOC_03: {
      'tom-cruise': -0.78,
      'anthony-ippolito': -0.64,
      'i-play-rocky': -0.44,
    },
    BLOC_02: {
      'tom-cruise': -0.52,
      'anthony-ippolito': -0.46,
      'i-play-rocky': -0.32,
      'alejandro-inarritu': -0.24,
    },
  },
};

export const BALLOT_EVAL_ORDER = [
  'director',
  'actor-comedy',
  'actress-comedy',
  'actor-drama',
  'actress-drama',
  'picture-drama',
  'picture-comedy',
];

export const INTERNATIONAL_WAVE_BLOCS = new Set([
  'BLOC_01',
  'BLOC_02',
  'BLOC_04',
  'BLOC_06',
]);

export function getRegionalSeenBump(film, blocId) {
  if (film === 'La bola negra' && (blocId === 'BLOC_01' || blocId === 'BLOC_02')) return 0.05;
  if (film === 'Possible Love' && blocId === 'BLOC_04') return 0.06;
  if (film === 'All of a Sudden' && (blocId === 'BLOC_02' || blocId === 'BLOC_04')) return 0.24;
  if (film === 'Fjord' && (blocId === 'BLOC_06' || blocId === 'BLOC_02')) return 0.22;
  if (film === 'Rose' && (blocId === 'BLOC_02' || blocId === 'BLOC_06')) return 0.22;
  if (film === 'The Only Living Pickpocket in New York' && blocId === 'BLOC_09') return 0.28;
  if (film === 'Elsinore' && blocId === 'BLOC_05') return 0.18;
  return 0;
}

export function getFycModifier(nom, merit, fycBoost, bloc) {
  let fycModifier = merit.fyc * (fycBoost - 1.0) * bloc.fycSusceptibility * 1.15;
  if (nom.distributor === 'A24' && (nom.film === 'The Invite' || nom.film === 'The Debut')) {
    fycModifier -= 0.16 * fycBoost;
  }
  if (nom.film === 'Wild Horse Nine' || nom.film === 'La bola negra' || nom.film === 'The Odyssey') {
    fycModifier += 0.12 * fycBoost;
  }
  return fycModifier;
}

export function getParkingTerm(catId, nom, ballot, filmAwardsCount, repeatFilmPenalty, voter) {
  let parkingTerm = 0;
  const priorWinsForFilm = filmAwardsCount[nom.film] || 0;
  if (priorWinsForFilm >= 1) {
    parkingTerm -= repeatFilmPenalty * priorWinsForFilm * 0.72;
  }

  if (catId === 'picture-drama') {
    if (ballot['director'] === 'christopher-nolan') {
      if (nom.id === 'the-odyssey') parkingTerm -= repeatFilmPenalty * 0.58;
      if (nom.id === 'la-bola-negra') parkingTerm += repeatFilmPenalty * 0.38;
    }
    if (
      nom.id === 'la-bola-negra' &&
      (voter.blocId === 'BLOC_03' || voter.blocId === 'BLOC_05' || voter.blocId === 'BLOC_07')
    ) {
      parkingTerm -= repeatFilmPenalty * 0.42;
    }
  }

  if (catId === 'actress-drama' && nom.id === 'sandra-huller') {
    if (voter.blocId === 'BLOC_02' || voter.blocId === 'BLOC_06') {
      parkingTerm -= repeatFilmPenalty * 0.65;
    }
  }

  if (
    catId === 'actress-comedy' &&
    nom.id === 'olivia-wilde-act' &&
    ballot['director'] === 'olivia-wilde-dir'
  ) {
    parkingTerm -= repeatFilmPenalty * 1.1;
  }

  if (catId === 'picture-comedy' && nom.id === 'the-invite') {
    if (
      ballot['actor-comedy'] === 'john-malkovich' &&
      ballot['actress-comedy'] === 'julianne-moore'
    ) {
      parkingTerm += repeatFilmPenalty * 0.88;
    }
  }

  return parkingTerm;
}

export function getBranchSnubPenalty(catId, nom) {
  return (catId === 'picture-drama' || catId === 'picture-comedy') &&
    BRANCH_SNUBBED_PICTURE_NOMINEES.has(nom.id)
    ? NO_DIRECTOR_NO_SCREENPLAY_PENALTY
    : 0;
}

export function getDiscourseTerm(nom, voter, roundProgress, globalQueerWaveShock, enableDiscourseLayer) {
  if (!enableDiscourseLayer) return 0;
  let rawDiscourseDelta = 0;

  const pol = DISCOURSE_LAYER.polarization[nom.id]?.[voter.blocId];
  if (pol) {
    const isPassionateSupporter = (voter.personalJitter[nom.id] || 0) > 0.25;
    rawDiscourseDelta += isPassionateSupporter
      ? pol.passion * (0.7 + 0.3 * roundProgress)
      : -pol.alienation * (0.7 + 0.3 * roundProgress);
  }

  const boomerang = DISCOURSE_LAYER.cultureWarBoomerang[nom.id]?.[voter.blocId];
  if (boomerang) {
    rawDiscourseDelta += boomerang * (0.75 + 0.25 * roundProgress);
  }

  const rawFormatAxis = DISCOURSE_LAYER.formatAxis[nom.id]?.[voter.blocId] ?? 0;
  if (rawFormatAxis !== 0) {
    const formatAxisTerm = Math.max(-FORMAT_AXIS_CAP, Math.min(FORMAT_AXIS_CAP, rawFormatAxis));
    rawDiscourseDelta += formatAxisTerm;
  }

  const qwWeight = DISCOURSE_LAYER.queerWaveNominees[nom.id];
  if (qwWeight) {
    const blocLoad = DISCOURSE_LAYER.queerWaveBlocLoad[voter.blocId] ?? 0.25;
    const voterWave = (voter.queerWaveLatent ?? 0) * 0.42 + globalQueerWaveShock;
    rawDiscourseDelta += qwWeight * blocLoad * voterWave;
  }

  const stuntPenalty = DISCOURSE_LAYER.antiStuntPenalties[voter.blocId]?.[nom.id];
  if (stuntPenalty) {
    rawDiscourseDelta += stuntPenalty * (0.75 + 0.25 * roundProgress);
  }

  return 0.8 * Math.tanh(rawDiscourseDelta / 0.8);
}

export function getNewsShockModifier(newsShock, blocId, nomId, roundIndex) {
  if (!newsShock || newsShock === 'NONE' || roundIndex < 2) return 0;
  const scale = roundIndex === 2 ? 0.85 : 1.05;

  switch (newsShock) {
    case 'CRUISE_CONFIRMS': {
      if (nomId === 'tom-cruise') {
        if (blocId === 'BLOC_08' || blocId === 'BLOC_07') return 1.15 * scale;
        if (blocId === 'BLOC_03') return -0.75 * scale;
        if (blocId === 'BLOC_02' || blocId === 'BLOC_06') return -0.55 * scale;
        return 0.22 * scale;
      }
      if (nomId === 'alejandro-inarritu' && (blocId === 'BLOC_08' || blocId === 'BLOC_01')) {
        return 0.42 * scale;
      }
      if (nomId === 'john-malkovich' && blocId === 'BLOC_03') return 0.28 * scale;
      return 0;
    }

    case 'CHILE_OPED_BACKLASH': {
      if (nomId === 'wild-horse-nine') {
        if (blocId === 'BLOC_01') return -1.05 * scale;
        if (blocId === 'BLOC_02' || blocId === 'BLOC_06') return -0.78 * scale;
        if (blocId === 'BLOC_09' || blocId === 'BLOC_04') return -0.42 * scale;
        return -0.2 * scale;
      }
      if (nomId === 'martin-mcdonagh' && (blocId === 'BLOC_01' || blocId === 'BLOC_02')) {
        return -0.5 * scale;
      }
      if (nomId === 'john-malkovich' && blocId === 'BLOC_01') return -0.32 * scale;
      if (nomId === 'the-invite') return 0.52 * scale;
      if (nomId === 'project-hail-mary' && (blocId === 'BLOC_03' || blocId === 'BLOC_07')) {
        return 0.28 * scale;
      }
      return 0;
    }

    case 'THEATRICAL_MANIFESTO': {
      if (nomId === 'the-odyssey') {
        if (blocId === 'BLOC_02' || blocId === 'BLOC_05' || blocId === 'BLOC_03') return 0.82 * scale;
        if (blocId === 'BLOC_06' || blocId === 'BLOC_07') return 0.45 * scale;
        return 0.25 * scale;
      }
      if (nomId === 'christopher-nolan') {
        if (blocId === 'BLOC_02' || blocId === 'BLOC_05' || blocId === 'BLOC_03') return 0.72 * scale;
        return 0.3 * scale;
      }
      if (
        nomId === 'project-hail-mary' &&
        (blocId === 'BLOC_02' || blocId === 'BLOC_03' || blocId === 'BLOC_05')
      ) {
        return 0.42 * scale;
      }
      if (nomId === 'matt-damon' && (blocId === 'BLOC_03' || blocId === 'BLOC_05')) {
        return 0.34 * scale;
      }
      if (
        nomId === 'la-bola-negra' &&
        (blocId === 'BLOC_02' || blocId === 'BLOC_05' || blocId === 'BLOC_06')
      ) {
        return -0.52 * scale;
      }
      if (nomId === 'possible-love' && (blocId === 'BLOC_02' || blocId === 'BLOC_05')) {
        return -0.32 * scale;
      }
      return 0;
    }

    case 'MELODRAMA_PILEON': {
      if (nomId === 'la-bola-negra') {
        if (blocId === 'BLOC_02' || blocId === 'BLOC_05' || blocId === 'BLOC_06') return -0.92 * scale;
        if (blocId === 'BLOC_04' || blocId === 'BLOC_07') return -0.45 * scale;
        if (blocId === 'BLOC_01') return 0.28 * scale;
        return -0.25 * scale;
      }
      if (nomId === 'ambrossi-calvo') {
        if (blocId === 'BLOC_02' || blocId === 'BLOC_05' || blocId === 'BLOC_06') return -0.78 * scale;
        if (blocId === 'BLOC_01') return 0.22 * scale;
        return -0.2 * scale;
      }
      if (nomId === 'the-odyssey') return 0.42 * scale;
      if (nomId === 'christopher-nolan') return 0.38 * scale;
      if (nomId === 'possible-love' && (blocId === 'BLOC_02' || blocId === 'BLOC_04')) {
        return 0.36 * scale;
      }
      return 0;
    }

    default:
      return 0;
  }
}

export function applyStrategicConsolidation({
  catId,
  chosen,
  scores,
  voter,
  strategicConsolidationRate,
  roundProgress,
  enableDiscourseLayer,
  newsShock,
  rng,
}) {
  let nextChosen = chosen;

  if (
    catId === 'picture-drama' &&
    (nextChosen.id === 'possible-love' ||
      nextChosen.id === 'all-of-a-sudden' ||
      nextChosen.id === 'fjord')
  ) {
    const lbnEntry = scores.find((s) => s.id === 'la-bola-negra');
    const margin = nextChosen.score - (lbnEntry ? lbnEntry.score : -99);
    let fatigueDrag = 1.0;
    if (enableDiscourseLayer && (voter.blocId === 'BLOC_02' || voter.blocId === 'BLOC_06')) {
      fatigueDrag = newsShock === 'MELODRAMA_PILEON' ? 0.45 : 0.72;
    }
    const consolidationProb =
      strategicConsolidationRate *
      fatigueDrag *
      roundProgress *
      (margin < 0.9 ? 1.0 : 0.45);
    if (lbnEntry && rng() < consolidationProb) {
      nextChosen = lbnEntry;
    }
  }

  if (catId === 'actress-drama' && nextChosen.id === 'lea-seydoux') {
    const efiraEntry = scores.find((s) => s.id === 'virginie-efira');
    if (efiraEntry && rng() < strategicConsolidationRate * 0.7 * roundProgress) {
      nextChosen = efiraEntry;
    }
  }

  return nextChosen;
}

export function getDiscoursePromptSection(enableDiscourseLayer) {
  if (!enableDiscourseLayer) return '';
  return `
LATE-DECEMBER 2026 CULTURAL & INSTITUTIONAL DISCOURSE CURRENTS (neutral journalistic debates):
- Theatrical vs. Streaming Debate: European, UK, and legacy critics actively debate whether IMAX theatrical tentpoles (The Odyssey, Project Hail Mary) deserve a "theatrical savior" vote over December Netflix streaming drops (La bola negra, Possible Love).
- Political & Tone Polarization: Some Latin American and European journalists praise Wild Horse Nine's dark satire while others question whether its 1973 Chile espionage premise feels glib ("CIA tourism"). Meanwhile, La bola negra inspires fierce queer/Iberian solidarity alongside formalist European fatigue over its 159-minute maximalist melodrama, and mid-December online casting backlash against The Odyssey has triggered defensive solidarity among mainstream press.
- Queer Cinema Wave: Voters notice a cross-category queer cinema statement thread linking La bola negra, Andrew Scott (Elsinore), Club Kid, and Hannah Einbinder.
- Institutional Skepticism: Following the 2026 HFPA-vs-Penske litigation, Legacy HFPA Old Guard (BLOC_03) and Continental European (BLOC_02) journalists harbor sharp internal cynicism toward Tom Cruise's 2021 trophy-return protest and Penske corporate ratings stunts — rejecting perceived reconciliation choreography for Cruise (Digger) or Sylvester Stallone's Cecil B. DeMille telecast tie-in boosting I Play Rocky.`;
}

/**
 * Zero-Mean Cross-Category Regional Bloc Wave Mechanic:
 * Models correlated regional press swings (European Festival, East Asian Critics,
 * Ibero-American, Anglophone/Studio) moving simultaneously across all 7 categories.
 * Every latent wave factor is drawn i.i.d. N(0, 1) -> strictly zero-mean E[shock] = 0
 * for every nominee and bloc, preventing LLN tail collapse without single-nominee tweaks.
 */
export const REGIONAL_CINEMA_CLUSTERS = {
  european: new Set([
    'all-of-a-sudden',
    'fjord',
    'sandra-huller',
    'virginie-efira',
    'renate-reinsve',
    'lea-seydoux',
    'sebastian-stan',
    'yura-borisov',
    'la-bola-negra',
    'ambrossi-calvo',
  ]),
  asian: new Set([
    'possible-love',
    'jeon-do-yeon',
    'all-of-a-sudden',
  ]),
  ibero: new Set([
    'la-bola-negra',
    'ambrossi-calvo',
    'alejandro-inarritu',
    'pedro-pascal',
    'wild-horse-nine',
  ]),
  anglophone: new Set([
    'the-odyssey',
    'christopher-nolan',
    'matt-damon',
    'the-invite',
    'olivia-wilde-dir',
    'olivia-wilde-act',
    'seth-rogen',
    'the-debut',
    'julianne-moore',
    'jesse-eisenberg',
    'andrew-scott',
    'john-turturro',
    'robert-pattinson',
    'emily-blunt',
    'john-malkovich',
    'anthony-ippolito',
    'i-play-rocky',
    'tom-cruise',
    'ryan-gosling',
    'project-hail-mary',
    'inde-navarrette',
    'obsession',
    'zendaya',
    'hannah-einbinder',
    'olivia-colman',
    'martin-mcdonagh',
    'club-kid',
  ]),
};

export const REGIONAL_BLOC_LOADINGS = {
  BLOC_01: { ibero: 0.9, european: 0.35, asian: 0.15, anglophone: 0.15 },
  BLOC_02: { european: 1.0, ibero: 0.4, asian: 0.25, anglophone: 0.15 },
  BLOC_03: { anglophone: 0.85, european: 0.15, ibero: 0.1, asian: 0.1 },
  BLOC_04: { asian: 1.0, european: 0.25, ibero: 0.15, anglophone: 0.2 },
  BLOC_05: { anglophone: 0.8, european: 0.35, ibero: 0.15, asian: 0.2 },
  BLOC_06: { european: 1.0, asian: 0.25, ibero: 0.2, anglophone: 0.1 },
  BLOC_07: { anglophone: 0.55, ibero: 0.35, european: 0.25, asian: 0.3 },
  BLOC_08: { anglophone: 0.9, european: 0.1, ibero: 0.15, asian: 0.15 },
  BLOC_09: { anglophone: 0.6, european: 0.35, asian: 0.35, ibero: 0.3 },
};

export function getRegionalBlocWaveShocks({ dataset, scenarioParams, rng, randomNormal }) {
  const sigmaScale = (scenarioParams?.blocShockSigma ?? 0.35) / 0.35;
  const waveSigma = 0.42 * sigmaScale;
  const regions = ['european', 'asian', 'ibero', 'anglophone'];
  const regionZ = {};
  for (const r of regions) {
    regionZ[r] = randomNormal(rng) * waveSigma;
  }

  const waveShocks = {};
  for (const bloc of dataset.blocs) {
    const loadings = REGIONAL_BLOC_LOADINGS[bloc.id] || {};
    waveShocks[bloc.id] = {};
    for (const cat of dataset.categories) {
      for (const nom of cat.nominees) {
        let delta = 0;
        let memberships = 0;
        for (const r of regions) {
          if (REGIONAL_CINEMA_CLUSTERS[r].has(nom.id)) {
            const blocLoad = loadings[r] ?? 0.25;
            // Combine electorate-wide regional tide (0.55) + bloc-specific regional resonance (0.55 * blocLoad)
            delta += regionZ[r] * (0.55 + 0.55 * blocLoad);
            memberships += 1;
          }
        }
        // Normalize dual-region co-productions (e.g., French-Japanese or Spanish-LatAm) by sqrt(memberships)
        // to preserve identical variance scale across all nominees.
        waveShocks[bloc.id][nom.id] = memberships > 1 ? delta / Math.sqrt(memberships) : delta;
      }
    }
  }
  return waveShocks;
}

export const GOLDEN_GLOBES_MECHANICS = {
  eventId: 'golden-globes-2027',
  BASE_MERIT_PRECURSOR,
  BLOC_AFFINITIES,
  NO_DIRECTOR_NO_SCREENPLAY_PENALTY,
  BRANCH_SNUBBED_PICTURE_NOMINEES,
  FORMAT_AXIS_CAP,
  DISCOURSE_LAYER,
  BALLOT_EVAL_ORDER,
  INTERNATIONAL_WAVE_BLOCS,
  REGIONAL_CINEMA_CLUSTERS,
  REGIONAL_BLOC_LOADINGS,
  getRegionalSeenBump,
  getRegionalBlocWaveShocks,
  getFycModifier,
  getParkingTerm,
  getBranchSnubPenalty,
  getDiscourseTerm,
  getNewsShockModifier,
  applyStrategicConsolidation,
  getDiscoursePromptSection,
};

export default GOLDEN_GLOBES_MECHANICS;

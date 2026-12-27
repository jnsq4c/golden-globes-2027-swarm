/**
 * Core deterministic + stochastic Golden Globes 2027 ballot mechanics shared
 * across Node.js scripts (generate-replays, run-sweep, server) and the browser UI.
 *
 * v1.0.0 — 5 Hard Ballot Constraints (docs/RESEARCH_CONTEXT.md):
 * 1. Single-choice plurality vote-splitting & strategic_consolidation_rate
 * 2. Correlated electorate-wide + regional/linguistic bloc shocks
 * 3. Joint-ballot "spread the wealth" & cross-category parking (repeat_film_penalty)
 * 4. Bernoulli seen_probability screener completion gates + A24 FYC split modifier
 * 5. Hard January 2, 2027 (5:00 p.m. PST) temporal information cutoff
 *
 * v1.1.0 — Toggleable Discourse, Politics & Backlash Layer (`enableDiscourseLayer = true`):
 * 6. Bimodal Political Polarization (Wild Horse Nine CIA-tourism backlash, queer/Iberian solidarity,
 *    Odyssey culture-war boomerang)
 * 7. Format Axis (Theatrical Savior vs. Streaming / Melodrama Fatigue)
 * 8. Cross-Category Cultural Statement Covariance (2026-27 Queer Cinema Wave shared ballot latent factor)
 * 9. Institutional Anti-Stunt Cynicism (post-lawsuit HFPA-vs-Penske friction capping Cruise & Ippolito stunts)
 * 10. Mid-Run Dec 26-Jan 1 News Shocks injected before Round 3 (NONE, CRUISE_CONFIRMS,
 *     CHILE_OPED_BACKLASH, THEATRICAL_MANIFESTO, MELODRAMA_PILEON)
 *
 * v1.2.0 — Calibration Polish & N=100 Final Lock:
 * 11. Orthogonal `formatAxis` capped at ±0.35 max per voter (prevents pro-IMAX / anti-Netflix double-counting)
 * 12. Sub-linear saturation curve `0.8 * Math.tanh(rawDiscourseDelta / 0.8)` on summed discourse deltas
 * 13. Zero-mean `queer_cinema_wave` covariance shock (mean 0.0 across seeds, preserves positive correlation)
 * 14. Structural `no_director_no_screenplay_penalty = -0.45` on Best Picture nominees missing both Director & Screenplay
 */

export const MODEL_PRICING_USD_PER_1M = {
  'gemini-3.5-flash-lite': { input: 0.075, output: 0.30 },
  'gemini-3.5-flash': { input: 0.30, output: 2.50 },
  'gemini-3-flash-preview': { input: 0.30, output: 2.50 },
  'gemini-2.5-flash': { input: 0.30, output: 2.50 },
  'gemini-3.1-pro-preview': { input: 1.25, output: 10.0 },
};

export function estimateCostUsd(model, inputTokens = 0, outputTokens = 0) {
  const pricing =
    MODEL_PRICING_USD_PER_1M[model] ||
    MODEL_PRICING_USD_PER_1M['gemini-3.5-flash-lite'];
  return (
    (inputTokens / 1_000_000) * pricing.input +
    (outputTokens / 1_000_000) * pricing.output
  );
}

/** Deterministic PRNG (Mulberry32) */
export function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Box-Muller standard normal draw */
export function randomNormal(rng) {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/** Late-December (Dec 26 - Jan 1) Mid-Run News Shocks injected before Round 3 */
export const NEWS_SHOCKS = {
  NONE: {
    id: 'NONE',
    shortLabel: 'No Shock (v1.2)',
    label: 'Baseline v1.2 (No Extra Shock)',
    headline: null,
    promptNote: '',
  },
  CRUISE_CONFIRMS: {
    id: 'CRUISE_CONFIRMS',
    shortLabel: 'Cruise Confirms',
    label: 'Tom Cruise confirms Beverly Hilton attendance',
    headline: 'Dec 27 Flash: Tom Cruise confirms Beverly Hilton return, polarizing old-guard vs. pop blocs',
    promptNote:
      'BREAKING DEC 27 NEWS: Tom Cruise has formally confirmed he will attend the January 10 Beverly Hilton ceremony for the first time since returning his trophies in 2021. Entertainment trades buzz about red-carpet reconciliation, while legacy press and European critics bristle at perceived Penske ratings choreography.',
  },
  CHILE_OPED_BACKLASH: {
    id: 'CHILE_OPED_BACKLASH',
    shortLabel: 'Chile Op-Ed',
    label: 'Viral LatAm op-ed slams Wild Horse Nine as CIA tourism',
    headline: 'Dec 27 Flash: Viral Ibero-American op-ed slams Wild Horse Nine as glib 1973 CIA tourism',
    promptNote:
      'BREAKING DEC 27 NEWS: A widely circulated op-ed across Spanish, Chilean, and Argentinian film journals criticizes Wild Horse Nine as glib "CIA tourism" around the 1973 Chilean coup, igniting intense debate among Ibero-American and European critics.',
  },
  THEATRICAL_MANIFESTO: {
    id: 'THEATRICAL_MANIFESTO',
    shortLabel: 'IMAX Manifesto',
    label: 'Major European directors publish pro-IMAX open letter',
    headline: 'Dec 27 Flash: European auteurs publish pro-IMAX theatrical manifesto ahead of ballot lock',
    promptNote:
      'BREAKING DEC 27 NEWS: A coalition of prominent European directors publishes an open letter defending theatrical IMAX exhibition against direct-to-streaming holiday drops, sharpening the cinema-vs-streaming proxy debate among European, UK, and legacy voters.',
  },
  MELODRAMA_PILEON: {
    id: 'MELODRAMA_PILEON',
    shortLabel: 'Runtime Pile-On',
    label: "Critics' backlash trends against La bola negra runtime",
    headline: 'Dec 27 Flash: Formalist critics pile on La bola negra over 159-minute maximalist fatigue',
    promptNote:
      'BREAKING DEC 27 NEWS: Influential European and UK critics spark a late-December backlash arguing La bola negra suffers from 159-minute maximalist melodrama excess, triggering fierce defensive solidarity from Ibero-American and queer-cinema correspondents.',
  },
};

/**
 * Structural pre-Jan 2 baseline utility priors grounded purely in verifiable
 * non-market features from docs/RESEARCH_CONTEXT.md.
 * Notice: ZERO Kalshi or Polymarket odds appear anywhere in these priors.
 */
const BASE_MERIT_PRECURSOR = {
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

/**
 * v1.0 Bloc-to-nominee baseline regional & taste affinities from Table 1 of docs/RESEARCH_CONTEXT.md.
 */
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
    'i-play-rocky': 0.78,
    'anthony-ippolito': 0.72,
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

/**
 * v1.2.0 Structural Branch-Snub Ceiling Penalty:
 * Applied in both Best Motion Picture categories (Drama & Musical/Comedy) to nominees
 * that missed BOTH Best Director and Best Screenplay nominations.
 */
export const NO_DIRECTOR_NO_SCREENPLAY_PENALTY = -0.45;
export const BRANCH_SNUBBED_PICTURE_NOMINEES = new Set([
  'project-hail-mary',
  'obsession',
  'i-play-rocky',
  'fjord',
  'club-kid',
]);

/**
 * v1.2.0 Discourse, Politics & Backlash Layer Parameters
 * - Political polarization (passion vs. alienation) for Wild Horse Nine + queer/Iberian solidarity
 * - Orthogonal `formatAxis` collapsing theatrical_savior_bonus & melodrama_fatigue, capped at ±0.35 max per voter
 * - Zero-mean `queer_cinema_wave` covariance shock (mean 0.0 across seeds)
 * - Institutional anti-stunt cynicism (post-lawsuit HFPA-vs-Penske friction in BLOC_03 & BLOC_02)
 */
export const FORMAT_AXIS_CAP = 0.35;

const DISCOURSE_LAYER = {
  // 1. Bimodal Political Polarization: { passion, alienation }
  //    (Melodrama fatigue is collapsed into orthogonal `formatAxis` below to prevent double-counting)
  polarization: {
    'wild-horse-nine': {
      BLOC_01: { passion: 0.12, alienation: 0.92 }, // LatAm intrigue vs. "CIA tourism" skepticism on 1973 Chile
      BLOC_02: { passion: 0.08, alienation: 0.76 }, // Leftist European press skepticism of glib geopolitical tone
      BLOC_06: { passion: 0.05, alienation: 0.64 }, // Nordic/Eastern European political realism critique
      BLOC_05: { passion: 0.15, alienation: 0.12 },
    },
    'martin-mcdonagh': {
      BLOC_01: { passion: 0.0, alienation: 0.35 },
      BLOC_02: { passion: 0.0, alienation: 0.28 },
    },
    'la-bola-negra': {
      BLOC_01: { passion: 0.42, alienation: 0.05 }, // Fierce defensive queer/Iberian solidarity
      BLOC_09: { passion: 0.46, alienation: 0.10 }, // US festival queer solidarity
    },
    'ambrossi-calvo': {
      BLOC_01: { passion: 0.36, alienation: 0.04 },
      BLOC_09: { passion: 0.32, alienation: 0.08 },
    },
  },

  // Culture-war boomerang floor on The Odyssey (defensive solidarity in mainstream/progressive press)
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

  // 2. Orthogonal Format Axis (collapses theatrical_savior_bonus + melodrama_fatigue, strictly capped at ±0.35/voter)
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
      BLOC_02: -0.32, // Combined Netflix streaming + 159-min melodrama format drag (capped <= ±0.35)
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

  // 3. Cross-Category Cultural Statement Covariance ("2026-27 Queer Cinema Wave", zero-mean across seeds)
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

  // 4. Institutional Anti-Stunt Cynicism (post-lawsuit HFPA-vs-Penske friction in BLOC_03 & BLOC_02)
  antiStuntPenalties: {
    BLOC_03: {
      'tom-cruise': -0.78, // Sharpened bimodal resentment after 2021 trophy return + Penske lawsuit
      'anthony-ippolito': -0.64, // Caps Stallone Cecil B. DeMille corporate-telecast sympathy tail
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

/**
 * Returns utility delta for an active mid-run News Shock (injected in Rounds 3 & 4).
 */
function getNewsShockModifier(newsShock, blocId, nomId, roundIndex) {
  if (!newsShock || newsShock === 'NONE' || roundIndex < 2) return 0;
  // Slightly stronger impact on final lock (Round 4) than initial shock (Round 3)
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
      if (nomId === 'project-hail-mary' && (blocId === 'BLOC_02' || blocId === 'BLOC_03' || blocId === 'BLOC_05')) {
        return 0.42 * scale;
      }
      if (nomId === 'matt-damon' && (blocId === 'BLOC_03' || blocId === 'BLOC_05')) return 0.34 * scale;
      if (nomId === 'la-bola-negra' && (blocId === 'BLOC_02' || blocId === 'BLOC_05' || blocId === 'BLOC_06')) {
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
        if (blocId === 'BLOC_01') return 0.28 * scale; // Defensive backlash rally
        return -0.25 * scale;
      }
      if (nomId === 'ambrossi-calvo') {
        if (blocId === 'BLOC_02' || blocId === 'BLOC_05' || blocId === 'BLOC_06') return -0.78 * scale;
        if (blocId === 'BLOC_01') return 0.22 * scale;
        return -0.2 * scale;
      }
      if (nomId === 'the-odyssey') return 0.42 * scale;
      if (nomId === 'christopher-nolan') return 0.38 * scale;
      if (nomId === 'possible-love' && (blocId === 'BLOC_02' || blocId === 'BLOC_04')) return 0.36 * scale;
      return 0;
    }

    default:
      return 0;
  }
}

/** Sequential ballot evaluation order so cross-category spread-the-wealth applies realistically */
export const BALLOT_EVAL_ORDER = [
  'director',
  'actor-comedy',
  'actress-comedy',
  'actor-drama',
  'actress-drama',
  'picture-drama',
  'picture-comedy',
];

export const PHASE_DEFINITIONS = [
  {
    roundNumber: 1,
    phaseName: 'Ballots Drop',
    dateLabel: 'Dec 18, 2026',
    defaultHeadline: 'KPMG distributes final ballots; holiday screener triage begins',
  },
  {
    roundNumber: 2,
    phaseName: 'Precursor Wave',
    dateLabel: 'Dec 22, 2026',
    defaultHeadline: 'Forque, Florida & OAFFC honors ripple across linguistic press desks',
  },
  {
    roundNumber: 3,
    phaseName: 'Coalition Pivot',
    dateLabel: 'Dec 28, 2026',
    defaultHeadline: 'International blocs weigh theatrical ideology, political backlash & consolidation',
  },
  {
    roundNumber: 4,
    phaseName: 'KPMG Ballot Lock',
    dateLabel: 'Jan 2, 2027 · 5 PM PT',
    defaultHeadline: 'Final ballots sealed 24h before Critics Choice winners are revealed',
  },
];

/**
 * Generates deterministic synthetic voters matching the exact 9-bloc shares (200 voters).
 */
export function generateSyntheticVoters(dataset, seed = 2027) {
  const rng = createRng(seed);
  const voters = [];
  const outletPrefixes = [
    'Cine',
    'Pantalla',
    'Cahiers',
    'Kino',
    'Film',
    'Mundo',
    'Screen',
    'Critica',
    'Ecran',
    'Podium',
    'Vista',
    'Lens',
  ];

  // Collect all unique films for Bernoulli screener completion gates
  const filmMap = new Map();
  for (const cat of dataset.categories) {
    for (const nom of cat.nominees) {
      if (!filmMap.has(nom.film) || nom.seenProb > filmMap.get(nom.film)) {
        filmMap.set(nom.film, nom.seenProb);
      }
    }
  }

  let globalIdx = 0;
  for (const bloc of dataset.blocs) {
    const blocAff = BLOC_AFFINITIES[bloc.id] || {};
    for (let i = 0; i < bloc.voterCount; i++) {
      globalIdx += 1;
      const region = bloc.regions[i % bloc.regions.length];
      const prefix = outletPrefixes[(globalIdx * 7 + i) % outletPrefixes.length];
      const handle = `${prefix}-${String(globalIdx).padStart(3, '0')}`;

      // Roll Bernoulli seen_probability gate for each film, adjusted by bloc affinity
      const seenFilms = {};
      for (const [film, baseSeen] of filmMap.entries()) {
        let regionalBump = 0;
        if (film === 'La bola negra' && (bloc.id === 'BLOC_01' || bloc.id === 'BLOC_02')) regionalBump = 0.05;
        if (film === 'Possible Love' && bloc.id === 'BLOC_04') regionalBump = 0.06;
        if (film === 'All of a Sudden' && (bloc.id === 'BLOC_02' || bloc.id === 'BLOC_04')) regionalBump = 0.24;
        if (film === 'Fjord' && (bloc.id === 'BLOC_06' || bloc.id === 'BLOC_02')) regionalBump = 0.22;
        if (film === 'Rose' && (bloc.id === 'BLOC_02' || bloc.id === 'BLOC_06')) regionalBump = 0.22;
        if (film === 'The Only Living Pickpocket in New York' && bloc.id === 'BLOC_09') regionalBump = 0.28;
        if (film === 'Elsinore' && bloc.id === 'BLOC_05') regionalBump = 0.18;

        const p = Math.min(0.99, Math.max(0.25, baseSeen + regionalBump));
        seenFilms[film] = rng() < p;
      }

      // Per-nominee idiosyncratic voter taste jitter
      const personalJitter = {};
      for (const cat of dataset.categories) {
        for (const nom of cat.nominees) {
          const affinityHint = blocAff[nom.id] || 0;
          personalJitter[nom.id] = randomNormal(rng) * 0.58 + affinityHint * 0.08 * randomNormal(rng);
        }
      }

      // Individual latent factor for the 2026-27 Queer Cinema Wave cultural statement
      const queerWaveLatent = randomNormal(rng);

      voters.push({
        id: `V_${String(globalIdx).padStart(3, '0')}`,
        handle,
        outletRegion: region,
        blocId: bloc.id,
        blocColor: bloc.color,
        seenFilms,
        personalJitter,
        queerWaveLatent,
      });
    }
  }

  return voters;
}

/**
 * Evaluates all 200 synthetic voters across all 7 core film categories for a single seed/round,
 * applying the 5 v1.0 hard constraints + optional v1.1 Discourse, Politics & Backlash Layer
 * + optional mid-run News Shock + batched LLM round deltas.
 */
export function evaluateElectorateBallots({
  dataset,
  voters,
  scenarioParams,
  llmBlocDeltas = {},
  seed = 2027,
  roundIndex = 3,
  enableDiscourseLayer = true,
  newsShock = 'NONE',
}) {
  const rng = createRng(seed * 997 + roundIndex * 131);
  const {
    strategicConsolidationRate,
    precursorWeight,
    fycBoost,
    blocShockSigma,
    repeatFilmPenalty,
  } = scenarioParams;

  // Constraint 2: Correlated electorate-wide + regional/linguistic bloc shocks
  const globalNomineeShocks = {};
  const globalSigma = 0.52 * (blocShockSigma / 0.35);
  for (const cat of dataset.categories) {
    for (const nom of cat.nominees) {
      globalNomineeShocks[nom.id] = randomNormal(rng) * globalSigma;
    }
  }

  // Shared electorate-wide Queer Cinema Wave cultural statement shock (v1.1)
  const globalQueerWaveShock = enableDiscourseLayer ? randomNormal(rng) * 0.34 : 0;

  const blocShocks = {};
  for (const bloc of dataset.blocs) {
    blocShocks[bloc.id] = {};
    const regionalWave = randomNormal(rng) * blocShockSigma * 0.95;
    for (const cat of dataset.categories) {
      for (const nom of cat.nominees) {
        let shock =
          (globalNomineeShocks[nom.id] || 0) +
          randomNormal(rng) * blocShockSigma * 1.25;
        if (
          nom.isNonEnglish &&
          (bloc.id === 'BLOC_01' ||
            bloc.id === 'BLOC_02' ||
            bloc.id === 'BLOC_04' ||
            bloc.id === 'BLOC_06')
        ) {
          shock += regionalWave * 0.55;
        }
        blocShocks[bloc.id][nom.id] = shock;
      }
    }
  }

  const roundProgress = (roundIndex + 1) / 4; // 0.25 -> 0.50 -> 0.75 -> 1.00
  const catMap = Object.fromEntries(dataset.categories.map((c) => [c.id, c]));
  const blocMap = Object.fromEntries(dataset.blocs.map((b) => [b.id, b]));

  const tallyCounts = {};
  for (const cat of dataset.categories) {
    tallyCounts[cat.id] = {};
    for (const nom of cat.nominees) {
      tallyCounts[cat.id][nom.id] = 0;
    }
  }

  const voterBallots = [];

  for (const voter of voters) {
    const bloc = blocMap[voter.blocId];
    const blocAff = BLOC_AFFINITIES[voter.blocId] || {};
    const blocDeltaByCat = llmBlocDeltas[voter.blocId] || {};
    const ballot = {};
    const conviction = {};
    const filmAwardsCount = {};
    let queerStatementMarks = 0;

    // Constraint 3: Evaluate categories sequentially for joint-ballot spread-the-wealth
    for (const catId of BALLOT_EVAL_ORDER) {
      const cat = catMap[catId];
      const catDeltas = blocDeltaByCat[catId] || {};
      const scores = [];

      for (const nom of cat.nominees) {
        const merit = BASE_MERIT_PRECURSOR[nom.id] || {
          base: 0,
          precursor: 0,
          fyc: 0,
          starPower: 0,
        };

        // Constraint 4: Bernoulli seen_probability gate
        const hasSeen =
          voter.seenFilms[nom.film] ||
          (roundProgress >= 0.75 && nom.visibilityTier === 1);
        const screenerPenalty = hasSeen ? 0 : -2.65;

        // Constraint 4b: A24 FYC campaign-split modifier
        let fycModifier = merit.fyc * (fycBoost - 1.0) * bloc.fycSusceptibility * 1.15;
        if (nom.distributor === 'A24' && (nom.film === 'The Invite' || nom.film === 'The Debut')) {
          fycModifier -= 0.16 * fycBoost;
        }
        if (nom.film === 'Wild Horse Nine' || nom.film === 'La bola negra' || nom.film === 'The Odyssey') {
          fycModifier += 0.12 * fycBoost;
        }

        const starTerm = merit.starPower * (fycBoost - 1.0) * (bloc.fycSusceptibility * 0.9);
        const precursorTerm = merit.precursor * precursorWeight * (0.65 + 0.35 * roundProgress);
        const llmDelta = (catDeltas[nom.id] || 0) * 0.55;
        const affinityTerm = blocAff[nom.id] || 0;
        const shockTerm = blocShocks[voter.blocId][nom.id] || 0;
        const jitterTerm = voter.personalJitter[nom.id] || 0;

        // Constraint 3: Joint-ballot "spread the wealth" & cross-category parking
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
          if (nom.id === 'la-bola-negra' && (voter.blocId === 'BLOC_03' || voter.blocId === 'BLOC_05' || voter.blocId === 'BLOC_07')) {
            parkingTerm -= repeatFilmPenalty * 0.42;
          }
        }

        if (catId === 'actress-drama' && nom.id === 'sandra-huller') {
          if (voter.blocId === 'BLOC_02' || voter.blocId === 'BLOC_06') {
            parkingTerm -= repeatFilmPenalty * 0.65;
          }
        }

        if (catId === 'actress-comedy' && nom.id === 'olivia-wilde-act' && ballot['director'] === 'olivia-wilde-dir') {
          parkingTerm -= repeatFilmPenalty * 1.1;
        }

        if (catId === 'picture-comedy' && nom.id === 'the-invite') {
          if (ballot['actor-comedy'] === 'john-malkovich' && ballot['actress-comedy'] === 'julianne-moore') {
            parkingTerm += repeatFilmPenalty * 0.88;
          }
        }

        // === v1.2.0 STRUCTURAL BRANCH-SNUB CEILING PENALTY ===
        // Picture nominees (Drama & M/C) that missed BOTH Best Director and Best Screenplay
        const branchSnubPenalty =
          (catId === 'picture-drama' || catId === 'picture-comedy') &&
          BRANCH_SNUBBED_PICTURE_NOMINEES.has(nom.id)
            ? NO_DIRECTOR_NO_SCREENPLAY_PENALTY
            : 0;

        // === v1.2.0 ORTHOGONALIZED & SATURATED DISCOURSE, POLITICS & BACKLASH LAYER ===
        let discourseTerm = 0;
        if (enableDiscourseLayer) {
          let rawDiscourseDelta = 0;

          // 1a. Bimodal political polarization: separate passion (+#1 pull) vs. alienation (active refusal)
          const pol = DISCOURSE_LAYER.polarization[nom.id]?.[voter.blocId];
          if (pol) {
            const isPassionateSupporter = (voter.personalJitter[nom.id] || 0) > 0.25;
            rawDiscourseDelta += isPassionateSupporter
              ? pol.passion * (0.7 + 0.3 * roundProgress)
              : -pol.alienation * (0.7 + 0.3 * roundProgress);
          }

          // 1b. Culture-war boomerang floor on The Odyssey (defensive solidarity against mid-Dec casting backlash)
          const boomerang = DISCOURSE_LAYER.cultureWarBoomerang[nom.id]?.[voter.blocId];
          if (boomerang) {
            rawDiscourseDelta += boomerang * (0.75 + 0.25 * roundProgress);
          }

          // 2. Orthogonal Format Axis (collapses theatrical_savior_bonus + melodrama_fatigue, capped at ±0.35/voter)
          const rawFormatAxis = DISCOURSE_LAYER.formatAxis[nom.id]?.[voter.blocId] ?? 0;
          if (rawFormatAxis !== 0) {
            const formatAxisTerm = Math.max(
              -FORMAT_AXIS_CAP,
              Math.min(FORMAT_AXIS_CAP, rawFormatAxis)
            );
            rawDiscourseDelta += formatAxisTerm;
          }

          // 3. Zero-Mean Covariance Shock ("2026-27 Queer Cinema Wave", E[delta] = 0.0 across seeds)
          const qwWeight = DISCOURSE_LAYER.queerWaveNominees[nom.id];
          if (qwWeight) {
            const blocLoad = DISCOURSE_LAYER.queerWaveBlocLoad[voter.blocId] ?? 0.25;
            const voterWave = (voter.queerWaveLatent ?? 0) * 0.42 + globalQueerWaveShock;
            rawDiscourseDelta += qwWeight * blocLoad * voterWave;
          }

          // 4. Institutional Anti-Stunt Cynicism (post-lawsuit HFPA-vs-Penske friction in BLOC_03 & BLOC_02)
          const stuntPenalty = DISCOURSE_LAYER.antiStuntPenalties[voter.blocId]?.[nom.id];
          if (stuntPenalty) {
            rawDiscourseDelta += stuntPenalty * (0.75 + 0.25 * roundProgress);
          }

          // Sub-linear saturation curve prevents stacked narratives from collapsing plurality tails
          discourseTerm = 0.8 * Math.tanh(rawDiscourseDelta / 0.8);
        }

        // Mid-run late-Dec News Shock (injected before Round 3)
        const newsShockTerm = getNewsShockModifier(newsShock, voter.blocId, nom.id, roundIndex);

        const totalUtility =
          merit.base +
          precursorTerm +
          fycModifier +
          starTerm +
          affinityTerm +
          llmDelta +
          shockTerm +
          jitterTerm +
          screenerPenalty +
          parkingTerm +
          branchSnubPenalty +
          discourseTerm +
          newsShockTerm;

        scores.push({ id: nom.id, film: nom.film, score: totalUtility });
      }

      scores.sort((a, b) => b.score - a.score);
      let chosen = scores[0];

      // Constraint 1: Strategic Consolidation in Best Picture - Drama (4-way non-English split)
      if (
        catId === 'picture-drama' &&
        (chosen.id === 'possible-love' || chosen.id === 'all-of-a-sudden' || chosen.id === 'fjord')
      ) {
        const lbnEntry = scores.find((s) => s.id === 'la-bola-negra');
        const margin = chosen.score - (lbnEntry ? lbnEntry.score : -99);
        // Under v1.1 melodrama fatigue or pile-on, formalist European blocs consolidate slightly less into LBN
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
          chosen = lbnEntry;
        }
      }

      // Constraint 1b: Francophone vote-splitting / consolidation in Female Actor - Drama (Efira vs Seydoux)
      if (catId === 'actress-drama' && chosen.id === 'lea-seydoux') {
        const efiraEntry = scores.find((s) => s.id === 'virginie-efira');
        if (efiraEntry && rng() < strategicConsolidationRate * 0.7 * roundProgress) {
          chosen = efiraEntry;
        }
      }

      ballot[catId] = chosen.id;
      const gap = Math.max(0.05, chosen.score - (scores[1]?.score ?? chosen.score - 1));
      conviction[catId] = Math.min(0.99, Math.max(0.35, 1 / (1 + Math.exp(-gap * 1.1))));

      tallyCounts[catId][chosen.id] += 1;
      filmAwardsCount[chosen.film] = (filmAwardsCount[chosen.film] || 0) + 1;
      if (DISCOURSE_LAYER.queerWaveNominees[chosen.id]) {
        queerStatementMarks += 1;
      }
    }

    voterBallots.push({ voterId: voter.id, ballot, conviction });
  }

  const categoryShares = {};
  const winners = {};
  for (const cat of dataset.categories) {
    categoryShares[cat.id] = {};
    let bestId = cat.nominees[0].id;
    let bestCount = -1;
    for (const nom of cat.nominees) {
      const count = tallyCounts[cat.id][nom.id];
      const pct = Number(((count / voters.length) * 100).toFixed(1));
      categoryShares[cat.id][nom.id] = pct;
      if (count > bestCount) {
        bestCount = count;
        bestId = nom.id;
      }
    }
    winners[cat.id] = bestId;
  }

  return { categoryShares, winners, voterBallots };
}

/**
 * Runs a fast local structural Monte Carlo rollout (e.g., 250 seeds) given a scenario's
 * LLM-derived bloc deltas to compute smooth win probabilities (0-100%) per nominee.
 */
export function computeScenarioWinProbs({
  dataset,
  scenarioParams,
  llmBlocDeltas = {},
  baseSeed = 8400,
  trials = 250,
  enableDiscourseLayer = true,
  newsShock = 'NONE',
}) {
  const winCounts = {};
  for (const cat of dataset.categories) {
    winCounts[cat.id] = {};
    for (const nom of cat.nominees) {
      winCounts[cat.id][nom.id] = 0;
    }
  }

  for (let t = 0; t < trials; t++) {
    const seed = baseSeed + t * 37;
    const voters = generateSyntheticVoters(dataset, seed);
    const { winners } = evaluateElectorateBallots({
      dataset,
      voters,
      scenarioParams,
      llmBlocDeltas,
      seed,
      roundIndex: 3,
      enableDiscourseLayer,
      newsShock,
    });
    for (const cat of dataset.categories) {
      winCounts[cat.id][winners[cat.id]] += 1;
    }
  }

  const winProbs = {};
  for (const cat of dataset.categories) {
    winProbs[cat.id] = {};
    for (const nom of cat.nominees) {
      winProbs[cat.id][nom.id] = Number(((winCounts[cat.id][nom.id] / trials) * 100).toFixed(1));
    }
  }
  return winProbs;
}

/**
 * Builds a strictly de-biased, information-asymmetry-safe prompt for one batched LLM round.
 *
 * CRITICAL GUARDRAIL:
 * - Only public buzz (`publicBuzz`) from the previous round is ever included.
 * - `privateSecretBallot` is NEVER passed in.
 * - Zero Kalshi or Polymarket odds or outcome hints are included.
 */
export function buildNeutralRoundPrompt({
  dataset,
  scenario,
  roundDef,
  priorPublicBuzzOnly = [],
  enableDiscourseLayer = true,
  newsShock = 'NONE',
}) {
  // Defensive runtime check: ensure callers only passed { blocId, publicBuzz }
  for (const entry of priorPublicBuzzOnly) {
    if ('privateSecretBallot' in entry || 'hiddenState' in entry || 'secretBallot' in entry) {
      throw new Error('INFORMATION_ASYMMETRY_VIOLATION: Private ballot fields cannot enter public prompt.');
    }
  }

  const blocSummaries = dataset.blocs
    .map(
      (b) =>
        `- ${b.id} (${b.name}, ${b.share}% of electorate): ${b.neutralDescriptor} Regions: ${b.regions.join(', ')}.`
    )
    .join('\n');

  const categorySummaries = dataset.categories
    .map((cat) => {
      const noms = cat.nominees
        .map(
          (n) =>
            `  * ${n.id}: ${n.name} (${n.film}, ${n.distributor}, ${n.totalNoms} Globe nods) — Pre-Jan 2 honors: ${n.precursors}. Notes: ${n.metrics}`
        )
        .join('\n');
      return `[${cat.id}] ${cat.name}\n${noms}`;
    })
    .join('\n\n');

  const priorPublicSection =
    priorPublicBuzzOnly.length === 0
      ? 'No prior public deliberation round yet; journalists have just received KPMG final ballots.'
      : priorPublicBuzzOnly
          .map((p) => `- ${p.blocId} (public screening chatter): "${p.publicBuzz}"`)
          .join('\n');

  const discourseSection = enableDiscourseLayer
    ? `
LATE-DECEMBER 2026 CULTURAL & INSTITUTIONAL DISCOURSE CURRENTS (neutral journalistic debates):
- Theatrical vs. Streaming Debate: European, UK, and legacy critics actively debate whether IMAX theatrical tentpoles (The Odyssey, Project Hail Mary) deserve a "theatrical savior" vote over December Netflix streaming drops (La bola negra, Possible Love).
- Political & Tone Polarization: Some Latin American and European journalists praise Wild Horse Nine's dark satire while others question whether its 1973 Chile espionage premise feels glib ("CIA tourism"). Meanwhile, La bola negra inspires fierce queer/Iberian solidarity alongside formalist European fatigue over its 159-minute maximalist melodrama, and mid-December online casting backlash against The Odyssey has triggered defensive solidarity among mainstream press.
- Queer Cinema Wave: Voters notice a cross-category queer cinema statement thread linking La bola negra, Andrew Scott (Elsinore), Club Kid, and Hannah Einbinder.
- Institutional Skepticism: Following the 2026 HFPA-vs-Penske litigation, Legacy HFPA Old Guard (BLOC_03) and Continental European (BLOC_02) journalists harbor sharp internal cynicism toward Tom Cruise's 2021 trophy-return protest and Penske corporate ratings stunts — rejecting perceived reconciliation choreography for Cruise (Digger) or Sylvester Stallone's Cecil B. DeMille telecast tie-in boosting I Play Rocky.`
    : '';

  const shockObj = NEWS_SHOCKS[newsShock];
  const shockSection =
    shockObj && shockObj.promptNote && roundDef.roundNumber >= 3
      ? `\nMID-RUN LATE-DECEMBER DEVELOPMENT:\n${shockObj.promptNote}\n`
      : '';

  return `You are simulating Round ${roundDef.roundNumber}/4 ("${roundDef.phaseName}" — ${roundDef.dateLabel}) of voting for the 84th Annual Golden Globe Awards (ceremony Jan 10, 2027).

HARD TEMPORAL CUTOFF:
- KPMG seals all final ballots on Saturday, January 2, 2027 at 5:00 PM PST — 24 hours BEFORE Critics' Choice winners (Jan 3), Astra (Jan 6), or EFA winners (Jan 16). Do NOT reference any post-January 2 winners.

SCENARIO CONTEXT (neutral framing):
${scenario.neutralPromptContext}
${discourseSection}${shockSection}
ELECTORATE BLOCS (9 international journalist groups):
${blocSummaries}

PRIOR ROUND PUBLIC SCREENING-ROOM CHATTER (strictly public peer observations only; secret ballots are never shared):
${priorPublicSection}

ELIGIBLE NOMINEES ACROSS THE 7 CORE FILM BALLOTS:
${categorySummaries}

TASK:
Return a single valid JSON object simulating how each of the 9 blocs responds in Round ${roundDef.roundNumber}.
Rules:
1. Maintain STRICT information asymmetry:
   - "publicBuzz": 1 sharp, realistic public screening-room or trade-press remark (max 160 chars) that this bloc shares openly with peers.
   - "privateSecretBallot": 1 candid, unvarnished private ballot confession (max 190 chars) explaining what this bloc secretly marks behind the KPMG firewall — including genuine political pushback, theatrical-vs-streaming convictions, melodrama/runtime fatigue, anti-stunt cynicism, screener skips, or spread-the-wealth trades they would never admit publicly.
2. "categoryDeltas": For each of the 7 category IDs, assign numeric sentiment shift scores between -1.2 and +1.2 for the 2 to 4 nominees whose standing shifted most for that bloc in this round (omit unchanged nominees or use 0). Do NOT anchor on betting markets; reason purely from each bloc's journalistic perspective, pre-Jan 2 precursors, screener completion, cultural discourse, and cross-category ballot tradeoffs.
3. "headline": 1 concise newsroom-style headline summarizing the round's shift (max 110 chars).

Output ONLY raw JSON matching this exact structure:
{
  "headline": "string",
  "blocs": [
    {
      "blocId": "BLOC_01",
      "publicBuzz": "string",
      "privateSecretBallot": "string",
      "categoryDeltas": {
        "picture-drama": { "nominee-id": 0.4 },
        "picture-comedy": { "nominee-id": 0.3 },
        "director": { "nominee-id": 0.2 },
        "actor-drama": { "nominee-id": 0.2 },
        "actress-drama": { "nominee-id": 0.2 },
        "actor-comedy": { "nominee-id": 0.2 },
        "actress-comedy": { "nominee-id": 0.2 }
      }
    }
  ]
}`;
}

/** Simple deterministic string hash for prompt audit trail */
export function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv1a_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * 2027 Awards Season Event Registry (`events/registry.mjs`)
 *
 * Central modular registry for all 2027 awards shows.
 * ZERO-LEAK FIREWALL: Never imports `benchmarks/` or market ground-truth files.
 */
import ggManifest from './golden-globes-2027/manifest.json' with { type: 'json' };
import ggElectorate from './golden-globes-2027/electorate.json' with { type: 'json' };
import ggCategories from './golden-globes-2027/categories.json' with { type: 'json' };
import ggShocks from './golden-globes-2027/shocks.json' with { type: 'json' };
import GOLDEN_GLOBES_MECHANICS from './golden-globes-2027/mechanics.mjs';

import oscarNomsManifest from './oscar-noms-2027/manifest.json' with { type: 'json' };
import oscarNomsElectorate from './oscar-noms-2027/electorate.json' with { type: 'json' };
import oscarNomsCategories from './oscar-noms-2027/categories.json' with { type: 'json' };
import oscarNomsShocks from './oscar-noms-2027/shocks.json' with { type: 'json' };
import OSCAR_NOMS_MECHANICS from './oscar-noms-2027/mechanics.mjs';

import grammysManifest from './grammys-2027/manifest.json' with { type: 'json' };
import grammysElectorate from './grammys-2027/electorate.json' with { type: 'json' };
import grammysCategories from './grammys-2027/categories.json' with { type: 'json' };
import grammysShocks from './grammys-2027/shocks.json' with { type: 'json' };
import GRAMMYS_MECHANICS from './grammys-2027/mechanics.mjs';

export const EVENT_STATUS = Object.freeze({
  LOCKED: 'LOCKED',
  SCAFFOLD: 'SCAFFOLD',
  UPCOMING: 'UPCOMING',
  SETTLED: 'SETTLED',
});

export const EVENT_PLUGINS = {
  'golden-globes-2027': {
    id: 'golden-globes-2027',
    manifest: ggManifest,
    electorate: ggElectorate,
    categories: ggCategories,
    mechanics: GOLDEN_GLOBES_MECHANICS,
    shocks: ggShocks,
  },
  'oscar-noms-2027': {
    id: 'oscar-noms-2027',
    manifest: oscarNomsManifest,
    electorate: oscarNomsElectorate,
    categories: oscarNomsCategories,
    mechanics: OSCAR_NOMS_MECHANICS,
    shocks: oscarNomsShocks,
  },
  'grammys-2027': {
    id: 'grammys-2027',
    manifest: grammysManifest,
    electorate: grammysElectorate,
    categories: grammysCategories,
    mechanics: GRAMMYS_MECHANICS,
    shocks: grammysShocks,
  },
};

/**
 * Full 2027 Q1 Awards Season timeline (6 events: 1 LOCKED, 2 SCAFFOLD, 3 UPCOMING stubs).
 */
export const SEASON_2027_TIMELINE = [
  ggManifest,
  oscarNomsManifest,
  grammysManifest,
  {
    id: 'bafta-2027',
    title: '80th British Academy Film Awards (BAFTA)',
    shortLabel: 'BAFTA',
    votingSystem: 'plurality',
    electorateSize: 200,
    electorateReported: '~8,100 BAFTA film voting members (UK & international)',
    ballotLockUtc: '2027-02-16T18:00:00Z',
    settlementUtc: '2027-02-21T21:00:00Z',
    ceremonyDate: '2027-02-21T19:00:00Z',
    ballotCutoff: '2027-02-16T18:00:00Z',
    host: 'TBD',
    venue: 'Royal Festival Hall, London',
    status: 'UPCOMING',
    activeVersion: null,
    marketCount: 12,
  },
  {
    id: 'actor-awards-2027',
    title: '33rd Annual Actor Awards (SAG-AFTRA)',
    shortLabel: 'Actor Awards',
    votingSystem: 'plurality',
    electorateSize: 200,
    electorateReported: '~120,000+ eligible SAG-AFTRA voting members',
    ballotLockUtc: '2027-02-26T20:00:00Z',
    settlementUtc: '2027-03-01T03:00:00Z',
    ceremonyDate: '2027-02-28T20:00:00-05:00',
    ballotCutoff: '2027-02-26T12:00:00-08:00',
    host: 'TBD',
    venue: 'Shrine Auditorium, Los Angeles',
    status: 'UPCOMING',
    activeVersion: null,
    marketCount: 10,
  },
  {
    id: 'oscars-2027',
    title: '99th Academy Awards (Oscars)',
    shortLabel: 'Oscars',
    votingSystem: 'preferential_irv',
    electorateSize: 200,
    electorateReported: '~10,000 AMPAS voting members (IRV preferential ballot for Best Picture; plurality for other 22 categories)',
    ballotLockUtc: '2027-03-10T01:00:00Z',
    settlementUtc: '2027-03-15T03:30:00Z',
    ceremonyDate: '2027-03-14T19:00:00-04:00',
    ballotCutoff: '2027-03-09T17:00:00-08:00',
    host: 'TBD',
    venue: 'Dolby Theatre, Hollywood',
    status: 'UPCOMING',
    activeVersion: null,
    marketCount: 23,
  },
];

export const DEFAULT_EVENT_ID = 'golden-globes-2027';

export function getEventPlugin(eventId = DEFAULT_EVENT_ID) {
  const plugin = EVENT_PLUGINS[eventId];
  if (!plugin) {
    const known = Object.keys(EVENT_PLUGINS).join(', ');
    throw new Error(`Unknown event plugin "${eventId}". Available plugins: ${known}`);
  }
  return plugin;
}

export function listConfiguredPlugins() {
  return Object.values(EVENT_PLUGINS);
}

export function listAllEvents() {
  return SEASON_2027_TIMELINE;
}

/**
 * Assembles the normalized dataset shape expected by `shared/sim-core.mjs`
 * from an event plugin's manifest, electorate, and categories modules.
 */
export function buildEventDataset(eventId = DEFAULT_EVENT_ID) {
  const plugin = getEventPlugin(eventId);
  return {
    event: {
      id: plugin.manifest.id,
      name: plugin.manifest.title,
      shortLabel: plugin.manifest.shortLabel,
      votingSystem: plugin.manifest.votingSystem,
      ceremonyDate: plugin.manifest.ceremonyDate,
      ballotCutoff: plugin.manifest.ballotCutoff,
      ballotLockUtc: plugin.manifest.ballotLockUtc,
      settlementUtc: plugin.manifest.settlementUtc,
      dataVintage: plugin.manifest.dataVintage,
      host: plugin.manifest.host,
      venue: plugin.manifest.venue,
      status: plugin.manifest.status,
      electorateReported: plugin.manifest.electorateReported,
      syntheticVoterCount: plugin.manifest.electorateSize,
    },
    blocs: plugin.electorate.blocs,
    scenarios: plugin.electorate.scenarios,
    phases: plugin.electorate.phases,
    categories: plugin.categories.categories,
  };
}

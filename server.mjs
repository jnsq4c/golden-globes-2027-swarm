import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PHASE_DEFINITIONS,
  buildNeutralRoundPrompt,
  computeScenarioWinProbs,
  evaluateElectorateBallots,
  generateSyntheticVoters,
  hashString,
} from './shared/sim-core.mjs';
import {
  createGeminiClient,
  generateStructuredJson,
  normalizeRoundOutput,
  resolveApiKey,
} from './shared/gemini-client.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const DATASET_PATH = path.join(__dirname, 'data', 'globes2027.json');
const PORT = Number(process.env.PORT || 8080);
const LIVE_MODEL = 'gemini-3.5-flash-lite';

const dataset = JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1_000_000) throw new Error('Payload too large');
  }
  return raw ? JSON.parse(raw) : {};
}

async function handleLiveSim(req, res) {
  try {
    const body = await readJsonBody(req);
    const scenario =
      dataset.scenarios.find((s) => s.id === body.scenarioId) || dataset.scenarios[0];
    const enableDiscourseLayer = body.enableDiscourseLayer !== false;
    const newsShock = typeof body.newsShock === 'string' ? body.newsShock : 'NONE';
    const seed = Number.isInteger(body.seed)
      ? body.seed
      : Math.floor(10000 + Math.random() * 89000);

    const ai = createGeminiClient();
    const voters = generateSyntheticVoters(dataset, seed);

    const rounds = [];
    let priorPublicBuzzOnly = [];
    const cumulativeDeltas = {};
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalCostUsd = 0;

    for (let rIdx = 0; rIdx < PHASE_DEFINITIONS.length; rIdx++) {
      const roundDef = PHASE_DEFINITIONS[rIdx];
      const prompt = buildNeutralRoundPrompt({
        dataset,
        scenario,
        roundDef,
        priorPublicBuzzOnly,
        enableDiscourseLayer,
        newsShock,
      });
      const promptHash = hashString(prompt);

      const llmRes = await generateStructuredJson({
        ai,
        models: [LIVE_MODEL, 'gemini-3-flash-preview'],
        prompt,
        temperature: 0.85,
      });

      totalInputTokens += llmRes.usage.inputTokens;
      totalOutputTokens += llmRes.usage.outputTokens;
      totalCostUsd += llmRes.usage.estimatedCostUsd;

      const { headline, blocSnapshots } = normalizeRoundOutput(
        llmRes.data,
        dataset,
        roundDef.defaultHeadline
      );

      for (const snap of blocSnapshots) {
        if (!cumulativeDeltas[snap.blocId]) cumulativeDeltas[snap.blocId] = {};
        for (const [catId, nomDeltas] of Object.entries(snap.categoryDeltas)) {
          if (!cumulativeDeltas[snap.blocId][catId]) cumulativeDeltas[snap.blocId][catId] = {};
          for (const [nomId, val] of Object.entries(nomDeltas)) {
            const prev = cumulativeDeltas[snap.blocId][catId][nomId] || 0;
            cumulativeDeltas[snap.blocId][catId][nomId] = Number(
              Math.max(-1.4, Math.min(1.4, prev * 0.45 + val)).toFixed(3)
            );
          }
        }
      }

      const evalRes = evaluateElectorateBallots({
        dataset,
        voters,
        scenarioParams: scenario.params,
        llmBlocDeltas: cumulativeDeltas,
        seed,
        roundIndex: rIdx,
        enableDiscourseLayer,
        newsShock,
      });

      rounds.push({
        roundNumber: roundDef.roundNumber,
        phaseName: roundDef.phaseName,
        dateLabel: roundDef.dateLabel,
        headline,
        publicContextPromptHash: promptHash,
        privateFieldsExcludedFromPrompt: true,
        blocSnapshots,
        categoryShares: evalRes.categoryShares,
      });

      priorPublicBuzzOnly = blocSnapshots.map((s) => ({
        blocId: s.blocId,
        publicBuzz: s.publicBuzz,
      }));
    }

    const scenarioWinProbs = computeScenarioWinProbs({
      dataset,
      scenarioParams: scenario.params,
      llmBlocDeltas: cumulativeDeltas,
      baseSeed: seed * 11,
      trials: 200,
      enableDiscourseLayer,
      newsShock,
    });

    const finalRound = rounds[rounds.length - 1];
    const finalWinners = {};
    for (const cat of dataset.categories) {
      let bestId = cat.nominees[0].id;
      let bestVal = -1;
      for (const nom of cat.nominees) {
        const val = finalRound.categoryShares[cat.id][nom.id] ?? 0;
        if (val > bestVal) {
          bestVal = val;
          bestId = nom.id;
        }
      }
      finalWinners[cat.id] = bestId;
    }

    sendJson(res, 200, {
      schemaVersion: '2.0.0',
      simVersion: '1.1.0',
      enableDiscourseLayer,
      newsShock,
      scenarioId: scenario.id,
      generatedAt: new Date().toISOString(),
      model: LIVE_MODEL,
      fallbackUsed: false,
      seed,
      voterCount: dataset.event.syntheticVoterCount,
      tokenUsage: {
        inputTokens: totalInputTokens,
        outputTokens: totalOutputTokens,
        estimatedCostUsd: Number(totalCostUsd.toFixed(6)),
      },
      rounds,
      finalWinners,
      scenarioWinProbs,
    });
  } catch (err) {
    console.error('[server] /api/live-sim error:', err);
    sendJson(res, 500, {
      error: err?.message || 'Live simulation failed',
    });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      liveApiConfigured: Boolean(resolveApiKey()),
      liveModel: LIVE_MODEL,
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/live-sim') {
    return handleLiveSim(req, res);
  }

  // Static serving for production Cloud Run deployments (dist/)
  if (fs.existsSync(DIST_DIR)) {
    const relPath = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
    let filePath = path.join(DIST_DIR, relPath);
    if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  sendJson(res, 404, { error: 'Not found (run vite dev or npm run build first)' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[golden-globes-2027-swarm] API/App server listening on http://0.0.0.0:${PORT} (live API ready: ${Boolean(resolveApiKey())})`);
});

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  NEWS_SHOCKS,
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
  isAuthOrInvalidKeyError,
  normalizeRoundOutput,
  resolveApiKey,
} from './shared/gemini-client.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, 'dist');
const DATASET_PATH = path.join(__dirname, 'data', 'globes2027.json');
const PORT = Number(process.env.PORT || 8080);
const LIVE_MODEL = 'gemini-3.5-flash-lite';

const MAX_JSON_BODY_BYTES = 8_192;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 6;
const VALID_SHOCK_IDS = new Set(Object.keys(NEWS_SHOCKS));
const liveRateLimiter = new Map();

const dataset = JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; '),
};

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(ip) {
  const now = Date.now();
  const timestamps = (liveRateLimiter.get(ip) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    liveRateLimiter.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  liveRateLimiter.set(ip, timestamps);
  // Prevent unbounded map growth under rotating IPs
  if (liveRateLimiter.size > 1000) {
    for (const [key, list] of liveRateLimiter.entries()) {
      if (list.every((ts) => now - ts >= RATE_LIMIT_WINDOW_MS)) {
        liveRateLimiter.delete(key);
      }
    }
  }
  return true;
}

class HttpError extends Error {
  constructor(status, message, code = null) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function readJsonBody(req) {
  let raw = '';
  let bytes = 0;
  for await (const chunk of req) {
    bytes += Buffer.byteLength(chunk);
    if (bytes > MAX_JSON_BODY_BYTES) {
      throw new HttpError(413, 'Request body too large', 'PAYLOAD_TOO_LARGE');
    }
    raw += chunk;
  }
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new HttpError(400, 'Request body must be a JSON object', 'INVALID_REQUEST');
    }
    return parsed;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'Invalid JSON payload', 'INVALID_REQUEST');
  }
}

function extractUserApiKey(req) {
  const raw = req.headers['x-gemini-api-key'];
  if (typeof raw !== 'string' || !raw.trim()) return '';
  const key = raw.trim();
  if (key.length < 16 || key.length > 256 || !/^[\x21-\x7E]+$/.test(key)) {
    throw new HttpError(
      400,
      'That does not look like a valid Gemini API key. Check the key or continue in $0.00 Replay mode.',
      'INVALID_API_KEY'
    );
  }
  return key;
}

const LIVE_WIN_PROB_TRIALS = 200;

async function handleLiveSim(req, res) {
  try {
    const userApiKey = extractUserApiKey(req);
    const serverApiKey = resolveApiKey();
    const effectiveApiKey = userApiKey || serverApiKey;

    if (!effectiveApiKey) {
      return sendJson(res, 401, {
        code: 'API_KEY_REQUIRED',
        error: 'Add a Gemini API key to run live simulations, or continue in $0.00 Replay mode.',
      });
    }

    const clientIp = getClientIp(req);
    if (!checkRateLimit(clientIp)) {
      return sendJson(
        res,
        429,
        {
          code: 'RATE_LIMITED',
          error: 'Too many live runs in the last minute. Please pause briefly or continue in $0.00 Replay mode.',
        },
        { 'Retry-After': '60' }
      );
    }

    const body = await readJsonBody(req);
    const scenario =
      dataset.scenarios.find((s) => s.id === body.scenarioId) || dataset.scenarios[0];
    const enableDiscourseLayer = body.enableDiscourseLayer !== false;
    const newsShock =
      typeof body.newsShock === 'string' && VALID_SHOCK_IDS.has(body.newsShock)
        ? body.newsShock
        : 'NONE';
    const seed =
      Number.isInteger(body.seed) && body.seed >= 1 && body.seed <= 999_999
        ? body.seed
        : Math.floor(10000 + Math.random() * 89000);

    const ai = createGeminiClient(effectiveApiKey);
    const voters = generateSyntheticVoters(dataset, seed);

    const rounds = [];
    let priorPublicBuzzOnly = [];
    const cumulativeDeltas = {};
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalCostUsd = 0;
    const modelsUsedSet = new Set();
    let anyFallbackUsed = false;
    let totalFallbackCount = 0;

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
        timeoutMs: 45_000,
      });

      modelsUsedSet.add(llmRes.model);
      if (llmRes.fallbackUsed) anyFallbackUsed = true;
      totalInputTokens += llmRes.usage.inputTokens;
      totalOutputTokens += llmRes.usage.outputTokens;
      totalCostUsd += llmRes.usage.estimatedCostUsd;

      const { headline, blocSnapshots, fallbackCount } = normalizeRoundOutput(
        llmRes.data,
        dataset,
        roundDef.defaultHeadline
      );
      totalFallbackCount += fallbackCount || 0;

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
      trials: LIVE_WIN_PROB_TRIALS,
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

    const modelsUsed = [...modelsUsedSet];

    sendJson(res, 200, {
      schemaVersion: '2.0.0',
      simVersion: '1.2.0',
      enableDiscourseLayer,
      newsShock,
      scenarioId: scenario.id,
      generatedAt: new Date().toISOString(),
      model: modelsUsed.length > 1 ? modelsUsed.join(' + ') : modelsUsed[0] || LIVE_MODEL,
      modelsUsed,
      fallbackUsed: anyFallbackUsed,
      fallbackCount: totalFallbackCount,
      seed,
      voterCount: dataset.event.syntheticVoterCount,
      winProbTrials: LIVE_WIN_PROB_TRIALS,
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
    if (err instanceof HttpError) {
      return sendJson(res, err.status, {
        code: err.code || (err.status === 400 ? 'INVALID_REQUEST' : 'REQUEST_ERROR'),
        error: err.message,
      });
    }
    if (isAuthOrInvalidKeyError(err)) {
      return sendJson(res, 401, {
        code: 'INVALID_API_KEY',
        error: 'That Gemini API key was rejected. Double-check the key or continue in $0.00 Replay mode.',
      });
    }
    const safeMsg = String(err?.message || err || 'Unknown error').replace(
      /AIza[0-9A-Za-z_-]{10,}/g,
      '[REDACTED]'
    );
    console.error('[server] /api/live-sim error:', safeMsg.slice(0, 300));
    sendJson(res, 500, {
      code: 'LIVE_SIM_ERROR',
      error: 'Live simulation hit a temporary issue. Please try again or continue in $0.00 Replay mode.',
    });
  }
}

const server = http.createServer(async (req, res) => {
  let url;
  try {
    url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  } catch {
    return sendJson(res, 400, { error: 'Malformed request URL' });
  }

  if (url.pathname === '/api/health') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, HEAD' });
    }
    return sendJson(res, 200, {
      ok: true,
      liveApiConfigured: Boolean(resolveApiKey()),
      byokSupported: true,
      liveModel: LIVE_MODEL,
    });
  }

  if (url.pathname === '/api/live-sim') {
    if (req.method !== 'POST') {
      return sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'POST' });
    }
    return handleLiveSim(req, res);
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { error: 'Method not allowed' }, { Allow: 'GET, HEAD' });
  }

  // Static serving for production Cloud Run deployments (dist/)
  if (fs.existsSync(DIST_DIR)) {
    let decodedPath;
    try {
      decodedPath = decodeURIComponent(url.pathname);
    } catch {
      return sendJson(res, 400, { error: 'Invalid URL encoding' });
    }
    if (decodedPath.includes('\0')) {
      return sendJson(res, 400, { error: 'Invalid path' });
    }

    const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
    let filePath = path.resolve(DIST_DIR, relPath);
    const isInsideDist =
      filePath === DIST_DIR || filePath.startsWith(DIST_DIR + path.sep);
    if (!isInsideDist || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }
    const ext = path.extname(filePath);
    const isHashedAsset = filePath.startsWith(path.join(DIST_DIR, 'assets') + path.sep);
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  sendJson(res, 404, { error: 'Not found (run vite dev or npm run build first)' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(
    `[golden-globes-2027-swarm] API/App server listening on http://0.0.0.0:${PORT} (live API ready: ${Boolean(resolveApiKey())})`
  );
});

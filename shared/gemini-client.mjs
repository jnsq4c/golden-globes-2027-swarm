import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { estimateCostUsd } from './sim-core.mjs';

/** Lightweight .env loader (avoids extra runtime dependency) */
export function loadLocalEnv(cwd = process.cwd()) {
  const envPath = path.join(cwd, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !process.env[key] && val) {
      process.env[key] = val;
    }
  }
}

export function resolveApiKey() {
  loadLocalEnv();
  // Prefer GEMINI_AQ_API_KEY when present in Antigravity remote sandbox, otherwise standard GEMINI_API_KEY
  return process.env.GEMINI_AQ_API_KEY || process.env.GEMINI_API_KEY || '';
}

export function createGeminiClient(overrideApiKey) {
  const apiKey =
    (typeof overrideApiKey === 'string' && overrideApiKey.trim()) || resolveApiKey();
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY. Set GEMINI_API_KEY in .env or environment.');
  }
  return new GoogleGenAI({ apiKey });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isAuthOrInvalidKeyError(err) {
  const msg = String(err?.message || err || '');
  return (
    msg.includes('API_KEY_INVALID') ||
    msg.includes('API key not valid') ||
    msg.includes('API key expired') ||
    msg.includes('INVALID_API_KEY') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('UNAUTHENTICATED') ||
    /\b(401|403)\b/.test(msg)
  );
}

function isQuotaOrRateError(err) {
  const msg = String(err?.message || err || '');
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('quota') ||
    msg.includes('rate limit')
  );
}

function isRetryableError(err) {
  if (isAuthOrInvalidKeyError(err)) return false;
  const msg = String(err?.message || err || '');
  return (
    isQuotaOrRateError(err) ||
    msg.includes('503') ||
    msg.includes('500') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('fetch failed') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

/**
 * Extracts raw JSON safely even if a model wraps output in markdown fences.
 */
function parseJsonResponse(text) {
  const trimmed = String(text || '').trim();
  const stripped = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(stripped);
}

function parseRetryDelayMs(err) {
  const msg = String(err?.message || err || '');
  const m1 = msg.match(/retry in\s+([\d.]+)s/i);
  if (m1) return Math.ceil(Number(m1[1]) * 1000) + 1500;
  const m2 = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (m2) return Math.ceil(Number(m2[1]) * 1000) + 1500;
  return null;
}

function isTimeoutError(err) {
  const name = String(err?.name || '');
  const msg = String(err?.message || err || '');
  return (
    name === 'TimeoutError' ||
    name === 'AbortError' ||
    msg.includes('TimeoutError') ||
    msg.includes('aborted due to timeout') ||
    msg.includes('REQUEST_TIMEOUT')
  );
}

/**
 * Calls Gemini with structured JSON output, exponential retry/backoff, per-request
 * AbortSignal.timeout, and clean fallback to secondary model on timeout or 429/quota.
 */
export async function generateStructuredJson({
  ai,
  models,
  prompt,
  temperature = 0.7,
  maxRetriesPerModel = 5,
  timeoutMs = 0,
}) {
  let lastError = null;
  const modelList = Array.isArray(models) ? models : [models];

  for (let mIdx = 0; mIdx < modelList.length; mIdx++) {
    const model = modelList[mIdx];
    for (let attempt = 1; attempt <= maxRetriesPerModel; attempt++) {
      try {
        const config = {
          temperature,
          responseMimeType: 'application/json',
        };
        let timeoutSignal = null;
        if (timeoutMs > 0 && typeof AbortSignal?.timeout === 'function') {
          timeoutSignal = AbortSignal.timeout(timeoutMs);
          config.abortSignal = timeoutSignal;
        }

        const reqPromise = ai.models.generateContent({
          model,
          contents: prompt,
          config,
        });

        const response = timeoutSignal
          ? await Promise.race([
              reqPromise,
              new Promise((_, reject) => {
                timeoutSignal.addEventListener(
                  'abort',
                  () => reject(new Error(`REQUEST_TIMEOUT after ${timeoutMs}ms`)),
                  { once: true }
                );
              }),
            ])
          : await reqPromise;

        const text = response.text;
        const parsed = parseJsonResponse(text);
        const inputTokens = response.usageMetadata?.promptTokenCount ?? 0;
        const outputTokens = response.usageMetadata?.candidatesTokenCount ?? 0;
        const estimatedCostUsd = estimateCostUsd(model, inputTokens, outputTokens);

        return {
          data: parsed,
          model,
          fallbackUsed: mIdx > 0,
          usage: {
            inputTokens,
            outputTokens,
            estimatedCostUsd,
          },
        };
      } catch (err) {
        lastError = err;
        if (isAuthOrInvalidKeyError(err)) {
          throw err;
        }
        // If primary model hits timeout or quota/429 and we have a fallback model, switch immediately
        if ((isTimeoutError(err) || isQuotaOrRateError(err)) && mIdx < modelList.length - 1) {
          const reason = isTimeoutError(err) ? `timed out (${timeoutMs}ms)` : 'rate/quota-limited (429)';
          console.warn(
            `[gemini-client] ${model} ${reason}, falling back immediately to ${modelList[mIdx + 1]}`
          );
          break;
        }
        if (attempt < maxRetriesPerModel && (isRetryableError(err) || isTimeoutError(err))) {
          const hintedMs = parseRetryDelayMs(err);
          const delayMs = hintedMs
            ? Math.min(70000, hintedMs + Math.random() * 1500)
            : Math.min(12000, 1000 * Math.pow(2, attempt - 1) + Math.random() * 500);
          if (hintedMs) {
            console.warn(
              `[gemini-client] ${model} rate-limited (attempt ${attempt}/${maxRetriesPerModel}), waiting ${(delayMs / 1000).toFixed(1)}s...`
            );
          }
          await sleep(delayMs);
          continue;
        }
        if (mIdx < modelList.length - 1) {
          console.warn(
            `[gemini-client] ${model} failed (${String(err?.message || err).slice(0, 120)}), trying ${modelList[mIdx + 1]}`
          );
          break;
        }
      }
    }
  }

  throw lastError || new Error('All Gemini models failed.');
}

/**
 * Sanitizes and normalizes the LLM round response into strict schema compliance.
 */
export function normalizeRoundOutput(raw, dataset, defaultHeadline) {
  const validCatIds = new Set(dataset.categories.map((c) => c.id));
  const validNomIdsByCat = Object.fromEntries(
    dataset.categories.map((c) => [c.id, new Set(c.nominees.map((n) => n.id))])
  );

  const rawByBloc = new Map();
  if (Array.isArray(raw?.blocs)) {
    for (const item of raw.blocs) {
      if (item && typeof item.blocId === 'string') {
        rawByBloc.set(item.blocId, item);
      }
    }
  }

  const blocSnapshots = dataset.blocs.map((bloc) => {
    const item = rawByBloc.get(bloc.id) || {};
    const publicBuzz =
      typeof item.publicBuzz === 'string' && item.publicBuzz.trim().length > 8
        ? item.publicBuzz.trim().slice(0, 220)
        : `${bloc.shortName} correspondents comparing notes across late-December screenings.`;
    let privateSecretBallot =
      typeof item.privateSecretBallot === 'string' && item.privateSecretBallot.trim().length > 8
        ? item.privateSecretBallot.trim().slice(0, 240)
        : `Behind KPMG's firewall, ${bloc.shortName} voters are weighing screener completion and cross-category balance.`;

    if (privateSecretBallot === publicBuzz) {
      privateSecretBallot = `Off the record: ${privateSecretBallot}`;
    }

    const categoryDeltas = {};
    for (const catId of validCatIds) {
      categoryDeltas[catId] = {};
      const src = item.categoryDeltas?.[catId];
      if (src && typeof src === 'object') {
        const validNoms = validNomIdsByCat[catId];
        for (const [nomId, val] of Object.entries(src)) {
          if (validNoms.has(nomId) && typeof val === 'number' && Number.isFinite(val)) {
            categoryDeltas[catId][nomId] = Number(Math.max(-1.2, Math.min(1.2, val)).toFixed(3));
          }
        }
      }
    }

    return {
      blocId: bloc.id,
      publicBuzz,
      privateSecretBallot,
      categoryDeltas,
    };
  });

  const headline =
    typeof raw?.headline === 'string' && raw.headline.trim().length > 6
      ? raw.headline.trim().slice(0, 130)
      : defaultHeadline;

  return { headline, blocSnapshots };
}

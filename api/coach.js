/**
 * TypeFlow — /api/coach (Vercel Serverless Function)
 *
 * Receives { passage, typed, wpm, accuracy } from the client after a typing
 * test, calls Gemini using process.env.GEMINI_API_KEY (server-side only),
 * validates the JSON reply, and returns { weakestKeys, tip }.
 *
 * WPM and accuracy are ALWAYS calculated by the client app, never by the AI.
 */

'use strict';

const { COACH_SYSTEM_INSTRUCTION, buildCoachPrompt } = require('../prompts.js');

const DEFAULT_MODEL = 'gemini-flash-lite-latest';
const MAX_TEXT_LENGTH = 2000;
const REQUEST_TIMEOUT_MS = 22000;

/**
 * Safely parse the JSON request body whether Vercel pre-parsed it or not.
 */
async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return req.body ? JSON.parse(req.body) : {};
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

/**
 * Readable label for special characters such as space.
 */
function formatKeyLabel(ch) {
  if (ch === ' ') return 'Space';
  if (ch === '\n') return 'Enter';
  if (ch === '\t') return 'Tab';
  return ch.toLowerCase();
}

/**
 * Deterministic mismatch tally computed by our code so Gemini gets grounded data.
 */
function computeMismatchSummary(passage, typed) {
  const counts = new Map();
  const len = Math.min(passage.length, typed.length);

  for (let i = 0; i < len; i += 1) {
    if (typed[i] !== passage[i]) {
      const expected = formatKeyLabel(passage[i]);
      const actual = formatKeyLabel(typed[i]);
      if (!counts.has(expected)) {
        counts.set(expected, { key: expected, count: 0, typedInstead: new Set() });
      }
      const entry = counts.get(expected);
      entry.count += 1;
      if (entry.typedInstead.size < 3) {
        entry.typedInstead.add(actual);
      }
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
    .map((item) => ({
      key: item.key,
      count: item.count,
      typedInstead: Array.from(item.typedInstead)
    }));
}

/**
 * Strip optional ```json ... ``` fences that models occasionally add.
 */
function extractJsonText(rawText) {
  const trimmed = String(rawText || '').trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

/**
 * Strictly validate Gemini's parsed response before sending it to the browser.
 */
function validateCoachReply(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  if (!Array.isArray(parsed.weakestKeys) || parsed.weakestKeys.length !== 3) {
    return null;
  }

  const weakestKeys = [];
  for (const item of parsed.weakestKeys) {
    if (!item || typeof item !== 'object') return null;
    const rawKey = typeof item.key === 'string' ? item.key.trim() : '';
    const rawReason = typeof item.reason === 'string' ? item.reason.trim() : '';
    if (!rawKey || rawKey.length > 12) return null;
    weakestKeys.push({
      key: rawKey,
      reason: rawReason.slice(0, 120) || 'Focus on steady accuracy here.'
    });
  }

  const tip = typeof parsed.tip === 'string' ? parsed.tip.trim() : '';
  if (!tip || tip.length > 260) {
    return null;
  }

  return { weakestKeys, tip };
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed. Please use POST.' });
  }

  // Keep the API key strictly server-side in Vercel environment variables.
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return res.status(503).json({
      error:
        'AI Coach is not configured yet. Please add GEMINI_API_KEY in Vercel environment variables and redeploy.'
    });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (_) {
    return res.status(400).json({ error: 'Invalid request data sent to AI Coach.' });
  }

  const passage = typeof body.passage === 'string' ? body.passage.slice(0, MAX_TEXT_LENGTH) : '';
  const typed = typeof body.typed === 'string' ? body.typed.slice(0, MAX_TEXT_LENGTH) : '';
  const wpm = Number(body.wpm);
  const accuracy = Number(body.accuracy);

  if (!passage.trim()) {
    return res.status(400).json({ error: 'Missing passage text for AI Coach analysis.' });
  }
  if (!typed.trim()) {
    return res.status(400).json({
      error: 'Type at least a few characters in the test so the AI Coach has keystrokes to review.'
    });
  }
  if (!Number.isFinite(wpm) || wpm < 0 || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100) {
    return res.status(400).json({ error: 'Invalid WPM or accuracy values.' });
  }

  const mismatchSummary = computeMismatchSummary(passage, typed);
  const prompt = buildCoachPrompt({
    passage,
    typed,
    wpm: Math.round(wpm),
    accuracy: Math.round(accuracy),
    mismatchSummary
  });

  const preferredModel = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: COACH_SYSTEM_INSTRUCTION }]
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }]
      }
    ],
    generationConfig: {
      temperature: 0.4,
      responseMimeType: 'application/json'
    }
  });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  async function callGenerateContent(modelName) {
    const cleanModel = modelName.replace(/^models\//, '');
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`;
    return fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey.trim()
      },
      body: requestBody,
      signal: controller.signal
    });
  }

  async function listAvailableFlashModels() {
    try {
      const listRes = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
        headers: { 'x-goog-api-key': apiKey.trim() },
        signal: controller.signal
      });
      if (!listRes.ok) return [];
      const listData = await listRes.json();
      const models = Array.isArray(listData?.models) ? listData.models : [];
      const candidates = models
        .filter((m) => {
          const name = String(m?.name || '').toLowerCase();
          const methods = Array.isArray(m?.supportedGenerationMethods)
            ? m.supportedGenerationMethods
            : [];
          return (
            methods.includes('generateContent') &&
            name.includes('gemini') &&
            name.includes('flash') &&
            !name.includes('image') &&
            !name.includes('tts') &&
            !name.includes('audio') &&
            !name.includes('embedding') &&
            !name.includes('thinking') &&
            !name.includes('native')
          );
        })
        .map((m) => String(m.name).replace(/^models\//, ''));
      // Try lite/fast Flash models too in case the flagship alias has a 503 spike.
      const unique = Array.from(new Set(candidates));
      unique.sort((a, b) => {
        const score = (n) =>
          n === 'gemini-flash-lite-latest' ? 0 :
          n.includes('flash-lite') ? 1 :
          n === 'gemini-flash-latest' ? 2 :
          !n.includes('preview') ? 3 : 4;
        return score(a) - score(b);
      });
      return unique;
    } catch (_) {
      return [];
    }
  }

  try {
    let geminiResponse = await callGenerateContent(preferredModel);

    // If the preferred model is unavailable (404) or temporarily overloaded (503/429),
    // try up to 3 other active Flash models available to this API key.
    if ([404, 429, 503].includes(geminiResponse.status)) {
      const available = await listAvailableFlashModels();
      const fallbacks = available
        .filter((m) => m !== preferredModel.replace(/^models\//, ''))
        .slice(0, 3);
      for (const fallbackModel of fallbacks) {
        console.warn(`[coach] Model "${preferredModel}" returned ${geminiResponse.status}; retrying with "${fallbackModel}"`);
        const retryRes = await callGenerateContent(fallbackModel);
        geminiResponse = retryRes;
        if (retryRes.ok || ![404, 429, 503].includes(retryRes.status)) {
          break;
        }
      }
    }

    if (!geminiResponse.ok) {
      const status = geminiResponse.status;
      let errDetail = '';
      try {
        const errJson = await geminiResponse.json();
        errDetail = String(errJson?.error?.message || '').slice(0, 180);
      } catch (_) {}
      console.error(`[coach] Gemini API error status=${status} detail=${errDetail}`);

      if (status === 401 || status === 403 || (status === 400 && /api.?key/i.test(errDetail))) {
        return res.status(502).json({
          error: 'AI Coach could not authenticate with Gemini. Check your GEMINI_API_KEY in Vercel.'
        });
      }
      if (status === 429) {
        return res.status(429).json({
          error: 'AI Coach is busy right now. Please wait a few seconds and try again.'
        });
      }
      return res.status(502).json({
        error: 'The AI Coach could not reach Gemini right now. Please try again in a moment.'
      });
    }

    const data = await geminiResponse.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (typeof rawText !== 'string' || !rawText.trim()) {
      return res.status(502).json({
        error: 'The AI Coach received an empty reply. Please try again.'
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(extractJsonText(rawText));
    } catch (_) {
      return res.status(502).json({
        error: 'The AI Coach sent a reply we could not read. Please try again.'
      });
    }

    const validated = validateCoachReply(parsed);
    if (!validated) {
      return res.status(502).json({
        error: 'The AI Coach sent an incomplete reply. Please try again.'
      });
    }

    return res.status(200).json(validated);
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return res.status(504).json({
        error: 'The AI Coach took too long to respond. Please try again.'
      });
    }
    return res.status(502).json({
      error: 'Something went wrong while contacting the AI Coach. Your typing test still works normally.'
    });
  } finally {
    clearTimeout(timeoutId);
  }
};

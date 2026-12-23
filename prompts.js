/**
 * TypeFlow — prompts.js
 *
 * All AI Coach prompts live in this single file so they are easy to review,
 * version, and edit without touching the API handler or UI code.
 *
 * Quick demo tip (Week 5 "before and after"):
 *   Edit COACH_STYLE below (for example, switch from the encouraging coach
 *   to the strict esports coach), commit/redeploy, and compare the AI Coach tip.
 */

'use strict';

// Try editing this single line to see the Coach answer change before and after!
const COACH_STYLE =
  'You are a friendly, encouraging typing coach. Give clear, warm, practical feedback.';

// Alternative style you can swap in for the "after" demo:
// const COACH_STYLE =
//   'You are a strict esports typing coach. Use sharp, punchy drill instructions with zero fluff.';

const COACH_SYSTEM_INSTRUCTION = [
  COACH_STYLE,
  'You analyze a completed typing test and respond ONLY with valid JSON.',
  'Never calculate, estimate, or alter the user\'s WPM or accuracy — the app computes those.',
  'Focus strictly on the 3 weakest keys based on the character mismatches provided, and give exactly ONE short practice tip.'
].join(' ');

/**
 * Builds the user prompt sent to Gemini for a finished typing test.
 *
 * @param {object} params
 * @param {string} params.passage          The original target passage
 * @param {string} params.typed            What the user actually typed
 * @param {number} params.wpm              App-calculated WPM
 * @param {number} params.accuracy         App-calculated accuracy percentage (0-100)
 * @param {Array<{key:string, count:number, typedInstead:string[]}>} params.mismatchSummary
 * @returns {string}
 */
function buildCoachPrompt({ passage, typed, wpm, accuracy, mismatchSummary }) {
  const mismatchLines =
    mismatchSummary && mismatchSummary.length > 0
      ? mismatchSummary
          .map(
            (item) =>
              `- Expected "${item.key}": missed ${item.count} time(s)` +
              (item.typedInstead.length > 0
                ? ` (typed ${item.typedInstead.map((c) => `"${c}"`).join(', ')})`
                : '')
          )
          .join('\n')
      : '- No direct character mismatches were found in the typed portion.';

  return [
    'Analyze this typing test result and help the user improve.',
    '',
    `App-calculated WPM: ${wpm}`,
    `App-calculated Accuracy: ${accuracy}%`,
    '',
    'Target passage:',
    passage,
    '',
    'What the user typed:',
    typed,
    '',
    'Character mismatch summary (computed by the app):',
    mismatchLines,
    '',
    'Return ONLY a JSON object with this exact shape:',
    '{',
    '  "weakestKeys": [',
    '    { "key": "<single key or Space>", "reason": "<short reason under 12 words>" },',
    '    { "key": "<single key or Space>", "reason": "<short reason under 12 words>" },',
    '    { "key": "<single key or Space>", "reason": "<short reason under 12 words>" }',
    '  ],',
    '  "tip": "<one short actionable practice tip, max 22 words>"',
    '}',
    '',
    'Rules:',
    '- weakestKeys MUST contain exactly 3 distinct items.',
    '- Use "Space" if the spacebar was missed; otherwise show the single character (lowercase letter, digit, or punctuation).',
    '- If fewer than 3 keys were missed, pick the most important keys from the passage the user should drill next and say why.',
    '- Do not include markdown fences or extra text outside the JSON.'
  ].join('\n');
}

module.exports = {
  COACH_STYLE,
  COACH_SYSTEM_INSTRUCTION,
  buildCoachPrompt
};

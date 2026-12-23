/**
 * TypeFlow — script.js
 * Premium Typing Speed Test
 *
 * Architecture:
 *  - ONE textarea (#typing-input) is the SINGLE source of truth.
 *  - ONE 'input' event listener drives all character processing.
 *  - State is a plain object; UI is re-rendered from state.
 *  - No duplicate listeners; all listeners registered once on DOMContentLoaded.
 */

'use strict';

/* ═══════════════════════════════════════════════════
   PASSAGE LIBRARY  (15+ original passages, 5 categories)
   ═══════════════════════════════════════════════════ */
const PASSAGES = [
  // ── General English ──────────────────────────────
  {
    id: 'gen1',
    category: 'general',
    text: 'The best way to predict the future is to create it. Every small action you take today shapes the world of tomorrow in ways you cannot yet imagine. Begin with one step and trust the journey.'
  },
  {
    id: 'gen2',
    category: 'general',
    text: 'Reading widely opens the mind to perspectives that a single lived experience can never provide. Books carry the distilled wisdom of centuries, freely available to anyone willing to sit quietly and listen to words on a page.'
  },
  {
    id: 'gen3',
    category: 'general',
    text: 'Kindness costs nothing yet means everything. A small gesture at the right moment can change the trajectory of a person\'s entire day. Treat strangers with the same warmth you would offer a close friend.'
  },
  {
    id: 'gen4',
    category: 'general',
    text: 'Consistency beats intensity every single time. The person who practices for thirty minutes every day will outperform the person who trains for ten hours once a week. Small, repeated efforts compound into remarkable results.'
  },

  // ── Technology ───────────────────────────────────
  {
    id: 'tech1',
    category: 'technology',
    text: 'Open source software has fundamentally changed the way humans build technology. When developers share their code freely, the entire ecosystem benefits. Billions of people use software every day that was written by volunteers who simply wanted to solve a problem.'
  },
  {
    id: 'tech2',
    category: 'technology',
    text: 'Machine learning models are trained on vast datasets to recognize patterns that no human analyst could detect manually. The power of these systems lies not in intelligence, but in relentless iteration over enormous quantities of data.'
  },
  {
    id: 'tech3',
    category: 'technology',
    text: 'The internet was designed to be resilient, decentralized, and fault-tolerant. Its architecture was inspired by the need to maintain communication even after catastrophic infrastructure failure. Today it connects over five billion people around the world.'
  },

  // ── Science ──────────────────────────────────────
  {
    id: 'sci1',
    category: 'science',
    text: 'Every atom in your body was forged inside a dying star billions of years ago. The carbon in your cells, the iron in your blood, and the calcium in your bones were all created by nuclear fusion and scattered across the cosmos by supernova explosions.'
  },
  {
    id: 'sci2',
    category: 'science',
    text: 'Evolution works not by planning but by selection. Organisms that happen to have traits suited to their environment survive long enough to reproduce. Over millions of generations, this simple process produces extraordinary complexity and diversity.'
  },
  {
    id: 'sci3',
    category: 'science',
    text: 'Quantum mechanics describes a universe that is fundamentally probabilistic. At the subatomic scale, particles exist in superpositions of multiple states simultaneously and only resolve into a definite outcome when observed or measured.'
  },

  // ── Philosophy ───────────────────────────────────
  {
    id: 'phi1',
    category: 'philosophy',
    text: 'Socrates believed that the unexamined life is not worth living. Philosophy begins not with grand theories but with honest questions about how we should act, what we can know, and what truly has value in a brief human life.'
  },
  {
    id: 'phi2',
    category: 'philosophy',
    text: 'Stoicism teaches that we cannot control external events, only our responses to them. By focusing exclusively on our own thoughts and actions, we free ourselves from anxiety about outcomes that lie beyond our influence.'
  },
  {
    id: 'phi3',
    category: 'philosophy',
    text: 'Albert Camus argued that life has no inherent meaning, yet that is precisely what makes it beautiful. We are free to create our own purpose and to live with passion and commitment in full awareness of our mortality.'
  },

  // ── Productivity ─────────────────────────────────
  {
    id: 'pro1',
    category: 'productivity',
    text: 'Deep work is the ability to focus without distraction on a cognitively demanding task. It is a rare and valuable skill in an age of constant notifications and fragmented attention. Those who master it produce work of exceptional quality.'
  },
  {
    id: 'pro2',
    category: 'productivity',
    text: 'The two-minute rule is simple. If a task takes fewer than two minutes to complete, do it immediately rather than adding it to a list. This prevents the accumulation of small tasks that together create a heavy mental load throughout the day.'
  },
  {
    id: 'pro3',
    category: 'productivity',
    text: 'Energy management matters more than time management. A well-rested, focused mind can accomplish in two hours what an exhausted one cannot finish in eight. Protect your sleep, your focus, and your capacity for deep concentration above all else.'
  }
];

/* ═══════════════════════════════════════════════════
   AUDIO ENGINE  (Web Audio API, no files needed)
   ═══════════════════════════════════════════════════ */
const Audio = (() => {
  let ctx = null;
  let enabled = true;

  function getCtx() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return ctx;
  }

  function beep(freq = 600, dur = 0.04, vol = 0.08, type = 'square') {
    if (!enabled) return;
    try {
      const ac = getCtx();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch (_) { /* AudioContext not available */ }
  }

  return {
    keyCorrect()   { beep(880, 0.03, 0.06, 'sine'); },
    keyIncorrect() { beep(220, 0.08, 0.1, 'sawtooth'); },
    testComplete() { beep(1046, 0.4, 0.07, 'sine'); },
    toggle(val)    { enabled = val; },
    isEnabled()    { return enabled; }
  };
})();

/* ═══════════════════════════════════════════════════
   APPLICATION STATE
   ═══════════════════════════════════════════════════ */
const State = {
  // Config
  mode:          'time',   // 'time' | 'quote'
  duration:      30,       // 15 | 30 | 60
  category:      'all',

  // Passage
  passage:       '',       // current passage string
  passageId:     '',       // id of current passage
  recentIds:     [],       // avoid immediate repeats

  // Typing progress
  typed:         '',       // everything typed so far (the textarea value)
  charResults:   [],       // 'correct' | 'incorrect' per char index

  // Timer
  timerInterval: null,
  timeLeft:      30,
  timeElapsed:   0,
  started:       false,
  finished:      false,

  // Live stats
  wpm:           0,
  accuracy:      100,
  errors:        0,

  // Personal best  { wpm, accuracy }
  pb: null,

  // Latest finished test snapshot for AI Coach
  lastResult: null,
  coachBusy: false
};

/* ═══════════════════════════════════════════════════
   DOM REFERENCES  (cached once)
   ═══════════════════════════════════════════════════ */
const DOM = {
  body:              document.body,
  modeSelector:      document.getElementById('mode-selector'),
  durationGroup:     document.getElementById('duration-group'),
  durationSelector:  document.getElementById('duration-selector'),
  categorySelector:  document.getElementById('category-selector'),

  liveWpm:           document.getElementById('live-wpm'),
  liveAccuracy:      document.getElementById('live-accuracy'),
  liveErrors:        document.getElementById('live-errors'),
  liveTimer:         document.getElementById('live-timer'),

  passageContainer:  document.getElementById('passage-container'),
  passageDisplay:    document.getElementById('passage-display'),
  typingInput:       document.getElementById('typing-input'),
  typingHint:        document.getElementById('typing-hint'),

  btnRestart:        document.getElementById('btn-restart'),
  btnNext:           document.getElementById('btn-next'),
  btnSound:          document.getElementById('btn-sound'),
  btnTheme:          document.getElementById('btn-theme'),
  btnShortcuts:      document.getElementById('btn-shortcuts'),

  statusLabel:       document.getElementById('status-label'),
  timerLabel:        document.getElementById('timer-label'),
  progressFill:      document.getElementById('progress-fill'),
  categoryTag:       document.getElementById('passage-category-tag'),
  arenaModeTag:      document.getElementById('arena-mode-tag'),
  charCounter:       document.getElementById('char-counter'),
  resAccFill:        document.getElementById('res-acc-fill'),

  pbRibbon:          document.getElementById('pb-ribbon'),
  pbWpm:             document.getElementById('pb-wpm'),
  pbAcc:             document.getElementById('pb-acc'),

  resultsOverlay:    document.getElementById('results-overlay'),
  resultsPbBadge:    document.getElementById('results-pb-badge'),
  resWpm:            document.getElementById('res-wpm'),
  resAccuracy:       document.getElementById('res-accuracy'),
  resErrors:         document.getElementById('res-errors'),
  resCorrect:        document.getElementById('res-correct'),
  resDuration:       document.getElementById('res-duration'),
  resTotalTyped:     document.getElementById('res-total-typed'),
  resPbWpm:          document.getElementById('res-pb-wpm'),
  resPerformance:    document.getElementById('res-performance'),
  resBtnAgain:       document.getElementById('res-btn-again'),
  resBtnNext:        document.getElementById('res-btn-next'),

  resBtnCoach:       document.getElementById('res-btn-coach'),
  resBtnCoachLabel:  document.getElementById('res-btn-coach-label'),
  coachPanel:        document.getElementById('coach-panel'),
  coachLoading:      document.getElementById('coach-loading'),
  coachError:        document.getElementById('coach-error'),
  coachErrorText:    document.getElementById('coach-error-text'),
  coachResult:       document.getElementById('coach-result'),
  coachKeysGrid:     document.getElementById('coach-keys-grid'),
  coachTipText:      document.getElementById('coach-tip-text'),

  shortcutsModal:    document.getElementById('shortcuts-modal'),
  shortcutsClose:    document.getElementById('shortcuts-close')
};

/* ═══════════════════════════════════════════════════
   LOCAL STORAGE
   ═══════════════════════════════════════════════════ */
const LS = {
  PB_KEY: 'typeflow_pb',

  load() {
    try {
      const raw = localStorage.getItem(this.PB_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  },

  save(pb) {
    try {
      localStorage.setItem(this.PB_KEY, JSON.stringify(pb));
    } catch (_) {}
  }
};

/* ═══════════════════════════════════════════════════
   PASSAGE HELPERS
   ═══════════════════════════════════════════════════ */
function getFilteredPassages() {
  if (State.category === 'all') return PASSAGES;
  return PASSAGES.filter(p => p.category === State.category);
}

function pickPassage(avoidId = null) {
  const pool = getFilteredPassages();
  if (pool.length === 0) return PASSAGES[0]; // fallback

  // Avoid repeating recent passages (up to last 3)
  const recent = State.recentIds.slice(-3);
  const fresh = pool.filter(p => !recent.includes(p.id));
  const candidates = fresh.length > 0 ? fresh : pool;

  // Also avoid the explicitly avoided ID
  const filtered = avoidId
    ? candidates.filter(p => p.id !== avoidId)
    : candidates;
  const final = filtered.length > 0 ? filtered : candidates;

  return final[Math.floor(Math.random() * final.length)];
}

/* ═══════════════════════════════════════════════════
   RENDER PASSAGE
   ═══════════════════════════════════════════════════ */
function renderPassage() {
  const { passage, typed, charResults } = State;
  const html = passage.split('').map((ch, i) => {
    const cls = charResults[i] ||
                (i === typed.length ? 'current' : '');
    return `<span class="char ${cls}" data-i="${i}">${escHtml(ch)}</span>`;
  }).join('');
  DOM.passageDisplay.innerHTML = html;
}

function escHtml(c) {
  if (c === '&') return '&amp;';
  if (c === '<') return '&lt;';
  if (c === '>') return '&gt;';
  if (c === '"') return '&quot;';
  return c;
}

/* ═══════════════════════════════════════════════════
   STATS CALCULATION
   ═══════════════════════════════════════════════════ */
function calcStats() {
  const correctChars = State.charResults.filter(r => r === 'correct').length;
  const totalTyped   = State.charResults.length;

  const elapsedMin = State.timeElapsed / 60;
  const wpm = elapsedMin > 0
    ? Math.round((correctChars / 5) / elapsedMin)
    : 0;

  const accuracy = totalTyped > 0
    ? Math.round((correctChars / totalTyped) * 100)
    : 100;

  const errors = State.charResults.filter(r => r === 'incorrect').length;

  State.wpm      = wpm;
  State.accuracy = accuracy;
  State.errors   = errors;

  return { wpm, accuracy, errors, correctChars, totalTyped };
}

function updateLiveStats() {
  const { wpm, accuracy, errors } = calcStats();
  DOM.liveWpm.textContent      = wpm;
  DOM.liveAccuracy.textContent = accuracy + '%';
  DOM.liveErrors.textContent   = errors;
  updateProgressUI();
}

const CATEGORY_LABELS = {
  general: 'General English',
  technology: 'Technology',
  science: 'Science',
  philosophy: 'Philosophy',
  productivity: 'Productivity'
};

function updateArenaMeta() {
  const current = PASSAGES.find(p => p.id === State.passageId);
  if (DOM.categoryTag) {
    DOM.categoryTag.textContent = current
      ? (CATEGORY_LABELS[current.category] || current.category)
      : 'General';
  }
  if (DOM.arenaModeTag) {
    DOM.arenaModeTag.textContent = State.mode === 'time'
      ? `${State.duration}s sprint`
      : 'Full quote';
  }
  if (DOM.timerLabel) {
    DOM.timerLabel.textContent = State.mode === 'time' ? 'Remaining' : 'Elapsed';
  }
}

function updateProgressUI() {
  if (DOM.progressFill) {
    let pct = 0;
    if (State.mode === 'time') {
      pct = State.duration > 0
        ? Math.min(100, Math.max(0, (State.timeElapsed / State.duration) * 100))
        : 0;
    } else {
      pct = State.passage.length > 0
        ? Math.min(100, Math.max(0, (State.typed.length / State.passage.length) * 100))
        : 0;
    }
    DOM.progressFill.style.width = pct + '%';
  }
  if (DOM.charCounter) {
    DOM.charCounter.textContent = `${State.typed.length} / ${State.passage.length}`;
  }
  if (DOM.statusLabel) {
    DOM.statusLabel.textContent = State.finished
      ? 'Complete'
      : (State.started ? 'Typing' : 'Ready');
  }
}

/* ═══════════════════════════════════════════════════
   TIMER
   ═══════════════════════════════════════════════════ */
function startTimer() {
  if (State.timerInterval) return; // already running
  State.started = true;
  DOM.body.classList.add('test-running');

  State.timerInterval = setInterval(() => {
    State.timeElapsed++;
    State.timeLeft--;
    DOM.liveTimer.textContent = State.timeLeft;

    if (State.mode === 'time') {
      updateLiveStats();
      if (State.timeLeft <= 0) {
        endTest();
      }
    } else {
      // Quote mode: update elapsed for WPM, timer shows elapsed
      DOM.liveTimer.textContent = State.timeElapsed;
      updateLiveStats();
    }
  }, 1000);
}

function stopTimer() {
  if (State.timerInterval) {
    clearInterval(State.timerInterval);
    State.timerInterval = null;
  }
}

/* ═══════════════════════════════════════════════════
   INPUT PROCESSING  — single textarea 'input' handler
   ═══════════════════════════════════════════════════ */
function handleInput(e) {
  if (State.finished) {
    // Prevent typing after test ends
    DOM.typingInput.value = State.typed;
    return;
  }

  // Prevent paste of large blocks (allow single char paste)
  // We use the raw textarea value as the new typed string
  const rawValue = DOM.typingInput.value;

  // Guard: in time mode, don't go past passage length
  // In quote mode, allow exactly passage length
  const maxLen = State.passage.length;
  const newTyped = rawValue.slice(0, maxLen);

  // Sync textarea value if we truncated
  if (rawValue !== newTyped) {
    DOM.typingInput.value = newTyped;
  }

  const prevLen = State.typed.length;
  State.typed = newTyped;

  // Rebuild charResults from scratch based on current typed string
  // This is the CORRECT approach — single source of truth
  State.charResults = newTyped.split('').map((ch, i) => {
    return ch === State.passage[i] ? 'correct' : 'incorrect';
  });

  // Start timer on first character
  if (!State.started && newTyped.length > 0) {
    startTimer();
  }

  // Update passage rendering
  renderPassage();
  updateLiveStats();

  // Sound feedback only when a new character was added (not on backspace)
  if (newTyped.length > prevLen) {
    const lastIdx = newTyped.length - 1;
    if (lastIdx >= 0) {
      const wasCorrect = State.charResults[lastIdx] === 'correct';
      wasCorrect ? Audio.keyCorrect() : Audio.keyIncorrect();
    }
  }

  // Quote mode: auto-complete when passage is fully typed
  if (State.mode === 'quote' && newTyped.length === maxLen) {
    // Only end if the last character is correct (allow backspace-fix)
    endTest();
  }
}

/* ═══════════════════════════════════════════════════
   TEST LIFECYCLE
   ═══════════════════════════════════════════════════ */
function loadPassage(p) {
  State.passage   = p.text;
  State.passageId = p.id;

  // Track recent IDs (avoid re-picks)
  State.recentIds.push(p.id);
  if (State.recentIds.length > 6) State.recentIds.shift();

  resetTypingState();
  renderPassage();
}

function resetTypingState() {
  stopTimer();

  State.typed         = '';
  State.charResults   = [];
  State.started       = false;
  State.finished      = false;
  State.timeLeft      = State.duration;
  State.timeElapsed   = 0;
  State.wpm           = 0;
  State.accuracy      = 100;
  State.errors        = 0;

  // Clear textarea — SINGLE point of reset
  DOM.typingInput.value = '';

  DOM.liveWpm.textContent      = '0';
  DOM.liveAccuracy.textContent = '100%';
  DOM.liveErrors.textContent   = '0';
  DOM.liveTimer.textContent    = State.mode === 'time' ? State.duration : '0';

  DOM.body.classList.remove('test-running', 'test-done');
  DOM.resultsOverlay.classList.add('hidden');
  resetCoachPanel();
  updateArenaMeta();
  updateProgressUI();
}

function restartTest() {
  resetTypingState();
  renderPassage();
  DOM.typingInput.focus();
}

function nextPassage() {
  const p = pickPassage(State.passageId);
  loadPassage(p);
  DOM.typingInput.focus();
}

function endTest() {
  if (State.finished) return;
  State.finished = true;
  stopTimer();

  // If time ran out without typing, timeElapsed might be 0
  // Ensure at least 1 second so WPM isn't NaN
  if (State.timeElapsed === 0) State.timeElapsed = 1;

  DOM.body.classList.add('test-done');
  DOM.body.classList.remove('test-running');
  updateProgressUI();

  Audio.testComplete();

  const { wpm, accuracy, errors, correctChars, totalTyped } = calcStats();
  const elapsedMin = Math.max(State.timeElapsed / 60, 1 / 60);
  const rawWpm = totalTyped > 0 ? Math.round((totalTyped / 5) / elapsedMin) : 0;

  // Personal best check (cloud PB when logged in, else localStorage PB)
  const cloudPb = typeof Week4App !== 'undefined' ? Week4App.getCloudPb() : null;
  State.pb = cloudPb || LS.load();
  let isNewPb = false;

  if (!State.pb || wpm > State.pb.wpm) {
    State.pb = { wpm, accuracy };
    if (!cloudPb) LS.save(State.pb);
    isNewPb = true;
  }

  // Save snapshot for Week 5 AI Coach (WPM & accuracy calculated here, not by AI)
  State.lastResult = {
    passage: State.passage,
    typed: State.typed,
    wpm,
    accuracy
  };

  updatePbRibbon();
  showResults({ wpm, accuracy, errors, correctChars, totalTyped, isNewPb });

  if (typeof Week4App !== 'undefined') {
    Week4App.onTestCompleted({
      wpm,
      rawWpm,
      accuracy,
      durationSeconds: State.mode === 'time' ? State.duration : State.timeElapsed,
      correctChars,
      incorrectChars: errors,
      mode: State.mode,
    });
  }
}

/* ═══════════════════════════════════════════════════
   RESULTS SCREEN
   ═══════════════════════════════════════════════════ */
function performanceLabel(wpm) {
  if (wpm >= 100) return 'Exceptional speed!';
  if (wpm >= 80)  return 'Outstanding!';
  if (wpm >= 60)  return 'Great performance!';
  if (wpm >= 40)  return 'Good job!';
  if (wpm >= 20)  return 'Keep practicing!';
  return 'Every keystroke counts!';
}

function showResults({ wpm, accuracy, errors, correctChars, totalTyped, isNewPb }) {
  DOM.resWpm.textContent       = wpm;
  DOM.resAccuracy.textContent  = accuracy + '%';
  DOM.resErrors.textContent    = errors;
  DOM.resCorrect.textContent   = correctChars;
  DOM.resDuration.textContent  = State.mode === 'time'
    ? State.duration + 's'
    : State.timeElapsed + 's';
  DOM.resTotalTyped.textContent = totalTyped;
  DOM.resPbWpm.textContent     = State.pb ? State.pb.wpm + ' WPM' : '—';
  DOM.resPerformance.textContent = performanceLabel(wpm);
  if (DOM.resAccFill) {
    DOM.resAccFill.style.width = Math.min(100, Math.max(0, accuracy)) + '%';
  }

  if (isNewPb) {
    DOM.resultsPbBadge.classList.remove('hidden');
  } else {
    DOM.resultsPbBadge.classList.add('hidden');
  }

  resetCoachPanel();
  DOM.resultsOverlay.classList.remove('hidden');
  DOM.resBtnAgain.focus();
}

/* ═══════════════════════════════════════════════════
   WEEK 5 — AI COACH (calls /api/coach on Vercel)
   ═══════════════════════════════════════════════════ */
function resetCoachPanel() {
  State.coachBusy = false;
  if (!DOM.coachPanel) return;
  DOM.coachPanel.classList.add('hidden');
  DOM.coachLoading?.classList.add('hidden');
  DOM.coachError?.classList.add('hidden');
  DOM.coachResult?.classList.add('hidden');
  if (DOM.coachKeysGrid) DOM.coachKeysGrid.innerHTML = '';
  if (DOM.coachTipText) DOM.coachTipText.textContent = '';
  if (DOM.coachErrorText) DOM.coachErrorText.textContent = '';
  if (DOM.resBtnCoach) DOM.resBtnCoach.disabled = false;
  if (DOM.resBtnCoachLabel) DOM.resBtnCoachLabel.textContent = 'Ask AI Coach';
}

function showCoachLoading() {
  if (!DOM.coachPanel) return;
  DOM.coachPanel.classList.remove('hidden');
  DOM.coachLoading?.classList.remove('hidden');
  DOM.coachError?.classList.add('hidden');
  DOM.coachResult?.classList.add('hidden');
  if (DOM.resBtnCoach) DOM.resBtnCoach.disabled = true;
  if (DOM.resBtnCoachLabel) DOM.resBtnCoachLabel.textContent = 'Coaching…';
}

function showCoachError(message) {
  if (!DOM.coachPanel) return;
  DOM.coachPanel.classList.remove('hidden');
  DOM.coachLoading?.classList.add('hidden');
  DOM.coachResult?.classList.add('hidden');
  DOM.coachError?.classList.remove('hidden');
  if (DOM.coachErrorText) {
    DOM.coachErrorText.textContent =
      message || 'AI Coach is unavailable right now. Please try again.';
  }
  if (DOM.resBtnCoach) DOM.resBtnCoach.disabled = false;
  if (DOM.resBtnCoachLabel) DOM.resBtnCoachLabel.textContent = 'Retry AI Coach';
}

function isValidCoachPayload(data) {
  if (!data || typeof data !== 'object') return false;
  if (!Array.isArray(data.weakestKeys) || data.weakestKeys.length !== 3) return false;
  if (typeof data.tip !== 'string' || !data.tip.trim()) return false;
  return data.weakestKeys.every(
    (item) => item && typeof item.key === 'string' && item.key.trim().length > 0
  );
}

function showCoachResult(data) {
  if (!DOM.coachPanel || !DOM.coachKeysGrid || !DOM.coachTipText) return;
  DOM.coachKeysGrid.innerHTML = '';

  data.weakestKeys.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'coach-key-card';

    const cap = document.createElement('span');
    cap.className = 'coach-keycap';
    cap.textContent = item.key.trim();

    const reason = document.createElement('span');
    reason.className = 'coach-key-reason';
    reason.textContent = (item.reason || 'Practice for steadier accuracy.').trim();

    card.appendChild(cap);
    card.appendChild(reason);
    DOM.coachKeysGrid.appendChild(card);
  });

  DOM.coachTipText.textContent = data.tip.trim();

  DOM.coachPanel.classList.remove('hidden');
  DOM.coachLoading?.classList.add('hidden');
  DOM.coachError?.classList.add('hidden');
  DOM.coachResult?.classList.remove('hidden');
  if (DOM.resBtnCoach) DOM.resBtnCoach.disabled = false;
  if (DOM.resBtnCoachLabel) DOM.resBtnCoachLabel.textContent = 'Ask AI Coach Again';
}

async function requestAiCoach() {
  if (State.coachBusy) return;
  const snapshot = State.lastResult;
  if (!snapshot || !snapshot.passage) {
    showCoachError('Finish a typing test first to get feedback from the AI Coach.');
    return;
  }
  if (!snapshot.typed || !snapshot.typed.trim()) {
    showCoachError('Type at least a few characters during the test so the AI Coach can spot weak keys.');
    return;
  }

  State.coachBusy = true;
  showCoachLoading();

  try {
    const response = await fetch('/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        passage: snapshot.passage,
        typed: snapshot.typed,
        wpm: snapshot.wpm,
        accuracy: snapshot.accuracy
      })
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch (_) {
      payload = null;
    }

    if (!response.ok) {
      const friendly =
        payload && typeof payload.error === 'string' && payload.error.trim()
          ? payload.error.trim()
          : 'Could not reach the AI Coach right now. Please try again.';
      showCoachError(friendly);
      return;
    }

    if (!isValidCoachPayload(payload)) {
      showCoachError('The AI Coach sent an unexpected reply. Please try again.');
      return;
    }

    showCoachResult(payload);
  } catch (_) {
    showCoachError('Network error while reaching the AI Coach. Check your connection and try again.');
  } finally {
    State.coachBusy = false;
  }
}

/* ═══════════════════════════════════════════════════
   PERSONAL BEST RIBBON
   ═══════════════════════════════════════════════════ */
function updatePbRibbon() {
  const cloudPb = typeof Week4App !== 'undefined' ? Week4App.getCloudPb() : null;
  State.pb = cloudPb || LS.load();
  if (State.pb) {
    DOM.pbWpm.textContent = State.pb.wpm;
    DOM.pbAcc.textContent = State.pb.accuracy + '%';
  } else {
    DOM.pbWpm.textContent = '—';
    DOM.pbAcc.textContent = '—';
  }
}

/* ═══════════════════════════════════════════════════
   THEME
   ═══════════════════════════════════════════════════ */
function applyTheme(theme) {
  DOM.body.classList.toggle('theme-dark',  theme === 'dark');
  DOM.body.classList.toggle('theme-light', theme === 'light');

  const moonEl = DOM.btnTheme.querySelector('.icon-moon');
  const sunEl  = DOM.btnTheme.querySelector('.icon-sun');
  moonEl.classList.toggle('hidden', theme === 'light');
  sunEl.classList.toggle('hidden',  theme === 'dark');

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'light' ? '#F5F4EF' : '#0A0E17');
  }

  try { localStorage.setItem('typeflow_theme', theme); } catch (_) {}
}

function toggleTheme() {
  const isLight = DOM.body.classList.contains('theme-light');
  applyTheme(isLight ? 'dark' : 'light');
}

/* ═══════════════════════════════════════════════════
   SOUND TOGGLE
   ═══════════════════════════════════════════════════ */
function setSoundEnabled(val) {
  Audio.toggle(val);
  const onEl  = DOM.btnSound.querySelector('.icon-sound-on');
  const offEl = DOM.btnSound.querySelector('.icon-sound-off');
  onEl.classList.toggle('hidden',  !val);
  offEl.classList.toggle('hidden', val);
  DOM.btnSound.setAttribute('aria-pressed', val ? 'true' : 'false');
  try { localStorage.setItem('typeflow_sound', val ? '1' : '0'); } catch (_) {}
}

function toggleSound() {
  setSoundEnabled(!Audio.isEnabled());
}

/* ═══════════════════════════════════════════════════
   MODES & DURATION
   ═══════════════════════════════════════════════════ */
function setMode(mode) {
  State.mode = mode;

  // Update segment buttons
  DOM.modeSelector.querySelectorAll('.seg-btn').forEach(btn => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active);
  });

  // Show/hide duration selector
  DOM.durationGroup.style.display = mode === 'time' ? '' : 'none';

  // Update timer label
  DOM.liveTimer.textContent = mode === 'time' ? State.duration : '0';

  restartTest();
}

function setDuration(seconds) {
  State.duration = seconds;

  DOM.durationSelector.querySelectorAll('.seg-btn').forEach(btn => {
    const active = Number(btn.dataset.duration) === seconds;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active);
  });

  restartTest();
}

function setCategory(cat) {
  State.category = cat;
  // Pick a fresh passage from new category
  const p = pickPassage();
  loadPassage(p);
  DOM.typingInput.focus();
}

/* ═══════════════════════════════════════════════════
   SHORTCUTS MODAL
   ═══════════════════════════════════════════════════ */
function openShortcuts() {
  DOM.shortcutsModal.classList.remove('hidden');
  DOM.shortcutsClose.focus();
}

function closeShortcuts() {
  DOM.shortcutsModal.classList.add('hidden');
  DOM.typingInput.focus();
}

/* ═══════════════════════════════════════════════════
   EVENT LISTENERS  (registered exactly once)
   ═══════════════════════════════════════════════════ */
function registerListeners() {

  /* ── Typing input (THE single input handler) ───── */
  DOM.typingInput.addEventListener('input', handleInput);

  /* Prevent paste of large blocks */
  DOM.typingInput.addEventListener('paste', (e) => {
    e.preventDefault();
    // Allow pasting only the first character (treat like a single keypress)
    const pasted = (e.clipboardData || window.clipboardData).getData('text');
    if (pasted && pasted.length === 1) {
      const start = DOM.typingInput.selectionStart;
      const end   = DOM.typingInput.selectionEnd;
      const current = DOM.typingInput.value;
      DOM.typingInput.value =
        current.slice(0, start) + pasted + current.slice(end);
      DOM.typingInput.selectionStart = DOM.typingInput.selectionEnd = start + 1;
      // Dispatch synthetic input event
      DOM.typingInput.dispatchEvent(new Event('input'));
    }
  });

  /* Click anywhere on passage container to focus input */
  DOM.passageContainer.addEventListener('click', () => {
    DOM.typingInput.focus();
  });

  /* ── Mode selector ─────────────────────────────── */
  DOM.modeSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mode]');
    if (btn && btn.dataset.mode !== State.mode) {
      setMode(btn.dataset.mode);
    }
  });

  /* ── Duration selector ─────────────────────────── */
  DOM.durationSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-duration]');
    if (btn) {
      const dur = Number(btn.dataset.duration);
      if (dur !== State.duration) setDuration(dur);
    }
  });

  /* ── Category selector ─────────────────────────── */
  DOM.categorySelector.addEventListener('change', () => {
    setCategory(DOM.categorySelector.value);
  });

  /* ── Action buttons ────────────────────────────── */
  DOM.btnRestart.addEventListener('click', restartTest);
  DOM.btnNext.addEventListener('click',    nextPassage);

  /* ── Sound & Theme ─────────────────────────────── */
  DOM.btnSound.addEventListener('click', toggleSound);
  DOM.btnTheme.addEventListener('click', toggleTheme);

  /* ── Shortcuts modal ───────────────────────────── */
  DOM.btnShortcuts.addEventListener('click', openShortcuts);
  DOM.shortcutsClose.addEventListener('click', closeShortcuts);
  DOM.shortcutsModal.addEventListener('click', (e) => {
    if (e.target === DOM.shortcutsModal) closeShortcuts();
  });

  /* ── Results buttons ───────────────────────────── */
  DOM.resBtnAgain.addEventListener('click', restartTest);
  DOM.resBtnNext.addEventListener('click',  () => {
    DOM.resultsOverlay.classList.add('hidden');
    nextPassage();
  });
  DOM.resBtnCoach?.addEventListener('click', requestAiCoach);

  /* ── Global keyboard shortcuts ─────────────────── */
  document.addEventListener('keydown', (e) => {
    const activeEl = document.activeElement;
    const inInput = activeEl === DOM.typingInput;
    const inFormControl =
      activeEl &&
      activeEl !== DOM.typingInput &&
      (activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.tagName === 'SELECT' ||
        activeEl.isContentEditable);

    if (inFormControl) {
      return;
    }

    const onTestView = typeof Week4App === 'undefined' || Week4App.getActiveView() === 'test';

    // ESC — close modal/results or restart test (when on Test view)
    if (e.key === 'Escape') {
      if (!DOM.shortcutsModal.classList.contains('hidden')) {
        e.preventDefault();
        closeShortcuts();
        return;
      }
      if (!DOM.resultsOverlay.classList.contains('hidden')) {
        e.preventDefault();
        DOM.resultsOverlay.classList.add('hidden');
        restartTest();
        return;
      }
      if (onTestView) {
        e.preventDefault();
        restartTest();
      }
      return;
    }

    if (onTestView) {
      // TAB — focus input / restart
      if (e.key === 'Tab' && !inInput) {
        e.preventDefault();
        if (State.finished) {
          restartTest();
        } else {
          DOM.typingInput.focus();
        }
        return;
      }

      // TAB while in textarea — restart
      if (e.key === 'Tab' && inInput) {
        e.preventDefault();
        restartTest();
        return;
      }

      // Ctrl+Enter — next passage
      if (e.key === 'Enter' && e.ctrlKey) {
        e.preventDefault();
        nextPassage();
        return;
      }
    }

    // Single-key shortcuts (only when not typing in textarea or form inputs)
    if (!inInput && !e.ctrlKey && !e.altKey && !e.metaKey) {
      if (e.key === 's' || e.key === 'S') { e.preventDefault(); toggleSound(); return; }
      if (e.key === 't' || e.key === 'T') { e.preventDefault(); toggleTheme(); return; }
      if (e.key === '?')                  { e.preventDefault(); openShortcuts(); return; }
    }
  });
}

/* ═══════════════════════════════════════════════════
   WEEK 4 — ACCOUNTS, SCORE SAVING, HISTORY & LEADERBOARD
   ═══════════════════════════════════════════════════ */
const Week4App = (() => {
  let activeView = 'test';
  let authMode = 'signup';
  let currentUser = null;
  let currentUsername = '';
  let userScores = [];
  let leaderboardEntries = [];
  let pendingScore = null;
  let unsubScores = null;
  let unsubLeaderboard = null;
  let toastTimer = null;
  let cloudReady = false;

  function el(id) {
    return document.getElementById(id);
  }

  function formatDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(d);
  }

  function showToast(text, kind = 'success') {
    const toast = el('app-toast');
    const toastText = el('app-toast-text');
    if (!toast || !toastText) return;
    toastText.textContent = text;
    toast.classList.remove('hidden', 'toast-success', 'toast-error');
    toast.classList.add(kind === 'error' ? 'toast-error' : 'toast-success');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), 5000);
  }

  function hideToast() {
    const toast = el('app-toast');
    if (toast) toast.classList.add('hidden');
  }

  function setView(viewName) {
    activeView = viewName;
    const views = {
      test: el('view-test'),
      history: el('view-history'),
      leaderboard: el('view-leaderboard'),
      auth: el('view-auth'),
    };
    Object.entries(views).forEach(([key, node]) => {
      if (node) node.classList.toggle('hidden', key !== viewName);
    });

    document.querySelectorAll('[data-view]').forEach((btn) => {
      const isMatch = btn.dataset.view === viewName;
      btn.classList.toggle('active', isMatch);
      if (isMatch) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    DOM.resultsOverlay.classList.add('hidden');

    if (viewName === 'test') {
      requestAnimationFrame(() => DOM.typingInput.focus());
    } else if (viewName === 'auth') {
      updatePendingBanner();
      const focusTarget = authMode === 'signup' ? el('auth-username') : el('auth-email');
      if (focusTarget) requestAnimationFrame(() => focusTarget.focus());
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setAuthMode(mode) {
    authMode = mode;
    const isSignup = mode === 'signup';
    const tabSignup = el('auth-tab-signup');
    const tabLogin = el('auth-tab-login');
    const usernameGroup = el('auth-username-group');
    const heading = el('auth-heading');
    const subheading = el('auth-subheading');
    const submitBtn = el('auth-submit-btn');
    const pwHint = el('auth-pw-hint');
    const pwInput = el('auth-password');

    if (tabSignup) {
      tabSignup.classList.toggle('active', isSignup);
      tabSignup.setAttribute('aria-selected', String(isSignup));
    }
    if (tabLogin) {
      tabLogin.classList.toggle('active', !isSignup);
      tabLogin.setAttribute('aria-selected', String(!isSignup));
    }
    if (usernameGroup) usernameGroup.classList.toggle('hidden', !isSignup);
    if (pwHint) pwHint.classList.toggle('hidden', !isSignup);
    if (heading) {
      heading.innerHTML = isSignup
        ? 'Create your <span class="title-accent">account</span>.'
        : 'Welcome <span class="title-accent">back</span>.';
    }
    if (subheading) {
      subheading.textContent = isSignup
        ? 'Save every typing test, track your stats, and climb the Top 10.'
        : 'Log in to view your history and save new personal bests.';
    }
    if (submitBtn) submitBtn.textContent = isSignup ? 'Create Account' : 'Log In';
    if (pwInput) {
      pwInput.setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
      pwInput.placeholder = isSignup ? 'At least 6 characters' : 'Enter your password';
    }
    setAuthError(null);
  }

  function setAuthError(message) {
    const errEl = el('auth-error');
    if (!errEl) return;
    if (message) {
      errEl.textContent = message;
      errEl.classList.remove('hidden');
    } else {
      errEl.textContent = '';
      errEl.classList.add('hidden');
    }
  }

  function updatePendingBanner() {
    const note = el('auth-pending-note');
    if (!note) return;
    if (pendingScore) {
      note.innerHTML = `Sign up or log in to save your recent <strong>${pendingScore.wpm} WPM (${pendingScore.accuracy}% accuracy)</strong> test.`;
      note.classList.remove('hidden');
    } else {
      note.classList.add('hidden');
    }
  }

  function renderHeaderAuth() {
    const loginBtn = el('btn-auth-open');
    const userControls = el('header-user-controls');
    const usernameText = el('header-username-text');
    const historyUsernameBar = el('history-username-bar');
    const historyUsernameLabel = el('history-username-label');

    if (currentUser) {
      if (loginBtn) loginBtn.classList.add('hidden');
      if (userControls) userControls.classList.remove('hidden');
      if (usernameText) usernameText.textContent = '@' + (currentUsername || 'typist');
      if (historyUsernameBar) historyUsernameBar.classList.remove('hidden');
      if (historyUsernameLabel) historyUsernameLabel.textContent = '@' + (currentUsername || 'typist');
    } else {
      if (loginBtn) loginBtn.classList.remove('hidden');
      if (userControls) userControls.classList.add('hidden');
      if (historyUsernameBar) historyUsernameBar.classList.add('hidden');
    }
  }

  function getCloudPb() {
    if (!currentUser || userScores.length === 0) return null;
    let best = userScores[0];
    for (let i = 1; i < userScores.length; i += 1) {
      if (
        userScores[i].wpm > best.wpm ||
        (userScores[i].wpm === best.wpm && userScores[i].accuracy > best.accuracy)
      ) {
        best = userScores[i];
      }
    }
    return { wpm: best.wpm, accuracy: best.accuracy };
  }

  function renderHistory() {
    const loggedOutEl = el('history-logged-out');
    const loggedInEl = el('history-logged-in');
    const listEl = el('history-list');
    const bestEl = el('hist-best-wpm');
    const avgEl = el('hist-avg-wpm');
    const countEl = el('hist-tests-count');
    const accEl = el('hist-avg-acc');
    const metaEl = el('hist-records-meta');

    if (!currentUser) {
      if (loggedOutEl) loggedOutEl.classList.remove('hidden');
      if (loggedInEl) loggedInEl.classList.add('hidden');
      return;
    }

    if (loggedOutEl) loggedOutEl.classList.add('hidden');
    if (loggedInEl) loggedInEl.classList.remove('hidden');

    const total = userScores.length;
    const bestWpm = total > 0 ? Math.max(...userScores.map((s) => Number(s.wpm) || 0)) : 0;
    const avgWpm =
      total > 0
        ? Math.round(userScores.reduce((sum, s) => sum + (Number(s.wpm) || 0), 0) / total)
        : 0;
    const avgAcc =
      total > 0
        ? Math.round(userScores.reduce((sum, s) => sum + (Number(s.accuracy) || 0), 0) / total)
        : 0;

    if (bestEl) bestEl.textContent = String(bestWpm);
    if (avgEl) avgEl.textContent = String(avgWpm);
    if (countEl) countEl.textContent = String(total);
    if (accEl) accEl.textContent = avgAcc + '%';
    if (metaEl) metaEl.textContent = `${total} ${total === 1 ? 'record' : 'records'}`;

    if (!listEl) return;

    if (total === 0) {
      listEl.innerHTML = `
        <div class="empty-panel compact">
          <h3 class="empty-title">No saved tests yet</h3>
          <p class="empty-desc">Finish your first typing sprint and your WPM, accuracy, and date will be saved here.</p>
          <button type="button" class="action-btn primary btn-compact" data-go-view="test">Start Typing</button>
        </div>
      `;
      return;
    }

    const headRow = `
      <div class="record-row record-head history-grid" aria-hidden="true">
        <span>WPM</span>
        <span>Accuracy</span>
        <span>Mode</span>
        <span>Date</span>
        <span>Action</span>
      </div>
    `;

    const rowsHtml = userScores
      .map((score) => {
        const safeId = escHtml(score.id);
        const modeLabel = score.mode === 'quotes' ? 'Quote' : score.mode === 'code' ? 'Code' : 'Time';
        const durLabel = `${score.durationSeconds || 30}s`;
        return `
          <div class="record-row history-grid">
            <div class="history-wpm-cell mono-strong">${Number(score.wpm) || 0} WPM</div>
            <div class="history-meta-group">
              <span class="mono-sub">${Number(score.accuracy) || 0}%</span>
              <span class="mode-badge">${modeLabel} · ${durLabel}</span>
              <span class="date-cell">${escHtml(formatDate(score.createdAt))}</span>
            </div>
            <div class="history-action-cell">
              <button
                type="button"
                class="btn-delete-score"
                data-delete-score="${safeId}"
                aria-label="Delete ${Number(score.wpm) || 0} WPM test"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6M14 11v6" />
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
                <span>Delete</span>
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    listEl.innerHTML = headRow + rowsHtml;
  }

  function renderLeaderboard() {
    const listEl = el('leaderboard-list');
    if (!listEl) return;

    if (leaderboardEntries.length === 0) {
      listEl.innerHTML = `
        <div class="empty-panel compact">
          <h3 class="empty-title">The leaderboard is wide open</h3>
          <p class="empty-desc">Sign in and complete a typing sprint to claim the #1 spot.</p>
          <button type="button" class="action-btn primary btn-compact" data-go-view="test">Take the First Test</button>
        </div>
      `;
      return;
    }

    const headRow = `
      <div class="record-row record-head lb-grid" aria-hidden="true">
        <span>Rank</span>
        <span>Player</span>
        <span>Best WPM</span>
        <span class="lb-col-acc">Accuracy</span>
        <span class="lb-col-tests">Tests</span>
      </div>
    `;

    const rowsHtml = leaderboardEntries
      .map((entry, idx) => {
        const rank = idx + 1;
        const rankCls = rank <= 3 ? `rank-${rank}` : '';
        const isMe = Boolean(currentUser && entry.ownerId === currentUser.uid);
        const safeName = escHtml(entry.username || 'typist');
        return `
          <div class="record-row lb-grid ${isMe ? 'lb-row-me' : ''}">
            <div><span class="rank-badge ${rankCls}">#${rank}</span></div>
            <div class="lb-player-cell">
              <span class="lb-player-name">@${safeName}</span>
              ${isMe ? '<span class="you-pill">You</span>' : ''}
            </div>
            <div class="mono-strong">${Number(entry.bestWpm) || 0} WPM</div>
            <div class="mono-sub lb-col-acc">${Number(entry.bestAccuracy) || 0}%</div>
            <div class="mono-sub lb-col-tests">${Number(entry.testsCount) || 1}</div>
          </div>
        `;
      })
      .join('');

    listEl.innerHTML = headRow + rowsHtml;
  }

  async function onTestCompleted(result) {
    const statusBadge = el('res-save-status');
    const saveCta = el('res-save-cta');

    if (!currentUser || !window.TypeFlowCloud) {
      pendingScore = result;
      if (statusBadge) statusBadge.classList.add('hidden');
      if (saveCta) saveCta.classList.remove('hidden');
      return;
    }

    pendingScore = null;
    if (saveCta) saveCta.classList.add('hidden');
    if (statusBadge) {
      statusBadge.textContent = 'Saving score…';
      statusBadge.classList.remove('hidden');
    }

    try {
      const uname = currentUsername || window.TypeFlowCloud.buildFallbackUsername(currentUser);
      await window.TypeFlowCloud.recordTypingScore(currentUser.uid, uname, result);
      if (statusBadge) statusBadge.textContent = 'Saved to My History';
    } catch (err) {
      if (statusBadge) statusBadge.textContent = 'Save failed';
      showToast('Could not save score: ' + (err.message || err), 'error');
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    if (!window.TypeFlowCloud) {
      setAuthError('Cloud services are still loading. Please try again in a moment.');
      return;
    }

    const email = (el('auth-email')?.value || '').trim();
    const password = el('auth-password')?.value || '';
    const username = (el('auth-username')?.value || '').trim();
    const submitBtn = el('auth-submit-btn');

    setAuthError(null);

    if (authMode === 'signup') {
      const uErr = window.TypeFlowCloud.validateUsername(username);
      if (uErr) {
        setAuthError(uErr);
        return;
      }
      if (password.length < 6) {
        setAuthError('Password must be at least 6 characters.');
        return;
      }
    }

    if (!email) {
      setAuthError('Please enter your email address.');
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = authMode === 'signup' ? 'Creating account…' : 'Logging in…';
    }

    try {
      if (authMode === 'signup') {
        await window.TypeFlowCloud.signUpWithEmail(email, password, username);
        showToast(`Welcome, @${username}! Your account is ready.`, 'success');
      } else {
        await window.TypeFlowCloud.logInWithEmail(email, password);
        showToast('Logged in successfully.', 'success');
      }
      el('auth-form')?.reset();
      if (!pendingScore) {
        setView('test');
      }
    } catch (err) {
      setAuthError(window.TypeFlowCloud.formatAuthError(err));
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = authMode === 'signup' ? 'Create Account' : 'Log In';
      }
    }
  }

  async function handleGoogleSignIn() {
    if (!window.TypeFlowCloud) return;
    setAuthError(null);
    const btn = el('btn-google-signin');
    if (btn) btn.disabled = true;

    try {
      const res = await window.TypeFlowCloud.logInWithGoogle();
      if (res) {
        showToast('Signed in with Google.', 'success');
        if (!pendingScore) setView('test');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('auth/popup-blocked') ||
        msg.includes('auth/popup-closed-by-user') ||
        msg.includes('auth/cancelled-popup-request') ||
        msg.includes('auth/unauthorized-domain')
      ) {
        showStandaloneBox();
      }
      setAuthError(window.TypeFlowCloud.formatAuthError(err));
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function showStandaloneBox() {
    const box = el('auth-standalone-box');
    const link = el('auth-standalone-link');
    if (box && link && window.TypeFlowCloud) {
      link.href = window.TypeFlowCloud.getStandaloneBrowserUrl();
      box.classList.remove('hidden');
    }
  }

  async function handleLogout() {
    if (!window.TypeFlowCloud) return;
    try {
      await window.TypeFlowCloud.logOutUser();
      pendingScore = null;
      showToast('You have been logged out.', 'success');
      setView('test');
    } catch (err) {
      showToast('Log out failed: ' + (err.message || err), 'error');
    }
  }

  async function handleDeleteScore(scoreId, btnEl) {
    if (!currentUser || !window.TypeFlowCloud) return;
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'Deleting…';
    }
    try {
      const uname = currentUsername || window.TypeFlowCloud.buildFallbackUsername(currentUser);
      await window.TypeFlowCloud.deleteTypingScore(scoreId, currentUser.uid, uname);
      showToast('Test deleted from your history.', 'success');
    } catch (err) {
      showToast('Could not delete test: ' + (err.message || err), 'error');
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = 'Delete';
      }
    }
  }

  function bindCloud() {
    if (cloudReady || !window.TypeFlowCloud) return;
    cloudReady = true;

    const Cloud = window.TypeFlowCloud;
    Cloud.normalizeLocalhostForAuth();

    if (window.self !== window.top) {
      showStandaloneBox();
    }

    // Public Top 10 Leaderboard (always visible, even logged out)
    unsubLeaderboard = Cloud.subscribeLeaderboard(
      (entries) => {
        leaderboardEntries = entries;
        renderLeaderboard();
      },
      (errText) => {
        const listEl = el('leaderboard-list');
        if (listEl) {
          listEl.innerHTML = `<div class="empty-panel compact"><p class="empty-desc">Could not load leaderboard.</p></div>`;
        }
        console.error(errText);
      }
    );

    Cloud.watchAuthState(async (user) => {
      if (unsubScores) {
        unsubScores();
        unsubScores = null;
      }

      currentUser = user;

      if (!user) {
        currentUsername = '';
        userScores = [];
        renderHeaderAuth();
        renderHistory();
        renderLeaderboard();
        updatePbRibbon();
        return;
      }

      currentUsername = Cloud.buildFallbackUsername(user);
      renderHeaderAuth();

      try {
        const profile = await Cloud.ensureUserProfile(user);
        currentUsername = profile.username;
        renderHeaderAuth();
      } catch (err) {
        console.error('Profile sync error:', err);
      }

      unsubScores = Cloud.subscribeUserScores(
        user.uid,
        (scores) => {
          userScores = scores;
          renderHistory();
          updatePbRibbon();
        },
        (errText) => {
          showToast('Could not load history.', 'error');
          console.error(errText);
        }
      );

      renderLeaderboard();

      if (pendingScore) {
        const toSave = pendingScore;
        pendingScore = null;
        updatePendingBanner();
        try {
          await Cloud.recordTypingScore(user.uid, currentUsername, toSave);
          showToast(`Saved your ${toSave.wpm} WPM (${toSave.accuracy}% accuracy) test to My History!`, 'success');
          setView('history');
        } catch (err) {
          showToast('Could not save your pending score: ' + (err.message || err), 'error');
        }
      }
    });
  }

  function init() {
    // Logo returns to Test view
    const logo = document.querySelector('.logo');
    if (logo) {
      logo.addEventListener('click', (e) => {
        e.preventDefault();
        setView('test');
      });
    }

    // Primary & mobile nav tabs
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });

    // Delegated "go to view" and "delete score" buttons inside dynamic lists
    document.addEventListener('click', (e) => {
      const goBtn = e.target.closest('[data-go-view]');
      if (goBtn) {
        setView(goBtn.dataset.goView);
        return;
      }
      const delBtn = e.target.closest('[data-delete-score]');
      if (delBtn) {
        handleDeleteScore(delBtn.dataset.deleteScore, delBtn);
      }
    });

    // Header auth buttons
    el('btn-auth-open')?.addEventListener('click', () => {
      setAuthMode('login');
      setView('auth');
    });
    el('header-username-btn')?.addEventListener('click', () => setView('history'));
    el('btn-logout')?.addEventListener('click', handleLogout);
    el('history-login-cta')?.addEventListener('click', () => {
      setAuthMode('signup');
      setView('auth');
    });
    el('res-btn-save-auth')?.addEventListener('click', () => {
      setAuthMode('signup');
      setView('auth');
    });

    // Toast close
    el('app-toast-close')?.addEventListener('click', hideToast);

    // Auth form & tabs
    el('auth-tab-signup')?.addEventListener('click', () => setAuthMode('signup'));
    el('auth-tab-login')?.addEventListener('click', () => setAuthMode('login'));
    el('auth-form')?.addEventListener('submit', handleAuthSubmit);
    el('btn-google-signin')?.addEventListener('click', handleGoogleSignIn);

    el('auth-pw-toggle')?.addEventListener('click', () => {
      const pw = el('auth-password');
      const toggle = el('auth-pw-toggle');
      if (!pw || !toggle) return;
      const showing = pw.type === 'text';
      pw.type = showing ? 'password' : 'text';
      toggle.textContent = showing ? 'Show' : 'Hide';
      toggle.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
    });

    // Inline username editing in My History
    el('btn-edit-username')?.addEventListener('click', () => {
      const form = el('username-edit-form');
      const input = el('username-edit-input');
      const btn = el('btn-edit-username');
      if (input) input.value = currentUsername;
      if (form) form.classList.remove('hidden');
      if (btn) btn.classList.add('hidden');
      input?.focus();
    });

    el('btn-cancel-username')?.addEventListener('click', () => {
      el('username-edit-form')?.classList.add('hidden');
      el('btn-edit-username')?.classList.remove('hidden');
    });

    el('username-edit-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentUser || !window.TypeFlowCloud) return;
      const input = el('username-edit-input');
      const nextName = (input?.value || '').trim();
      const err = window.TypeFlowCloud.validateUsername(nextName);
      if (err) {
        showToast(err, 'error');
        return;
      }
      try {
        const updated = await window.TypeFlowCloud.updateUsernameEverywhere(currentUser.uid, nextName);
        currentUsername = updated.username;
        renderHeaderAuth();
        el('username-edit-form')?.classList.add('hidden');
        el('btn-edit-username')?.classList.remove('hidden');
        showToast(`Username updated to @${currentUsername}.`, 'success');
      } catch (updateErr) {
        showToast('Could not update username: ' + (updateErr.message || updateErr), 'error');
      }
    });

    renderHeaderAuth();
    renderHistory();

    if (window.TypeFlowCloud) {
      bindCloud();
    } else {
      window.addEventListener('typeflow-cloud-ready', bindCloud, { once: true });
    }
  }

  return {
    init,
    setView,
    getActiveView: () => activeView,
    getCloudPb,
    onTestCompleted,
  };
})();

/* ═══════════════════════════════════════════════════
   INITIALISE APPLICATION
   ═══════════════════════════════════════════════════ */
function init() {
  // Load saved preferences
  const savedTheme = (() => {
    try { return localStorage.getItem('typeflow_theme'); } catch (_) { return null; }
  })();
  applyTheme(savedTheme === 'light' ? 'light' : 'dark');

  const savedSound = (() => {
    try { return localStorage.getItem('typeflow_sound'); } catch (_) { return null; }
  })();
  setSoundEnabled(savedSound !== '0');

  // Load personal best
  updatePbRibbon();

  // Register all event listeners ONCE
  registerListeners();

  // Initialize Week 4 Accounts, History & Leaderboard
  Week4App.init();

  // Load initial passage
  const p = pickPassage();
  loadPassage(p);

  // Set initial duration display
  DOM.liveTimer.textContent = State.duration;

  // Focus the input
  DOM.typingInput.focus();
}

/* ── Bootstrap ──────────────────────────────────── */
document.addEventListener('DOMContentLoaded', init);

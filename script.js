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
  pb: null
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

  // Personal best check
  State.pb = LS.load();
  let isNewPb = false;

  if (!State.pb || wpm > State.pb.wpm) {
    State.pb = { wpm, accuracy };
    LS.save(State.pb);
    isNewPb = true;
  }

  updatePbRibbon();
  showResults({ wpm, accuracy, errors, correctChars, totalTyped, isNewPb });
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

  DOM.resultsOverlay.classList.remove('hidden');
  DOM.resBtnAgain.focus();
}

/* ═══════════════════════════════════════════════════
   PERSONAL BEST RIBBON
   ═══════════════════════════════════════════════════ */
function updatePbRibbon() {
  State.pb = LS.load();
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

  /* ── Global keyboard shortcuts ─────────────────── */
  document.addEventListener('keydown', (e) => {
    // Don't intercept when typing in the textarea
    const inInput = document.activeElement === DOM.typingInput;

    // ESC — restart test (even from textarea)
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!DOM.shortcutsModal.classList.contains('hidden')) {
        closeShortcuts();
        return;
      }
      if (!DOM.resultsOverlay.classList.contains('hidden')) {
        DOM.resultsOverlay.classList.add('hidden');
        restartTest();
        return;
      }
      restartTest();
      return;
    }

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

    // Single-key shortcuts (only when not typing in textarea)
    if (!inInput && !e.ctrlKey && !e.altKey && !e.metaKey) {
      if (e.key === 's' || e.key === 'S') { e.preventDefault(); toggleSound(); return; }
      if (e.key === 't' || e.key === 'T') { e.preventDefault(); toggleTheme(); return; }
      if (e.key === '?')                  { e.preventDefault(); openShortcuts(); return; }
    }
  });
}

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

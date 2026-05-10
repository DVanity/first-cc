// ─── Config ───────────────────────────────────────────────────────────────────
const CONFIG = {
  pomodoro: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
  longBreakInterval: 4,
};

// ─── State ────────────────────────────────────────────────────────────────────
function loadStats() {
  try {
    const saved = localStorage.getItem('pomodoro_stats');
    if (saved) return JSON.parse(saved);
  } catch {}
  return { completedPomodoros: 0, currentStreak: 0, totalMinutes: 0, sessionCount: 0 };
}

function saveStats() {
  localStorage.setItem('pomodoro_stats', JSON.stringify({
    completedPomodoros: state.completedPomodoros,
    currentStreak: state.currentStreak,
    totalMinutes: state.totalMinutes,
    sessionCount: state.sessionCount,
  }));
}

const stats = loadStats();

const state = {
  mode: 'pomodoro',
  timeLeft: CONFIG.pomodoro,
  baseTime: CONFIG.pomodoro,
  isRunning: false,
  isPaused: false,
  timerId: null,
  completedPomodoros: stats.completedPomodoros,
  currentStreak: stats.currentStreak,
  totalMinutes: stats.totalMinutes,
  sessionCount: stats.sessionCount,
};

// ─── DOM refs ────────────────────────────────────────────────────────────────
const $ = (sel) => document.querySelector(sel);
const timerDisplay = $('#timerDisplay');
const timerStatus = $('#timerStatus');
const startBtn = $('#startBtn');
const pauseBtn = $('#pauseBtn');
const resetBtn = $('#resetBtn');
const progressFill = $('.progress-ring-fill');
const modeTabs = document.querySelectorAll('.mode-tab');
const completedEl = $('#completedPomodoros');
const streakEl = $('#currentStreak');
const totalMinEl = $('#totalMinutes');
const root = document.documentElement;

// ─── Audio ────────────────────────────────────────────────────────────────────
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playAlarm() {
  const frequencies = [880, 660, 880, 660, 880];
  const durations = [0.12, 0.12, 0.12, 0.12, 0.3];

  frequencies.forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.value = freq;
    osc.type = 'sine';
    gain.gain.setValueAtTime(0.4, audioCtx.currentTime + durations.slice(0, i).reduce((a, b) => a + b, 0));
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + durations.slice(0, i + 1).reduce((a, b) => a + b, 0));
    osc.start(audioCtx.currentTime + durations.slice(0, i).reduce((a, b) => a + b, 0));
    osc.stop(audioCtx.currentTime + durations.slice(0, i + 1).reduce((a, b) => a + b, 0));
  });
}

// ─── Timer helpers ────────────────────────────────────────────────────────────
function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function calcProgress() {
  if (state.baseTime === 0) return 0;
  return ((state.baseTime - state.timeLeft) / state.baseTime) * 753.98;
}

function updateDisplay() {
  timerDisplay.textContent = formatTime(state.timeLeft);
  progressFill.setAttribute('stroke-dashoffset', 753.98 - calcProgress());
  totalMinEl.textContent = state.totalMinutes;
  completedEl.textContent = state.completedPomodoros;
  streakEl.textContent = state.currentStreak;

  // Update tray
  if (window.electronAPI) {
    window.electronAPI.updateTrayTimer(formatTime(state.timeLeft));
  }
}

function updateStatusText() {
  const modeMap = {
    pomodoro: state.isRunning ? '专注中...' : state.isPaused ? '已暂停' : '就绪',
    shortBreak: state.isRunning ? '休息中...' : state.isPaused ? '已暂停' : '准备休息',
    longBreak: state.isRunning ? '休息中...' : state.isPaused ? '已暂停' : '准备休息',
  };
  timerStatus.textContent = modeMap[state.mode];
  timerDisplay.classList.toggle('running', state.isRunning);
}

function setAccentColor(color) {
  root.style.setProperty('--accent-current', color);
  const btn = document.querySelector('.btn-primary');
  if (btn) {
    btn.style.background = color;
    btn.style.boxShadow = `0 4px 16px ${color}4D`;
  }
}

// ─── Mode switching ───────────────────────────────────────────────────────────
function getModeConfig(mode) {
  return {
    pomodoro: { time: CONFIG.pomodoro, color: 'var(--accent-pomodoro)', colorVal: '#CC0000' },
    shortBreak: { time: CONFIG.shortBreak, color: 'var(--accent-break)', colorVal: '#E0A500' },
    longBreak: { time: CONFIG.longBreak, color: 'var(--accent-longbreak)', colorVal: '#C48E00' },
  }[mode];
}

function switchMode(mode) {
  if (state.isRunning) stopTimer();

  state.mode = mode;
  const cfg = getModeConfig(mode);
  state.baseTime = cfg.time;
  state.timeLeft = cfg.time;
  state.isPaused = false;
  state.isRunning = false;

  modeTabs.forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.mode === mode);
  });

  setAccentColor(cfg.colorVal);
  startBtn.disabled = false;
  pauseBtn.disabled = true;
  startBtn.textContent = '开始';
  updateDisplay();
  updateStatusText();
}

// ─── Timer logic ──────────────────────────────────────────────────────────────
function startTimer() {
  if (state.isPaused) {
    // Resume
    state.isPaused = false;
    state.isRunning = true;
    startBtn.disabled = true;
    pauseBtn.disabled = false;
    updateStatusText();
    tick();
    return;
  }

  if (state.timeLeft === state.baseTime && state.mode === 'pomodoro') {
    state.sessionCount++;
  }

  state.isRunning = true;
  state.isPaused = false;
  startBtn.disabled = true;
  pauseBtn.disabled = false;
  timerStatus.textContent = state.mode === 'pomodoro' ? '专注中...' : '休息中...';
  tick();
}

function pauseTimer() {
  if (!state.isRunning) return;
  state.isRunning = false;
  state.isPaused = true;
  if (state.timerId) clearTimeout(state.timerId);
  state.timerId = null;
  startBtn.disabled = false;
  pauseBtn.disabled = true;
  startBtn.textContent = '继续';
  updateStatusText();
}

function stopTimer() {
  if (state.timerId) {
    clearTimeout(state.timerId);
    state.timerId = null;
  }
  state.isRunning = false;
  state.isPaused = false;
}

function resetTimer() {
  stopTimer();
  const cfg = getModeConfig(state.mode);
  state.timeLeft = cfg.time;
  state.baseTime = cfg.time;
  state.isPaused = false;
  startBtn.disabled = false;
  pauseBtn.disabled = true;
  startBtn.textContent = '开始';
  updateDisplay();
  updateStatusText();
}

function tick() {
  if (!state.isRunning) return;

  state.timeLeft--;
  updateDisplay();

  if (state.timeLeft <= 0) {
    onTimerComplete();
    return;
  }

  state.timerId = setTimeout(tick, 1000);
}

function onTimerComplete() {
  state.isRunning = false;
  state.timerId = null;
  startBtn.disabled = true;
  pauseBtn.disabled = true;

  playAlarm();

  if (state.mode === 'pomodoro') {
    state.completedPomodoros++;
    state.currentStreak++;
    state.totalMinutes += Math.floor(CONFIG.pomodoro / 60);
    saveStats();

    // Notification
    if (window.electronAPI) {
      window.electronAPI.showNotification('番茄钟', `太棒了！完成第 ${state.completedPomodoros} 个番茄！`);
      window.electronAPI.flashWindow();
    }

    // Auto-switch to break
    let nextMode;
    if (state.sessionCount % CONFIG.longBreakInterval === 0) {
      nextMode = 'longBreak';
    } else {
      nextMode = 'shortBreak';
    }

    setTimeout(() => switchMode(nextMode), 1000);
  } else {
    // Break done
    if (window.electronAPI) {
      window.electronAPI.showNotification('休息结束', '休息时间到了，开始新的番茄吧！');
      window.electronAPI.flashWindow();
    }
    setTimeout(() => switchMode('pomodoro'), 1000);
  }

  updateDisplay();
}

// ─── Keyboard shortcuts ──────────────────────────────────────────────────────
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === ' ' || e.key === 'Space') {
    e.preventDefault();
    if (state.isRunning) {
      pauseTimer();
    } else {
      startTimer();
    }
  }
  if (e.key === 'r' || e.key === 'R') {
    resetTimer();
  }
  if (e.key === '1') switchMode('pomodoro');
  if (e.key === '2') switchMode('shortBreak');
  if (e.key === '3') switchMode('longBreak');
});

// ─── Event listeners ──────────────────────────────────────────────────────────
startBtn.addEventListener('click', startTimer);
pauseBtn.addEventListener('click', pauseTimer);
resetBtn.addEventListener('click', resetTimer);

modeTabs.forEach((tab) => {
  tab.addEventListener('click', () => switchMode(tab.dataset.mode));
});

// ─── Init ─────────────────────────────────────────────────────────────────────
updateDisplay();
updateStatusText();

import './style.css';
import { sound } from './audio';
import { GameEngine } from './gameEngine';
import { LEVELS } from './levels';
import { OceanRenderer } from './renderer';
import { loadProgress, saveLevelProgress } from './storage';
import type { GamePhase, ProgressMap } from './types';

let progress: ProgressMap = loadProgress();
let showNumpad: boolean = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;
let autoSubmit: boolean = true;
let feedbackTimer: number | null = null;
let autoGraceTimer: number | null = null;
let autoClearTimer: number | null = null;

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) {
  throw new Error('#app container missing');
}

app.innerHTML = `
  <header class="hud-bar">
    <div class="hud-group">
      <button id="btn-menu" class="icon-btn hidden" title="Kembali ke Menu">← Menu</button>
      <div class="hud-brand">🦈 Math Shark</div>
      <div id="hud-level" class="hud-pill hidden">Lv <strong>1</strong> <span class="hide-sm" id="hud-level-name"></span></div>
      <div id="hud-wave" class="hud-pill hidden">Wave <strong>1/4</strong></div>
      <div id="hud-progress" class="hud-pill hidden hide-sm">Hiu <strong>0/12</strong></div>
    </div>
    <div class="hud-group">
      <div id="hud-lives" class="lives-row hidden" aria-label="Nyawa"></div>
      <div id="hud-score" class="hud-pill hidden">Skor <strong>0</strong></div>
      <div id="hud-streak" class="hud-pill streak hidden">⚡ <strong>0</strong></div>
      <button id="btn-auto" class="icon-btn active" title="Mode Auto-Submit tanpa Enter">⚡ <span class="hide-sm">Auto</span></button>
      <button id="btn-numpad" class="icon-btn ${showNumpad ? 'active' : ''}" title="Tampilkan/Sembunyikan Keypad">⌨️ <span class="hide-sm">Keypad</span></button>
      <button id="btn-mute" class="icon-btn" title="Suara">${sound.isMuted() ? '🔇' : '🔊'}</button>
    </div>
  </header>

  <main class="stage-wrapper">
    <canvas id="game-canvas"></canvas>

    <div id="overlay-menu" class="overlay">
      <div class="menu-panel">
        <div class="menu-header">
          <h1 class="menu-title">🦈 Math Shark</h1>
          <p class="menu-subtitle">Lindungi penyelam dari serangan hiu dengan kemampuan berhitungmu!</p>
          <div class="how-to-strip">
            <span>⌨️ Ketik jawaban angka (otomatis kirim tanpa Enter!)</span>
            <span>⚡ 1 jawaban benar = 1 hiu kalah</span>
            <span>🌊 4 Wave per level • Tanpa freeze-time</span>
          </div>
        </div>
        <div id="level-grid" class="level-grid"></div>
      </div>
    </div>

    <div id="overlay-wave" class="overlay passthrough hidden">
      <div id="wave-banner" class="wave-banner">
        <div id="wave-eyebrow" class="wave-banner-eyebrow">WAVE 1 / 4</div>
        <div id="wave-title" class="wave-banner-title">3 Hiu Mendekat!</div>
        <div id="wave-sub" class="wave-banner-sub">Siap ketik jawaban & tekan Enter</div>
      </div>
    </div>

    <div id="overlay-result" class="overlay hidden">
      <div id="result-card" class="result-card"></div>
    </div>
  </main>

  <footer id="input-dock" class="input-dock hidden">
    <div id="feedback-line" class="feedback-line">Ketik jawaban hiu mana saja lalu tekan Enter</div>
    <form id="answer-form" class="input-row" autocomplete="off">
      <input
        id="answer-input"
        class="answer-display"
        type="text"
        inputmode="numeric"
        pattern="[0-9]*"
        maxlength="4"
        placeholder="Jawaban..."
        aria-label="Masukkan jawaban matematika"
      />
      <button type="button" id="btn-clear" class="clear-btn" title="Hapus (Esc)">⌫</button>
      <button type="submit" class="submit-btn">Kirim ↵</button>
    </form>
    <div id="numpad" class="numpad ${showNumpad ? '' : 'hidden'}">
      <button type="button" class="num-key" data-digit="1">1</button>
      <button type="button" class="num-key" data-digit="2">2</button>
      <button type="button" class="num-key" data-digit="3">3</button>
      <button type="button" class="num-key" data-digit="4">4</button>
      <button type="button" class="num-key" data-digit="5">5</button>
      <button type="button" class="num-key" data-digit="6">6</button>
      <button type="button" class="num-key" data-digit="7">7</button>
      <button type="button" class="num-key" data-digit="8">8</button>
      <button type="button" class="num-key" data-digit="9">9</button>
      <button type="button" class="num-key" data-digit="0">0</button>
      <button type="button" class="num-key action-del" data-action="del">⌫</button>
      <button type="button" class="num-key action-go" data-action="enter">↵</button>
    </div>
  </footer>
`;

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
const overlayMenu = document.querySelector<HTMLDivElement>('#overlay-menu')!;
const overlayWave = document.querySelector<HTMLDivElement>('#overlay-wave')!;
const waveBanner = document.querySelector<HTMLDivElement>('#wave-banner')!;
const waveEyebrow = document.querySelector<HTMLDivElement>('#wave-eyebrow')!;
const waveTitle = document.querySelector<HTMLDivElement>('#wave-title')!;
const waveSub = document.querySelector<HTMLDivElement>('#wave-sub')!;
const overlayResult = document.querySelector<HTMLDivElement>('#overlay-result')!;
const resultCard = document.querySelector<HTMLDivElement>('#result-card')!;
const levelGrid = document.querySelector<HTMLDivElement>('#level-grid')!;

const btnMenu = document.querySelector<HTMLButtonElement>('#btn-menu')!;
const btnAuto = document.querySelector<HTMLButtonElement>('#btn-auto')!;
const btnNumpad = document.querySelector<HTMLButtonElement>('#btn-numpad')!;
const btnMute = document.querySelector<HTMLButtonElement>('#btn-mute')!;
const hudLevel = document.querySelector<HTMLDivElement>('#hud-level')!;
const hudLevelName = document.querySelector<HTMLSpanElement>('#hud-level-name')!;
const hudWave = document.querySelector<HTMLDivElement>('#hud-wave')!;
const hudProgress = document.querySelector<HTMLDivElement>('#hud-progress')!;
const hudLives = document.querySelector<HTMLDivElement>('#hud-lives')!;
const hudScore = document.querySelector<HTMLDivElement>('#hud-score')!;
const hudStreak = document.querySelector<HTMLDivElement>('#hud-streak')!;

const inputDock = document.querySelector<HTMLElement>('#input-dock')!;
const feedbackLine = document.querySelector<HTMLDivElement>('#feedback-line')!;
const answerForm = document.querySelector<HTMLFormElement>('#answer-form')!;
const answerInput = document.querySelector<HTMLInputElement>('#answer-input')!;
const btnClear = document.querySelector<HTMLButtonElement>('#btn-clear')!;
const numpadEl = document.querySelector<HTMLDivElement>('#numpad')!;

const renderer = new OceanRenderer(canvas);

const engine = new GameEngine({
  onPhaseChange: (phase) => handlePhaseChange(phase),
  onHudUpdate: () => updateHud(),
  onFeedback: (msg, kind) => showFeedback(msg, kind),
  onSound: (effect) => {
    switch (effect) {
      case 'zap':
        sound.playZap();
        break;
      case 'wrong':
        sound.playWrong();
        break;
      case 'bite':
        sound.playBite();
        break;
      case 'wave_start':
        sound.playWaveStart();
        break;
      case 'wave_clear':
        sound.playWaveClear();
        break;
      case 'level_complete':
        sound.playLevelComplete();
        break;
      case 'game_over':
        sound.playGameOver();
        break;
    }
  },
});

function renderLevelCards(): void {
  levelGrid.innerHTML = LEVELS.map((lvl) => {
    const p = progress[lvl.id];
    const totalSharks = lvl.waves * lvl.sharksPerWave;
    return `
      <button class="level-card" data-level-id="${lvl.id}" style="--card-accent: ${lvl.accentColor}">
        <div class="level-card-top">
          <span class="level-num">Level ${lvl.id}</span>
          <span class="level-badge">${lvl.badge}</span>
        </div>
        <div class="level-name">${lvl.name}</div>
        <div class="level-desc">${lvl.subtitle}</div>
        <div class="level-meta">
          <span>${lvl.waves} wave • ${totalSharks} hiu</span>
          ${
            p?.completed
              ? `<span class="level-done-tag">✓ Skor ${p.highScore}</span>`
              : p?.highScore
                ? `<span>Terbaik: ${p.highScore}</span>`
                : `<span>Mulai →</span>`
          }
        </div>
      </button>
    `;
  }).join('');

  levelGrid.querySelectorAll<HTMLButtonElement>('.level-card').forEach((card) => {
    card.addEventListener('click', () => {
      const id = Number(card.dataset.levelId);
      sound.playKeyClick();
      startLevel(id);
    });
  });
}

function getIdleHint(): string {
  return autoSubmit
    ? 'Ketik jawaban hiu mana saja — otomatis menembak tanpa Enter ⚡'
    : 'Ketik jawaban hiu mana saja lalu tekan Enter';
}

function clearAutoTimers(): void {
  if (autoGraceTimer !== null) {
    window.clearTimeout(autoGraceTimer);
    autoGraceTimer = null;
  }
  if (autoClearTimer !== null) {
    window.clearTimeout(autoClearTimer);
    autoClearTimer = null;
  }
}

function startLevel(levelId: number): void {
  clearAutoTimers();
  answerInput.value = '';
  showFeedback(getIdleHint(), 'info');
  engine.startLevel(levelId);
  if (!showNumpad) {
    answerInput.focus();
  }
}

function updateHud(): void {
  const inGame = engine.phase !== 'menu';
  btnMenu.classList.toggle('hidden', !inGame);
  hudLevel.classList.toggle('hidden', !inGame);
  hudWave.classList.toggle('hidden', !inGame);
  hudProgress.classList.toggle('hidden', !inGame);
  hudLives.classList.toggle('hidden', !inGame);
  hudScore.classList.toggle('hidden', !inGame);
  hudStreak.classList.toggle('hidden', !inGame);

  if (!inGame) return;

  hudLevel.querySelector('strong')!.textContent = String(engine.level.id);
  hudLevelName.textContent = `· ${engine.level.badge}`;
  hudWave.querySelector('strong')!.textContent = `${engine.currentWave}/${engine.level.waves}`;
  hudProgress.querySelector('strong')!.textContent =
    `${engine.stats.sharksDefeated}/${engine.getTotalSharksInLevel()}`;
  hudScore.querySelector('strong')!.textContent = String(engine.stats.score);
  hudStreak.querySelector('strong')!.textContent = String(engine.stats.currentStreak);

  let heartsHtml = '';
  for (let i = 0; i < engine.maxLives; i++) {
    const lost = i >= engine.lives;
    heartsHtml += `<span class="heart ${lost ? 'lost' : ''}">❤️</span>`;
  }
  hudLives.innerHTML = heartsHtml;
}

function showFeedback(message: string, kind: 'correct' | 'wrong' | 'info' | 'danger'): void {
  feedbackLine.textContent = message;
  feedbackLine.className = `feedback-line ${kind === 'info' ? '' : kind}`;

  if (kind === 'wrong') {
    answerInput.classList.remove('shake');
    void answerInput.offsetWidth;
    answerInput.classList.add('shake');
  }

  if (feedbackTimer !== null) {
    window.clearTimeout(feedbackTimer);
  }
  if (kind !== 'info') {
    feedbackTimer = window.setTimeout(() => {
      if (engine.phase === 'playing') {
        feedbackLine.textContent = getIdleHint();
        feedbackLine.className = 'feedback-line';
      }
    }, 1800);
  }
}

function handlePhaseChange(phase: GamePhase): void {
  overlayMenu.classList.toggle('hidden', phase !== 'menu');
  overlayWave.classList.toggle('hidden', phase !== 'wave_briefing' && phase !== 'wave_clear');
  overlayResult.classList.toggle('hidden', phase !== 'level_complete' && phase !== 'game_over');
  inputDock.classList.toggle(
    'hidden',
    phase === 'menu' || phase === 'level_complete' || phase === 'game_over',
  );

  if (phase === 'menu') {
    renderLevelCards();
  } else if (phase === 'wave_briefing') {
    waveBanner.classList.remove('clear');
    waveEyebrow.textContent = `LEVEL ${engine.level.id} · WAVE ${engine.currentWave} / ${engine.level.waves}`;
    waveTitle.textContent = `${engine.level.sharksPerWave} Hiu Mendekat!`;
    waveSub.textContent = `${engine.level.name} — ${engine.level.subtitle}`;
  } else if (phase === 'wave_clear') {
    waveBanner.classList.add('clear');
    waveEyebrow.textContent = `WAVE ${engine.currentWave} / ${engine.level.waves}`;
    waveTitle.textContent = 'Wave Selesai!';
    waveSub.textContent =
      engine.currentWave < engine.level.waves
        ? 'Bersiap untuk wave berikutnya...'
        : 'Semua wave telah dituntaskan!';
  } else if (phase === 'playing') {
    if (!showNumpad) {
      answerInput.focus();
    }
  } else if (phase === 'level_complete' || phase === 'game_over') {
    const won = phase === 'level_complete';
    progress = saveLevelProgress(
      engine.level.id,
      engine.stats.score,
      engine.getAccuracyPercent(),
      won,
    );
    renderResultModal(won);
  }

  updateHud();
  // Re-measure canvas because showing/hiding input dock changes stage height
  requestAnimationFrame(() => renderer.resize());
}

function renderResultModal(won: boolean): void {
  const accuracy = engine.getAccuracyPercent();
  const nextLevel = LEVELS.find((l) => l.id === engine.level.id + 1);
  const missed = engine.stats.missedQuestions;

  const reviewHtml =
    missed.length > 0
      ? `
        <div class="review-box">
          <div class="review-title">📚 Soal yang sempat lolos (untuk dipelajari):</div>
          <div class="review-list">
            ${missed
              .slice(0, 8)
              .map((m) => `<span class="review-chip">${m.displayText} = <strong>${m.answer}</strong></span>`)
              .join('')}
          </div>
        </div>
      `
      : '';

  resultCard.innerHTML = `
    <div class="result-icon">${won ? '🏆' : '🌊'}</div>
    <h2 class="result-title ${won ? 'win' : 'lose'}">
      ${won ? 'Level Selesai!' : 'Game Over'}
    </h2>
    <p class="result-sub">
      ${
        won
          ? `Hebat! Kamu menyelesaikan Level ${engine.level.id}: ${engine.level.name}.`
          : `Nyawa penyelam habis di Wave ${engine.currentWave}/${engine.level.waves}. Ayo coba lagi!`
      }
    </p>
    <div class="stats-grid">
      <div class="stat-box">
        <div class="stat-label">Skor Akhir</div>
        <div class="stat-value">${engine.stats.score}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Akurasi</div>
        <div class="stat-value">${accuracy}%</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Hiu Dikalahkan</div>
        <div class="stat-value">${engine.stats.sharksDefeated}/${engine.getTotalSharksInLevel()}</div>
      </div>
      <div class="stat-box">
        <div class="stat-label">Streak Terbaik</div>
        <div class="stat-value">${engine.stats.bestStreak}</div>
      </div>
    </div>
    ${reviewHtml}
    <div class="result-actions">
      ${
        won && nextLevel
          ? `<button id="btn-next-level" class="btn btn-primary">Level ${nextLevel.id}: ${nextLevel.badge} →</button>`
          : ''
      }
      <button id="btn-retry" class="btn ${won && nextLevel ? 'btn-secondary' : 'btn-primary'}">Main Lagi</button>
      <button id="btn-back-menu" class="btn btn-secondary">Pilih Level</button>
    </div>
  `;

  resultCard.querySelector('#btn-next-level')?.addEventListener('click', () => {
    if (nextLevel) {
      sound.playKeyClick();
      startLevel(nextLevel.id);
    }
  });
  resultCard.querySelector('#btn-retry')?.addEventListener('click', () => {
    sound.playKeyClick();
    startLevel(engine.level.id);
  });
  resultCard.querySelector('#btn-back-menu')?.addEventListener('click', () => {
    sound.playKeyClick();
    engine.returnToMenu();
  });
}

function submitCurrentInput(): void {
  clearAutoTimers();
  const val = answerInput.value.trim();
  if (!val) return;
  engine.submitAnswer(val);
  answerInput.value = '';
  if (!showNumpad) {
    answerInput.focus();
  }
}

/**
 * Handles smart Auto-Submit whenever digits are entered (keyboard or on-screen numpad).
 */
function handleValueChanged(): void {
  clearAutoTimers();
  if (!autoSubmit || engine.phase !== 'playing') return;

  const val = answerInput.value.trim();
  if (!val) return;

  const evalResult = engine.evaluateAutoInput(val);

  if (evalResult === 'exact_unique') {
    // Immediate hit! No Enter needed.
    submitCurrentInput();
  } else if (evalResult === 'exact_ambiguous') {
    // Matches a shark (e.g. "2") while another shark starts with "2" (e.g. "24").
    // Give a brief 480ms window for the 2nd digit; if none comes, fire!
    autoGraceTimer = window.setTimeout(() => {
      if (answerInput.value.trim() === val && engine.phase === 'playing') {
        submitCurrentInput();
      }
    }, 480);
  } else if (evalResult === 'invalid') {
    // Not a match and not a prefix of any active shark -> friendly feedback & auto-clear
    engine.submitAnswer(val);
    autoClearTimer = window.setTimeout(() => {
      if (answerInput.value.trim() === val) {
        answerInput.value = '';
      }
    }, 260);
  }
}

// Form submission (still works if Enter is pressed manually)
answerForm.addEventListener('submit', (e) => {
  e.preventDefault();
  submitCurrentInput();
});

// Keep input strictly numeric (GR-025) and trigger auto-submit evaluation
answerInput.addEventListener('input', () => {
  const cleaned = answerInput.value.replace(/\D+/g, '').slice(0, 4);
  if (answerInput.value !== cleaned) {
    answerInput.value = cleaned;
  }
  handleValueChanged();
});

btnClear.addEventListener('click', () => {
  clearAutoTimers();
  answerInput.value = answerInput.value.slice(0, -1);
  sound.playKeyClick();
  if (!showNumpad) answerInput.focus();
});

// On-screen numpad clicks
numpadEl.addEventListener('mousedown', (e) => {
  // Prevent numpad buttons from stealing focus so Enter won't double-trigger a digit
  e.preventDefault();
});

numpadEl.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLButtonElement>('.num-key');
  if (!target) return;
  target.blur();
  const digit = target.dataset.digit;
  const action = target.dataset.action;

  if (digit !== undefined) {
    if (answerInput.value.length < 4) {
      answerInput.value += digit;
      sound.playKeyClick();
      handleValueChanged();
    }
  } else if (action === 'del') {
    clearAutoTimers();
    answerInput.value = answerInput.value.slice(0, -1);
    sound.playKeyClick();
  } else if (action === 'enter') {
    submitCurrentInput();
  }
});

// Global keyboard shortcut so player can type numbers anytime during gameplay without clicking input
window.addEventListener('keydown', (e) => {
  if (engine.phase !== 'playing') return;
  const isFocused = document.activeElement === answerInput;

  if (e.key === 'Escape') {
    e.preventDefault();
    clearAutoTimers();
    answerInput.value = '';
    return;
  }

  if (!isFocused) {
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      if (answerInput.value.length < 4) {
        answerInput.value += e.key;
        handleValueChanged();
      }
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      clearAutoTimers();
      answerInput.value = answerInput.value.slice(0, -1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      submitCurrentInput();
    }
  }
});

btnMenu.addEventListener('click', () => {
  clearAutoTimers();
  sound.playKeyClick();
  engine.returnToMenu();
});

btnAuto.addEventListener('click', () => {
  autoSubmit = !autoSubmit;
  clearAutoTimers();
  btnAuto.classList.toggle('active', autoSubmit);
  btnAuto.innerHTML = autoSubmit
    ? '⚡ <span class="hide-sm">Auto</span>'
    : '↵ <span class="hide-sm">Enter</span>';
  showFeedback(getIdleHint(), 'info');
  sound.playKeyClick();
});

btnMute.addEventListener('click', () => {
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
});

btnNumpad.addEventListener('click', () => {
  showNumpad = !showNumpad;
  numpadEl.classList.toggle('hidden', !showNumpad);
  btnNumpad.classList.toggle('active', showNumpad);
  requestAnimationFrame(() => renderer.resize());
});

window.addEventListener('resize', () => {
  renderer.resize();
});

// Initial menu render
renderLevelCards();
updateHud();

// 60 FPS game loop
let lastTime = performance.now();
function loop(now: number): void {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  engine.update(dt);
  renderer.render(engine);

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

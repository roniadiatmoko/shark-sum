import {
  ATTACK_DURATION_SEC,
  DIVER_HIT_X,
  DIVER_X,
  INITIAL_LIVES,
  WAVE_BRIEFING_SEC,
  WAVE_CLEAR_SEC,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  ZAP_DURATION_SEC,
  getLevelById,
} from './levels';
import { DEFAULT_HISTORY_LIMIT, generateWaveQuestions } from './mathEngine';
import type {
  Bubble,
  ElectricBolt,
  FloatingText,
  GamePhase,
  LevelConfig,
  Particle,
  SessionStats,
  SharkEntity,
} from './types';

export interface GameEvents {
  onPhaseChange?: (phase: GamePhase) => void;
  onHudUpdate?: () => void;
  onFeedback?: (message: string, kind: 'correct' | 'wrong' | 'info' | 'danger') => void;
  onSound?: (
    effect: 'zap' | 'wrong' | 'bite' | 'wave_start' | 'wave_clear' | 'level_complete' | 'game_over',
  ) => void;
}

const FRIENDLY_WRONG_MESSAGES = [
  'Coba lagi!',
  'Belum tepat, ayo hitung lagi!',
  'Hampir! Coba cek lagi soalnya',
];

function createEmptyStats(): SessionStats {
  return {
    score: 0,
    sharksDefeated: 0,
    sharksEscaped: 0,
    totalAttempts: 0,
    correctAttempts: 0,
    currentStreak: 0,
    bestStreak: 0,
    perfectWaves: 0,
    missedQuestions: [],
  };
}

export class GameEngine {
  public phase: GamePhase = 'menu';
  public level: LevelConfig = getLevelById(1);
  public currentWave: number = 0; // 1-based while active
  public lives: number = INITIAL_LIVES;
  public maxLives: number = INITIAL_LIVES;
  public stats: SessionStats = createEmptyStats();

  public sharks: SharkEntity[] = [];
  public bolts: ElectricBolt[] = [];
  public particles: Particle[] = [];
  public bubbles: Bubble[] = [];
  public floatingTexts: FloatingText[] = [];

  public phaseTimer: number = 0;
  public elapsed: number = 0;
  public screenShake: number = 0;
  public diverHurtTimer: number = 0;
  public diverZapTimer: number = 0;
  public diverY: number = WORLD_HEIGHT * 0.52;

  private recentHistory: string[] = [];
  private waveDamageTaken: boolean = false;
  private wrongMsgIdx: number = 0;
  private sharkSeq: number = 0;
  private events: GameEvents;

  constructor(events: GameEvents = {}) {
    this.events = events;
    this.initAmbientBubbles();
  }

  private initAmbientBubbles(): void {
    this.bubbles = [];
    for (let i = 0; i < 28; i++) {
      this.bubbles.push({
        x: Math.random() * WORLD_WIDTH,
        y: Math.random() * WORLD_HEIGHT,
        radius: 2 + Math.random() * 5.5,
        speed: 18 + Math.random() * 34,
        wobblePhase: Math.random() * Math.PI * 2,
        alpha: 0.14 + Math.random() * 0.28,
      });
    }
  }

  public startLevel(levelId: number): void {
    this.level = getLevelById(levelId);
    this.lives = INITIAL_LIVES;
    this.maxLives = INITIAL_LIVES;
    this.currentWave = 1;
    this.stats = createEmptyStats();
    this.recentHistory = [];
    this.sharks = [];
    this.bolts = [];
    this.particles = [];
    this.floatingTexts = [];
    this.screenShake = 0;
    this.diverHurtTimer = 0;
    this.diverZapTimer = 0;

    this.enterWaveBriefing();
  }

  public returnToMenu(): void {
    this.sharks = [];
    this.bolts = [];
    this.particles = [];
    this.floatingTexts = [];
    this.setPhase('menu');
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    this.events.onPhaseChange?.(next);
    this.events.onHudUpdate?.();
  }

  private enterWaveBriefing(): void {
    this.waveDamageTaken = false;
    this.sharks = [];
    this.phaseTimer = WAVE_BRIEFING_SEC;
    this.setPhase('wave_briefing');
    this.events.onSound?.('wave_start');
  }

  /**
   * Spawns all sharks in the current wave simultaneously (GR-017)
   * on separate vertical lanes with staggered X positions so labels never overlap.
   */
  private spawnCurrentWave(): void {
    const count = this.level.sharksPerWave;
    const questions = generateWaveQuestions(
      this.level,
      count,
      this.recentHistory,
      DEFAULT_HISTORY_LIMIT,
    );

    // Build evenly spaced vertical lanes inside safe water bounds
    const topMargin = 86;
    const bottomMargin = WORLD_HEIGHT - 84;
    const span = bottomMargin - topMargin;
    const laneYs: number[] = [];
    for (let i = 0; i < count; i++) {
      const ratio = count === 1 ? 0.5 : i / (count - 1);
      laneYs.push(topMargin + ratio * span);
    }

    // Shuffle lane assignment for visual freshness
    for (let i = laneYs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [laneYs[i], laneYs[j]] = [laneYs[j], laneYs[i]];
    }

    this.sharks = questions.map((q, idx) => {
      this.sharkSeq += 1;
      const staggerX = idx * 44 + Math.random() * 24;
      const variance = (Math.random() * 2 - 1) * this.level.speedVariance;
      return {
        id: `shark-${this.sharkSeq}`,
        question: q,
        x: WORLD_WIDTH + 75 + staggerX,
        y: laneYs[idx],
        baseY: laneYs[idx],
        laneIndex: idx,
        speed: Math.max(24, this.level.sharkSpeed + variance),
        scale: count >= 5 ? 0.92 : 1.0,
        state: 'swimming',
        stateTimer: 0,
        swimPhase: Math.random() * Math.PI * 2,
        resolved: false,
        variant: idx % 3,
      };
    });

    this.setPhase('playing');
  }

  /**
   * Evaluates a submitted numeric answer (GR-004, GR-025..GR-031).
   * Never pauses or freezes global game time (GR-035).
   */
  public submitAnswer(rawInput: string): { matched: boolean; targetShark?: SharkEntity } {
    if (this.phase !== 'playing') {
      return { matched: false };
    }

    const trimmed = rawInput.trim();
    if (!trimmed || !/^\d+$/.test(trimmed)) {
      return { matched: false };
    }

    const numericValue = Number.parseInt(trimmed, 10);
    this.stats.totalAttempts += 1;

    // GR-004 & GR-028: Find the single active swimming shark whose answer matches
    const target = this.sharks.find(
      (s) => s.state === 'swimming' && !s.resolved && s.question.answer === numericValue,
    );

    if (!target) {
      // GR-027 & GR-030: No life lost, sharks keep moving, friendly feedback
      this.stats.currentStreak = 0;
      const msg = FRIENDLY_WRONG_MESSAGES[this.wrongMsgIdx % FRIENDLY_WRONG_MESSAGES.length];
      this.wrongMsgIdx += 1;
      this.events.onFeedback?.(msg, 'wrong');
      this.events.onSound?.('wrong');
      this.events.onHudUpdate?.();
      return { matched: false };
    }

    // Match! Defeat exactly this shark
    target.state = 'zapped';
    target.resolved = true;
    target.stateTimer = ZAP_DURATION_SEC;

    this.stats.correctAttempts += 1;
    this.stats.sharksDefeated += 1;
    this.stats.currentStreak += 1;
    if (this.stats.currentStreak > this.stats.bestStreak) {
      this.stats.bestStreak = this.stats.currentStreak;
    }

    const basePoints = 100;
    const streakBonus =
      this.stats.currentStreak > 0 && this.stats.currentStreak % 3 === 0 ? 50 : 0;
    const totalPoints = basePoints + streakBonus;
    this.stats.score += totalPoints;

    this.diverZapTimer = 0.28;
    this.spawnElectricBolt(DIVER_X + 34, this.diverY - 4, target.x, target.y);
    this.spawnZapParticles(target.x, target.y);
    this.floatingTexts.push({
      x: target.x,
      y: target.y - 34,
      text: streakBonus > 0 ? `+${totalPoints} ⚡ STREAK!` : `+${totalPoints}`,
      color: streakBonus > 0 ? '#fde047' : '#38bdf8',
      life: 0.95,
      maxLife: 0.95,
      scale: streakBonus > 0 ? 1.15 : 1.0,
    });

    this.events.onFeedback?.(
      `${target.question.displayText} = ${target.question.answer} ✓`,
      'correct',
    );
    this.events.onSound?.('zap');
    this.events.onHudUpdate?.();

    return { matched: true, targetShark: target };
  }

  /**
   * Advances the simulation by dt seconds.
   * Strictly adheres to GR-035 (no freeze-time mechanic).
   */
  public update(dt: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    this.elapsed += safeDt;

    // Always animate ambient water bubbles
    this.updateAmbientBubbles(safeDt);

    // Decay visual timers
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - safeDt * 24);
    }
    if (this.diverHurtTimer > 0) {
      this.diverHurtTimer = Math.max(0, this.diverHurtTimer - safeDt);
    }
    if (this.diverZapTimer > 0) {
      this.diverZapTimer = Math.max(0, this.diverZapTimer - safeDt);
    }

    // Smooth diver bobbing
    this.diverY = WORLD_HEIGHT * 0.52 + Math.sin(this.elapsed * 2.1) * 14;

    // Update transient VFX
    this.updateVfx(safeDt);

    if (this.phase === 'menu' || this.phase === 'game_over' || this.phase === 'level_complete') {
      return;
    }

    if (this.phase === 'wave_briefing') {
      this.phaseTimer -= safeDt;
      if (this.phaseTimer <= 0) {
        this.spawnCurrentWave();
      }
      return;
    }

    if (this.phase === 'wave_clear') {
      this.phaseTimer -= safeDt;
      if (this.phaseTimer <= 0) {
        if (this.currentWave >= this.level.waves) {
          this.events.onSound?.('level_complete');
          this.setPhase('level_complete');
        } else {
          this.currentWave += 1;
          this.enterWaveBriefing();
        }
      }
      return;
    }

    // Playing phase: update all sharks uniformly (GR-035: no global freeze/slowdown)
    for (const shark of this.sharks) {
      if (shark.state === 'swimming') {
        shark.x -= shark.speed * safeDt;
        shark.swimPhase += safeDt * 5.2;
        shark.y = shark.baseY + Math.sin(shark.swimPhase * 0.65) * 9;

        // GR-009: Shark reaches diver area
        if (shark.x <= DIVER_HIT_X && !shark.resolved) {
          this.handleSharkHitDiver(shark);
        }
      } else if (shark.state === 'zapped') {
        shark.stateTimer -= safeDt;
        if (shark.stateTimer <= 0) {
          shark.state = 'removed';
        }
      } else if (shark.state === 'attacking') {
        shark.stateTimer -= safeDt;
        shark.x -= 28 * safeDt;
        if (shark.stateTimer <= 0) {
          shark.state = 'removed';
        }
      }
    }

    // Remove finished sharks from active list
    this.sharks = this.sharks.filter((s) => s.state !== 'removed');

    // GR-033 & GR-034: Game Over immediately stops gameplay when lives hit 0
    if (this.lives <= 0) {
      this.events.onSound?.('game_over');
      this.setPhase('game_over');
      return;
    }

    // GR-018 & GR-019: Wave finishes ONLY when all sharks in wave are finished & removed
    if (this.sharks.length === 0 && this.phase === 'playing') {
      if (!this.waveDamageTaken) {
        this.stats.perfectWaves += 1;
        this.stats.score += 200;
        this.floatingTexts.push({
          x: WORLD_WIDTH * 0.5,
          y: WORLD_HEIGHT * 0.42,
          text: 'WAVE SEMPURNA! +200',
          color: '#34d399',
          life: 1.2,
          maxLife: 1.2,
          scale: 1.2,
        });
      }
      this.phaseTimer = WAVE_CLEAR_SEC;
      this.events.onSound?.('wave_clear');
      this.setPhase('wave_clear');
    }
  }

  private handleSharkHitDiver(shark: SharkEntity): void {
    shark.state = 'attacking';
    shark.resolved = true;
    shark.stateTimer = ATTACK_DURATION_SEC;

    this.lives = Math.max(0, this.lives - 1);
    this.waveDamageTaken = true;
    this.stats.sharksEscaped += 1;
    this.stats.currentStreak = 0;
    this.stats.missedQuestions.push({
      displayText: shark.question.displayText,
      answer: shark.question.answer,
      reason: 'escaped',
    });

    this.screenShake = 10;
    this.diverHurtTimer = 0.55;
    this.spawnHitParticles(DIVER_X + 26, shark.y);
    this.floatingTexts.push({
      x: DIVER_X + 44,
      y: this.diverY - 46,
      text: `−1 ❤️ (${shark.question.displayText} = ${shark.question.answer})`,
      color: '#fb7185',
      life: 1.35,
      maxLife: 1.35,
      scale: 1.0,
    });

    this.events.onFeedback?.(
      `Awas! ${shark.question.displayText} = ${shark.question.answer}`,
      'danger',
    );
    this.events.onSound?.('bite');
    this.events.onHudUpdate?.();
  }

  private spawnElectricBolt(fromX: number, fromY: number, toX: number, toY: number): void {
    const segments: Array<{ x: number; y: number }> = [];
    const steps = 9;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const baseX = fromX + (toX - fromX) * t;
      const baseY = fromY + (toY - fromY) * t;
      const jitter = i === 0 || i === steps ? 0 : (Math.random() - 0.5) * 34;
      segments.push({ x: baseX, y: baseY + jitter });
    }
    this.bolts.push({
      fromX,
      fromY,
      toX,
      toY,
      life: 0.34,
      maxLife: 0.34,
      segments,
    });
  }

  private spawnZapParticles(x: number, y: number): void {
    const colors = ['#38bdf8', '#fde047', '#ffffff', '#67e8f9'];
    for (let i = 0; i < 18; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 190;
      const maxLife = 0.3 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2 + Math.random() * 3.5,
        color: colors[i % colors.length],
        alpha: 1,
        life: maxLife,
        maxLife,
      });
    }
  }

  private spawnHitParticles(x: number, y: number): void {
    const colors = ['#fb7185', '#fda4af', '#ffffff'];
    for (let i = 0; i < 14; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 130;
      const maxLife = 0.35 + Math.random() * 0.25;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2.5 + Math.random() * 3.5,
        color: colors[i % colors.length],
        alpha: 1,
        life: maxLife,
        maxLife,
      });
    }
  }

  private updateAmbientBubbles(dt: number): void {
    for (const b of this.bubbles) {
      b.y -= b.speed * dt;
      b.wobblePhase += dt * 1.8;
      b.x += Math.sin(b.wobblePhase) * 8 * dt;
      if (b.y < -16) {
        b.y = WORLD_HEIGHT + 16;
        b.x = Math.random() * WORLD_WIDTH;
      }
    }
  }

  private updateVfx(dt: number): void {
    for (const bolt of this.bolts) {
      bolt.life -= dt;
    }
    this.bolts = this.bolts.filter((b) => b.life > 0);

    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.alpha = Math.max(0, p.life / p.maxLife);
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.life -= dt;
      ft.y -= 36 * dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
  }

  public getAccuracyPercent(): number {
    if (this.stats.totalAttempts === 0) return 0;
    return Math.round((this.stats.correctAttempts / this.stats.totalAttempts) * 100);
  }

  public getActiveSwimmingCount(): number {
    return this.sharks.filter((s) => s.state === 'swimming' && !s.resolved).length;
  }

  /**
   * Evaluates a partial/typed numeric string for Auto-Submit (without Enter):
   * - 'exact_unique': matches an active shark and is NOT a prefix of any other active shark's answer -> submit immediately!
   * - 'exact_ambiguous': matches an active shark, but another active shark's answer also starts with this string (e.g. "2" vs "24") -> brief grace window.
   * - 'prefix': not a match yet, but valid prefix of at least one active shark's answer -> keep typing.
   * - 'invalid': cannot match any active shark's answer -> trigger friendly wrong feedback & clear.
   */
  public evaluateAutoInput(
    rawInput: string,
  ): 'exact_unique' | 'exact_ambiguous' | 'prefix' | 'invalid' {
    if (this.phase !== 'playing') return 'invalid';
    const trimmed = rawInput.trim();
    if (!trimmed || !/^\d+$/.test(trimmed)) return 'invalid';

    const activeAnswers = this.sharks
      .filter((s) => s.state === 'swimming' && !s.resolved)
      .map((s) => String(s.question.answer));

    const exactMatch = activeAnswers.includes(trimmed);
    const longerPrefixMatch = activeAnswers.some(
      (ans) => ans.length > trimmed.length && ans.startsWith(trimmed),
    );

    if (exactMatch) {
      return longerPrefixMatch ? 'exact_ambiguous' : 'exact_unique';
    }
    if (longerPrefixMatch) {
      return 'prefix';
    }
    return 'invalid';
  }

  public getTotalSharksInLevel(): number {
    return this.level.waves * this.level.sharksPerWave;
  }
}

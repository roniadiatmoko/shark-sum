export type Operation = '+' | '-' | '×' | '÷';

export interface MathQuestion {
  id: string;
  canonicalKey: string;
  displayText: string;
  left: number;
  right: number;
  operation: Operation;
  answer: number;
}

export interface LevelConfig {
  id: number;
  name: string;
  subtitle: string;
  badge: string;
  accentColor: string;
  operations: Operation[];
  waves: number; // GR-015: Always 4 waves per level
  sharksPerWave: number;
  /** Base horizontal speed in normalized world units per second (world width = 1000) */
  sharkSpeed: number;
  /** Speed variance (+/-) so sharks feel natural without breaking lane readability */
  speedVariance: number;
  /** Parameter ranges per operation for this level */
  ranges: {
    add?: { minA: number; maxA: number; minB: number; maxB: number; maxSum?: number };
    sub?: { minResult: number; maxMinuend: number; minSubtrahend: number; maxSubtrahend?: number };
    mul?: { minA: number; maxA: number; minB: number; maxB: number };
    div?: { minDivisor: number; maxDivisor: number; minQuotient: number; maxQuotient: number };
  };
}

export type SharkState = 'swimming' | 'zapped' | 'attacking' | 'removed';

export interface SharkEntity {
  id: string;
  question: MathQuestion;
  /** Normalized world coordinates: X in [0..1000], Y in [0..560] */
  x: number;
  y: number;
  baseY: number;
  laneIndex: number;
  speed: number;
  scale: number;
  state: SharkState;
  stateTimer: number;
  swimPhase: number;
  /** True once shark has already dealt damage or been defeated (GR-009 / GR-028) */
  resolved: boolean;
  /** Visual variant index for subtle shark fin/color diversity */
  variant: number;
}

export interface ElectricBolt {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  life: number;
  maxLife: number;
  segments: Array<{ x: number; y: number }>;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface Bubble {
  x: number;
  y: number;
  radius: number;
  speed: number;
  wobblePhase: number;
  alpha: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface MissedQuestion {
  displayText: string;
  answer: number;
  reason: 'escaped' | 'wrong_attempt';
  playerInput?: string;
}

export interface SessionStats {
  score: number;
  sharksDefeated: number;
  sharksEscaped: number;
  totalAttempts: number;
  correctAttempts: number;
  currentStreak: number;
  bestStreak: number;
  perfectWaves: number;
  missedQuestions: MissedQuestion[];
}

export type GamePhase =
  | 'menu'
  | 'wave_briefing'
  | 'playing'
  | 'wave_clear'
  | 'level_complete'
  | 'game_over';

export interface LevelProgress {
  completed: boolean;
  highScore: number;
  bestAccuracy: number;
}

export type ProgressMap = Record<number, LevelProgress>;

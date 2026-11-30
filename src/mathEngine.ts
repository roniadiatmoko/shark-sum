import type { LevelConfig, MathQuestion, Operation } from './types';

let questionCounter = 0;

/**
 * Generates an integer in [min, max] inclusive.
 */
function randInt(min: number, max: number, rng: () => number = Math.random): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/**
 * Canonicalizes a question according to GR-013:
 * - For '+' and '×', smaller operand is always on the left.
 * - For '-' and '÷', operand order is preserved so the arithmetic remains valid.
 */
export function createCanonicalQuestion(
  rawLeft: number,
  rawRight: number,
  operation: Operation,
): MathQuestion {
  let left = rawLeft;
  let right = rawRight;

  if (operation === '+' || operation === '×') {
    if (left > right) {
      [left, right] = [right, left];
    }
  }

  let answer: number;
  switch (operation) {
    case '+':
      answer = left + right;
      break;
    case '-':
      answer = left - right;
      break;
    case '×':
      answer = left * right;
      break;
    case '÷':
      answer = left / right;
      break;
  }

  // GR-014 deterministic verification
  if (!Number.isInteger(answer) || answer < 0) {
    throw new Error(`Invalid arithmetic generated: ${left} ${operation} ${right} = ${answer}`);
  }

  const displayText = `${left} ${operation} ${right}`;
  const canonicalKey = `${left}${operation}${right}`;
  questionCounter += 1;

  return {
    id: `q-${questionCounter}`,
    canonicalKey,
    displayText,
    left,
    right,
    operation,
    answer,
  };
}

/**
 * Generates a single candidate question strictly from the level's allowed material (GR-010, GR-011).
 */
export function generateCandidateQuestion(
  level: LevelConfig,
  rng: () => number = Math.random,
  forcedOperation?: Operation,
): MathQuestion {
  const op =
    forcedOperation ??
    level.operations[Math.floor(rng() * level.operations.length)];

  switch (op) {
    case '+': {
      const cfg = level.ranges.add ?? { minA: 1, maxA: 9, minB: 1, maxB: 9, maxSum: 18 };
      let a = randInt(cfg.minA, cfg.maxA, rng);
      const maxBAllowed = cfg.maxSum !== undefined ? Math.min(cfg.maxB, cfg.maxSum - a) : cfg.maxB;
      if (maxBAllowed < cfg.minB) {
        a = Math.max(cfg.minA, (cfg.maxSum ?? 18) - cfg.minB);
      }
      const b = randInt(cfg.minB, Math.max(cfg.minB, maxBAllowed), rng);
      return createCanonicalQuestion(a, b, '+');
    }

    case '-': {
      const cfg = level.ranges.sub ?? { minResult: 0, maxMinuend: 15, minSubtrahend: 1, maxSubtrahend: 9 };
      const minMinuend = cfg.minSubtrahend + cfg.minResult;
      const minuend = randInt(minMinuend, Math.max(minMinuend, cfg.maxMinuend), rng);
      const maxSub = Math.min(
        cfg.maxSubtrahend ?? minuend - cfg.minResult,
        minuend - cfg.minResult,
      );
      const subtrahend = randInt(cfg.minSubtrahend, Math.max(cfg.minSubtrahend, maxSub), rng);
      return createCanonicalQuestion(minuend, subtrahend, '-');
    }

    case '×': {
      const cfg = level.ranges.mul ?? { minA: 2, maxA: 9, minB: 2, maxB: 9 };
      const a = randInt(cfg.minA, cfg.maxA, rng);
      const b = randInt(cfg.minB, cfg.maxB, rng);
      return createCanonicalQuestion(a, b, '×');
    }

    case '÷': {
      const cfg = level.ranges.div ?? { minDivisor: 2, maxDivisor: 9, minQuotient: 2, maxQuotient: 9 };
      const divisor = randInt(cfg.minDivisor, cfg.maxDivisor, rng);
      const quotient = randInt(cfg.minQuotient, cfg.maxQuotient, rng);
      const dividend = divisor * quotient;
      return createCanonicalQuestion(dividend, divisor, '÷');
    }
  }
}

export const DEFAULT_HISTORY_LIMIT = 12;

/**
 * Generates a full wave of questions satisfying:
 * - GR-007: Unique answers across all active sharks in the wave
 * - GR-012: Avoids recent repetition within history window
 * - GR-013: Canonical format
 * - GR-014: Valid integer arithmetic
 */
export function generateWaveQuestions(
  level: LevelConfig,
  count: number,
  recentHistory: string[],
  historyLimit: number = DEFAULT_HISTORY_LIMIT,
  rng: () => number = Math.random,
): MathQuestion[] {
  const result: MathQuestion[] = [];
  const usedAnswers = new Set<number>();
  const usedKeys = new Set<string>();

  for (let i = 0; i < count; i++) {
    // On mixed levels, spread operations nicely across the wave
    const forcedOp =
      level.operations.length > 1
        ? level.operations[i % level.operations.length]
        : level.operations[0];

    let chosen: MathQuestion | null = null;

    // Pass 1: Strict — unique answer AND not in recentHistory AND not already in this wave
    for (let attempt = 0; attempt < 80; attempt++) {
      const candidate = generateCandidateQuestion(level, rng, attempt < 40 ? forcedOp : undefined);
      if (
        !usedAnswers.has(candidate.answer) &&
        !usedKeys.has(candidate.canonicalKey) &&
        !recentHistory.includes(candidate.canonicalKey)
      ) {
        chosen = candidate;
        break;
      }
    }

    // Pass 2: Relax recentHistory if needed, NEVER relax unique answer (GR-007)
    if (!chosen) {
      for (let attempt = 0; attempt < 150; attempt++) {
        const candidate = generateCandidateQuestion(level, rng);
        if (!usedAnswers.has(candidate.answer) && !usedKeys.has(candidate.canonicalKey)) {
          chosen = candidate;
          break;
        }
      }
    }

    // Pass 3: Deterministic fallback search if RNG was unlucky
    if (!chosen) {
      chosen = deterministicFallback(level, usedAnswers, usedKeys);
    }

    result.push(chosen);
    usedAnswers.add(chosen.answer);
    usedKeys.add(chosen.canonicalKey);

    recentHistory.push(chosen.canonicalKey);
    if (recentHistory.length > historyLimit) {
      recentHistory.shift();
    }
  }

  return result;
}

function deterministicFallback(
  level: LevelConfig,
  usedAnswers: Set<number>,
  usedKeys: Set<string>,
): MathQuestion {
  for (const op of level.operations) {
    if (op === '+') {
      const cfg = level.ranges.add ?? { minA: 1, maxA: 9, minB: 1, maxB: 9, maxSum: 18 };
      for (let a = cfg.minA; a <= cfg.maxA; a++) {
        for (let b = cfg.minB; b <= cfg.maxB; b++) {
          if (cfg.maxSum !== undefined && a + b > cfg.maxSum) continue;
          const q = createCanonicalQuestion(a, b, '+');
          if (!usedAnswers.has(q.answer) && !usedKeys.has(q.canonicalKey)) return q;
        }
      }
    } else if (op === '-') {
      const cfg = level.ranges.sub ?? { minResult: 0, maxMinuend: 15, minSubtrahend: 1, maxSubtrahend: 9 };
      for (let m = cfg.minSubtrahend + cfg.minResult; m <= cfg.maxMinuend; m++) {
        for (let s = cfg.minSubtrahend; s <= Math.min(cfg.maxSubtrahend ?? m, m - cfg.minResult); s++) {
          const q = createCanonicalQuestion(m, s, '-');
          if (!usedAnswers.has(q.answer) && !usedKeys.has(q.canonicalKey)) return q;
        }
      }
    } else if (op === '×') {
      const cfg = level.ranges.mul ?? { minA: 2, maxA: 9, minB: 2, maxB: 9 };
      for (let a = cfg.minA; a <= cfg.maxA; a++) {
        for (let b = cfg.minB; b <= cfg.maxB; b++) {
          const q = createCanonicalQuestion(a, b, '×');
          if (!usedAnswers.has(q.answer) && !usedKeys.has(q.canonicalKey)) return q;
        }
      }
    } else if (op === '÷') {
      const cfg = level.ranges.div ?? { minDivisor: 2, maxDivisor: 9, minQuotient: 2, maxQuotient: 9 };
      for (let d = cfg.minDivisor; d <= cfg.maxDivisor; d++) {
        for (let qVal = cfg.minQuotient; qVal <= cfg.maxQuotient; qVal++) {
          const q = createCanonicalQuestion(d * qVal, d, '÷');
          if (!usedAnswers.has(q.answer) && !usedKeys.has(q.canonicalKey)) return q;
        }
      }
    }
  }
  throw new Error(`Unable to generate unique question for level ${level.id}`);
}

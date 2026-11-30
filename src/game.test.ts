import { describe, expect, it } from 'vitest';
import { GameEngine } from './gameEngine';
import {
  DIVER_HIT_X,
  INITIAL_LIVES,
  LEVELS,
  WAVE_BRIEFING_SEC,
  WAVE_CLEAR_SEC,
  WAVES_PER_LEVEL,
  ZAP_DURATION_SEC,
} from './levels';
import { createCanonicalQuestion, generateWaveQuestions } from './mathEngine';

describe('Math Shark — Game Rules Specification Verification', () => {
  it('GR-013: canonicalizes + and × with smaller operand on the left', () => {
    const addQ = createCanonicalQuestion(7, 3, '+');
    expect(addQ.displayText).toBe('3 + 7');
    expect(addQ.answer).toBe(10);

    const mulQ = createCanonicalQuestion(8, 4, '×');
    expect(mulQ.displayText).toBe('4 × 8');
    expect(mulQ.answer).toBe(32);

    const subQ = createCanonicalQuestion(9, 2, '-');
    expect(subQ.displayText).toBe('9 - 2');
    expect(subQ.answer).toBe(7);

    const divQ = createCanonicalQuestion(24, 6, '÷');
    expect(divQ.displayText).toBe('24 ÷ 6');
    expect(divQ.answer).toBe(4);
  });

  it('GR-007 & GR-014: every wave across all levels has unique valid non-negative integer answers', () => {
    for (const level of LEVELS) {
      const history: string[] = [];
      for (let w = 0; w < level.waves; w++) {
        const qs = generateWaveQuestions(level, level.sharksPerWave, history);
        expect(qs).toHaveLength(level.sharksPerWave);

        const answers = qs.map((q) => q.answer);
        expect(new Set(answers).size).toBe(level.sharksPerWave);

        for (const q of qs) {
          expect(Number.isInteger(q.answer)).toBe(true);
          expect(q.answer).toBeGreaterThanOrEqual(0);
          expect(level.operations).toContain(q.operation);
        }
      }
    }
  });

  it('GR-004, GR-027, GR-028, GR-035: one answer defeats one shark, wrong answer costs no life, no freeze-time', () => {
    const engine = new GameEngine();
    engine.startLevel(1);
    expect(engine.phase).toBe('wave_briefing');

    // Advance past briefing so wave 1 spawns
    for (let i = 0; i < 60; i++) {
      engine.update(WAVE_BRIEFING_SEC / 40);
    }
    expect(engine.phase).toBe('playing');
    expect(engine.sharks).toHaveLength(LEVELS[0].sharksPerWave);

    // Wrong answer: no life lost, no shark defeated
    const wrongRes = engine.submitAnswer('9999');
    expect(wrongRes.matched).toBe(false);
    expect(engine.lives).toBe(INITIAL_LIVES);
    expect(engine.getActiveSwimmingCount()).toBe(LEVELS[0].sharksPerWave);

    // Correct answer: exactly 1 shark zapped
    const target = engine.sharks[0];
    const otherShark = engine.sharks[1];
    const otherXBefore = otherShark.x;

    const okRes = engine.submitAnswer(String(target.question.answer));
    expect(okRes.matched).toBe(true);
    expect(target.state).toBe('zapped');
    expect(otherShark.state).toBe('swimming');

    // GR-035: Other sharks continue moving immediately (no freeze-time)
    engine.update(0.05);
    expect(otherShark.x).toBeLessThan(otherXBefore);
  });

  it('GR-009 & GR-033: shark reaching diver deducts exactly 1 life once, and 0 lives triggers Game Over', () => {
    const engine = new GameEngine();
    engine.startLevel(1);
    for (let i = 0; i < 60; i++) {
      engine.update(WAVE_BRIEFING_SEC / 40);
    }

    // Force all 3 sharks to reach diver
    for (const s of engine.sharks) {
      s.x = DIVER_HIT_X - 1;
    }
    engine.update(0.02);

    expect(engine.lives).toBe(0);
    expect(engine.phase).toBe('game_over');
  });

  it('GR-015, GR-018, GR-019, GR-022: wave locks until all sharks clear, and 4 waves complete a level', () => {
    const engine = new GameEngine();
    engine.startLevel(1);

    for (let wave = 1; wave <= WAVES_PER_LEVEL; wave++) {
      expect(engine.currentWave).toBe(wave);
      for (let i = 0; i < 50; i++) engine.update(WAVE_BRIEFING_SEC / 40);
      expect(engine.phase).toBe('playing');

      // Defeat every shark in the wave
      const answers = engine.sharks.map((s) => String(s.question.answer));
      for (const ans of answers) {
        engine.submitAnswer(ans);
      }

      // Still locked until zap animations finish
      expect(engine.phase).toBe('playing');

      for (let i = 0; i < 20; i++) engine.update(ZAP_DURATION_SEC / 10);
      expect(engine.phase).toBe('wave_clear');

      for (let i = 0; i < 40; i++) engine.update(WAVE_CLEAR_SEC / 30);
    }

    expect(engine.phase).toBe('level_complete');
  });

  it('Auto-Submit evaluation distinguishes unique exact, ambiguous prefix, partial prefix, and invalid input', () => {
    const engine = new GameEngine();
    engine.startLevel(1);
    for (let i = 0; i < 60; i++) engine.update(WAVE_BRIEFING_SEC / 40);

    // Manually set known answers [2, 24, 15] to test prefix edge cases deterministically
    engine.sharks[0].question.answer = 2;
    engine.sharks[1].question.answer = 24;
    engine.sharks[2].question.answer = 15;

    expect(engine.evaluateAutoInput('1')).toBe('prefix');
    expect(engine.evaluateAutoInput('15')).toBe('exact_unique');
    expect(engine.evaluateAutoInput('2')).toBe('exact_ambiguous');
    expect(engine.evaluateAutoInput('24')).toBe('exact_unique');
    expect(engine.evaluateAutoInput('9')).toBe('invalid');
  });
});

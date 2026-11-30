import type { LevelConfig } from './types';

export const INITIAL_LIVES = 3;
export const WAVES_PER_LEVEL = 4; // GR-015 & GR-021
export const WORLD_WIDTH = 1000;
export const WORLD_HEIGHT = 560;
export const DIVER_X = 108;
export const DIVER_HIT_X = 168;
export const DANGER_ZONE_X = 340;
export const ZAP_DURATION_SEC = 0.52;
export const ATTACK_DURATION_SEC = 0.45;
export const WAVE_BRIEFING_SEC = 1.8;
export const WAVE_CLEAR_SEC = 1.25;

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: 'Terumbu Penjumlahan',
    subtitle: 'Penjumlahan dasar (1–9)',
    badge: '+ Dasar',
    accentColor: '#38bdf8',
    operations: ['+'],
    waves: WAVES_PER_LEVEL,
    sharksPerWave: 3,
    sharkSpeed: 40,
    speedVariance: 4,
    ranges: {
      add: { minA: 1, maxA: 9, minB: 1, maxB: 9, maxSum: 18 },
    },
  },
  {
    id: 2,
    name: 'Laguna Pengurangan',
    subtitle: 'Pengurangan dasar (hasil ≥ 0)',
    badge: '− Dasar',
    accentColor: '#2dd4bf',
    operations: ['-'],
    waves: WAVES_PER_LEVEL,
    sharksPerWave: 3,
    sharkSpeed: 44,
    speedVariance: 4,
    ranges: {
      sub: { minResult: 0, maxMinuend: 15, minSubtrahend: 1, maxSubtrahend: 9 },
    },
  },
  {
    id: 3,
    name: 'Arus Penjumlahan',
    subtitle: 'Penjumlahan lanjutan (hasil ≤ 50)',
    badge: '+ Lanjut',
    accentColor: '#60a5fa',
    operations: ['+'],
    waves: WAVES_PER_LEVEL,
    sharksPerWave: 4,
    sharkSpeed: 47,
    speedVariance: 5,
    ranges: {
      add: { minA: 4, maxA: 25, minB: 6, maxB: 29, maxSum: 50 },
    },
  },
  {
    id: 4,
    name: 'Palung Pengurangan',
    subtitle: 'Pengurangan lanjutan (angka ≤ 50)',
    badge: '− Lanjut',
    accentColor: '#34d399',
    operations: ['-'],
    waves: WAVES_PER_LEVEL,
    sharksPerWave: 4,
    sharkSpeed: 50,
    speedVariance: 5,
    ranges: {
      sub: { minResult: 1, maxMinuend: 50, minSubtrahend: 4, maxSubtrahend: 25 },
    },
  },
  {
    id: 5,
    name: 'Karang Perkalian',
    subtitle: 'Perkalian dasar (tabel 2–9)',
    badge: '× Dasar',
    accentColor: '#a78bfa',
    operations: ['×'],
    waves: WAVES_PER_LEVEL,
    sharksPerWave: 4,
    sharkSpeed: 52,
    speedVariance: 5,
    ranges: {
      mul: { minA: 2, maxA: 9, minB: 2, maxB: 9 },
    },
  },
  {
    id: 6,
    name: 'Jurang Pembagian',
    subtitle: 'Pembagian bulat (pembagi 2–9)',
    badge: '÷ Dasar',
    accentColor: '#f472b6',
    operations: ['÷'],
    waves: WAVES_PER_LEVEL,
    sharksPerWave: 5,
    sharkSpeed: 54,
    speedVariance: 5,
    ranges: {
      div: { minDivisor: 2, maxDivisor: 9, minQuotient: 2, maxQuotient: 9 },
    },
  },
  {
    id: 7,
    name: 'Samudra Campuran',
    subtitle: 'Semua operasi (+, −, ×, ÷)',
    badge: 'Campuran',
    accentColor: '#fbbf24',
    operations: ['+', '-', '×', '÷'],
    waves: WAVES_PER_LEVEL,
    sharksPerWave: 5,
    sharkSpeed: 58,
    speedVariance: 6,
    ranges: {
      add: { minA: 4, maxA: 22, minB: 5, maxB: 24, maxSum: 45 },
      sub: { minResult: 1, maxMinuend: 45, minSubtrahend: 3, maxSubtrahend: 22 },
      mul: { minA: 2, maxA: 9, minB: 2, maxB: 9 },
      div: { minDivisor: 2, maxDivisor: 9, minQuotient: 2, maxQuotient: 9 },
    },
  },
];

export function getLevelById(id: number): LevelConfig {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0];
}

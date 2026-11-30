import type { ProgressMap } from './types';

const PROGRESS_KEY = 'math_shark_progress_v1';
const MUTE_KEY = 'math_shark_muted_v1';

export function loadProgress(): ProgressMap {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ProgressMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLevelProgress(
  levelId: number,
  score: number,
  accuracy: number,
  completed: boolean,
): ProgressMap {
  const current = loadProgress();
  const prev = current[levelId];
  current[levelId] = {
    completed: Boolean(prev?.completed || completed),
    highScore: Math.max(prev?.highScore ?? 0, score),
    bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
  };
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
  return current;
}

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
  } catch {
    // ignore
  }
}

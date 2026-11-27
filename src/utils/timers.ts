import type { DraftWorkout } from '../types';
import { formatDateISO, formatTimeAMPM } from './ranking';

export function formatClockSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatWorkoutDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  if (safe < 60) {
    return `${safe}s`;
  }
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours === 0) {
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  }
  const minPart = `${String(mins).padStart(2, '0')}m`;
  const secPart = secs > 0 ? ` ${String(secs).padStart(2, '0')}s` : '';
  return `${hours}h ${minPart}${secPart}`;
}

export function computeElapsedSeconds(
  accumulatedMs: number,
  startedAtMs: number | null,
  nowMs: number
): number {
  const activeDelta = startedAtMs !== null ? Math.max(0, nowMs - startedAtMs) : 0;
  return Math.max(0, Math.floor((Math.max(0, accumulatedMs) + activeDelta) / 1000));
}

export function computeRemainingSeconds(
  endAtMs: number | null,
  pausedRemainingSec: number,
  nowMs: number
): number {
  if (endAtMs === null) {
    return Math.max(0, Math.ceil(pausedRemainingSec));
  }
  const diffMs = Math.max(0, endAtMs - nowMs);
  return Math.ceil(diffMs / 1000);
}

export function syncDraftWithCurrentDateTime(
  draft: DraftWorkout,
  now: Date,
  isManualDateTime: boolean
): DraftWorkout {
  if (isManualDateTime) return draft;
  const nextDate = formatDateISO(now);
  const nextTime = formatTimeAMPM(now);
  if (draft.date === nextDate && draft.time === nextTime) {
    return draft;
  }
  return {
    ...draft,
    date: nextDate,
    time: nextTime,
  };
}

export function isDraftEmpty(draft: DraftWorkout): boolean {
  return draft.exercises.length === 0 && draft.note.trim().length === 0;
}

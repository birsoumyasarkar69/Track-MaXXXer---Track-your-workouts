import type {
  DecayedCounter,
  DetectedPR,
  Exercise,
  LoggedExercise,
  MuscleGroup,
  PersonalRecord,
  RankedExercise,
  UserStats,
  WeeklySchedule,
  WorkoutLog,
  WorkoutSet,
} from '../types';

export const RANKING_CONFIG = {
  priorSmoothingK: 5,
  halfLifeDays: 21,
  weights: {
    frequency: 0.45,
    weekday: 0.35,
    muscle: 0.20,
  },
  scheduledMatchScore: 1.0,
  scheduledMismatchScore: 0.1,
  workoutExpiryDays: 60,
  totalSeedCount: 200,
} as const;

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function createEmptyStats(): UserStats {
  return {
    totalWorkoutsLogged: 0,
    exerciseStats: {},
    weekdayMuscleCounts: {},
    weekdayExerciseCounts: {},
    personalRecords: {},
  };
}

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTimeAMPM(date: Date): string {
  const hours24 = date.getHours();
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${String(hours12).padStart(2, '0')}:${minutes} ${period}`;
}

export function parseTimeAMPMParts(timeStr?: string): {
  hour: string;
  minute: string;
  period: 'AM' | 'PM';
} {
  if (timeStr) {
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match) {
      const h = Math.min(12, Math.max(1, Number(match[1])));
      const m = Math.min(59, Math.max(0, Number(match[2])));
      const p = match[3].toUpperCase() === 'PM' ? 'PM' : 'AM';
      return {
        hour: String(h).padStart(2, '0'),
        minute: String(m).padStart(2, '0'),
        period: p,
      };
    }
  }
  const fallback = formatTimeAMPM(new Date());
  const [hm, period] = fallback.split(' ');
  const [hour, minute] = hm.split(':');
  return {
    hour,
    minute,
    period: period === 'PM' ? 'PM' : 'AM',
  };
}

export function parseTimeAMPMToMinutes(timeStr?: string): number {
  if (!timeStr) return -1;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return -1;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3].toUpperCase();
  if (hour === 12) {
    hour = period === 'AM' ? 0 : 12;
  } else if (period === 'PM') {
    hour += 12;
  }
  return hour * 60 + minute;
}

export function compareWorkoutsDesc(a: WorkoutLog, b: WorkoutLog): number {
  if (b.date !== a.date) return b.date.localeCompare(a.date);
  const bMin = parseTimeAMPMToMinutes(b.time);
  const aMin = parseTimeAMPMToMinutes(a.time);
  if (bMin !== aMin) return bMin - aMin;
  return b.uploadedAt.localeCompare(a.uploadedAt);
}

export function formatSetWeightText(
  weight: number | undefined,
  unit: 'kg' | 'lb',
  equipment?: string
): string {
  if (equipment === 'Bodyweight') {
    if (weight === undefined || weight <= 0) {
      return 'Bodyweight';
    }
    return `Bodyweight + ${weight} ${unit}`;
  }
  if (weight !== undefined) {
    return `${weight} ${unit}`;
  }
  return '';
}

export function formatSetSummary(
  s: WorkoutSet,
  unit: 'kg' | 'lb',
  equipment?: string
): string {
  const weightText = formatSetWeightText(s.weight, unit, equipment);
  const base =
    equipment === 'Bodyweight'
      ? `${s.reps} reps · ${weightText}`
      : `${s.reps} reps${weightText ? ` × ${weightText}` : ''}`;
  return `${base}${s.intensity !== undefined ? ` · RPE ${s.intensity}` : ''}`;
}

export function parseDateLocal(dateStr: string): Date {
  const parts = dateStr.split('-').map(Number);
  if (parts.length === 3 && !parts.some(Number.isNaN)) {
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
  }
  return new Date(dateStr);
}

export function daysBetweenDates(earlierDateStr: string, laterDate: Date): number {
  const earlier = parseDateLocal(earlierDateStr);
  const laterMid = new Date(
    laterDate.getFullYear(),
    laterDate.getMonth(),
    laterDate.getDate(),
    12,
    0,
    0,
    0
  );
  const diffMs = laterMid.getTime() - earlier.getTime();
  return Math.max(0, diffMs / (1000 * 60 * 60 * 24));
}

export function decayCounterValue(counter: DecayedCounter | undefined, asOfDate: Date): number {
  if (!counter || counter.decayedScore <= 0) return 0;
  const ageDays = daysBetweenDates(counter.lastDoneAt, asOfDate);
  return counter.decayedScore * Math.pow(0.5, ageDays / RANKING_CONFIG.halfLifeDays);
}

export function applyDecayedIncrement(
  existing: DecayedCounter | undefined,
  workoutDateStr: string
): DecayedCounter {
  if (!existing) {
    return {
      count: 1,
      lastDoneAt: workoutDateStr,
      decayedScore: 1,
    };
  }
  const existingDate = parseDateLocal(existing.lastDoneAt);
  const workoutDate = parseDateLocal(workoutDateStr);

  if (workoutDate.getTime() >= existingDate.getTime()) {
    const gapDays = daysBetweenDates(existing.lastDoneAt, workoutDate);
    const decayedOld =
      existing.decayedScore * Math.pow(0.5, gapDays / RANKING_CONFIG.halfLifeDays);
    return {
      count: existing.count + 1,
      lastDoneAt: workoutDateStr,
      decayedScore: decayedOld + 1,
    };
  } else {
    // Backdated workout before lastDoneAt
    const ageRelativeToLast = daysBetweenDates(workoutDateStr, existingDate);
    const increment = Math.pow(0.5, ageRelativeToLast / RANKING_CONFIG.halfLifeDays);
    return {
      count: existing.count + 1,
      lastDoneAt: existing.lastDoneAt,
      decayedScore: existing.decayedScore + increment,
    };
  }
}

export function updateStatsForWorkout(
  prevStats: UserStats,
  loggedExercises: LoggedExercise[],
  workoutDateStr: string,
  exerciseLookup: Map<string, Exercise>
): { nextStats: UserStats; newPrs: DetectedPR[] } {
  const workoutDate = parseDateLocal(workoutDateStr);
  const weekdayKey = String(workoutDate.getDay());

  const nextExerciseStats: Record<string, DecayedCounter> = { ...prevStats.exerciseStats };
  const nextWeekdayMuscleCounts: Record<string, Record<string, number>> = {
    ...prevStats.weekdayMuscleCounts,
  };
  const nextWeekdayExerciseCounts: Record<string, Record<string, DecayedCounter>> = {
    ...prevStats.weekdayExerciseCounts,
  };
  const nextPersonalRecords: Record<string, PersonalRecord> = { ...prevStats.personalRecords };

  const dayMuscles: Record<string, number> = { ...(nextWeekdayMuscleCounts[weekdayKey] || {}) };
  const dayExercises: Record<string, DecayedCounter> = {
    ...(nextWeekdayExerciseCounts[weekdayKey] || {}),
  };

  const newPrs: DetectedPR[] = [];
  const seenExInWorkout = new Set<string>();

  for (const item of loggedExercises) {
    const ex = exerciseLookup.get(item.exerciseId);
    if (!seenExInWorkout.has(item.exerciseId)) {
      seenExInWorkout.add(item.exerciseId);
      nextExerciseStats[item.exerciseId] = applyDecayedIncrement(
        nextExerciseStats[item.exerciseId],
        workoutDateStr
      );
      dayExercises[item.exerciseId] = applyDecayedIncrement(
        dayExercises[item.exerciseId],
        workoutDateStr
      );
      if (ex) {
        dayMuscles[ex.primaryMuscle] = (dayMuscles[ex.primaryMuscle] || 0) + 1;
      }
    }

    // Personal Record detection
    const prevPr = nextPersonalRecords[item.exerciseId];
    let maxWeightInLog = 0;
    let bestWeightRepsInLog = 0;
    let maxSetVolumeInLog = 0;
    let bestRepsInLog = 0;
    let bestRepsWeightInLog = 0;
    for (const s of item.sets) {
      const w = s.weight ?? 0;
      const vol = w * s.reps;
      if (w > maxWeightInLog || (w === maxWeightInLog && w > 0 && s.reps > bestWeightRepsInLog)) {
        maxWeightInLog = w;
        bestWeightRepsInLog = s.reps;
      }
      if (vol > maxSetVolumeInLog) maxSetVolumeInLog = vol;
      if (s.reps > bestRepsInLog || (s.reps === bestRepsInLog && w > bestRepsWeightInLog)) {
        bestRepsInLog = s.reps;
        bestRepsWeightInLog = w;
      }
    }

    if (!prevPr) {
      if (maxWeightInLog > 0 || bestRepsInLog > 0) {
        nextPersonalRecords[item.exerciseId] = {
          maxWeight: maxWeightInLog,
          bestWeightReps: bestWeightRepsInLog,
          maxSetVolume: maxSetVolumeInLog,
          bestReps: bestRepsInLog,
          bestRepsWeight: bestRepsWeightInLog,
          achievedAt: workoutDateStr,
        };
      }
    } else {
      let updated = false;
      const updatedPr: PersonalRecord = { ...prevPr };
      if (maxWeightInLog > prevPr.maxWeight && maxWeightInLog > 0) {
        updatedPr.maxWeight = maxWeightInLog;
        updatedPr.bestWeightReps = bestWeightRepsInLog;
        updatedPr.achievedAt = workoutDateStr;
        updated = true;
        newPrs.push({
          exerciseId: item.exerciseId,
          exerciseName: ex?.name ?? item.exerciseId,
          type: 'weight',
          value: maxWeightInLog,
        });
      } else if (
        maxWeightInLog === prevPr.maxWeight &&
        maxWeightInLog > 0 &&
        bestWeightRepsInLog > (prevPr.bestWeightReps ?? 0)
      ) {
        updatedPr.bestWeightReps = bestWeightRepsInLog;
        updated = true;
      } else if (maxSetVolumeInLog > prevPr.maxSetVolume && maxSetVolumeInLog > 0) {
        updatedPr.maxSetVolume = maxSetVolumeInLog;
        updatedPr.achievedAt = workoutDateStr;
        updated = true;
        newPrs.push({
          exerciseId: item.exerciseId,
          exerciseName: ex?.name ?? item.exerciseId,
          type: 'volume',
          value: maxSetVolumeInLog,
        });
      } else if (prevPr.maxWeight === 0 && maxWeightInLog === 0 && bestRepsInLog > prevPr.bestReps) {
        updatedPr.bestReps = bestRepsInLog;
        updatedPr.bestRepsWeight = bestRepsWeightInLog;
        updatedPr.achievedAt = workoutDateStr;
        updated = true;
        newPrs.push({
          exerciseId: item.exerciseId,
          exerciseName: ex?.name ?? item.exerciseId,
          type: 'reps',
          value: bestRepsInLog,
        });
      }
      if (maxSetVolumeInLog > updatedPr.maxSetVolume) {
        updatedPr.maxSetVolume = maxSetVolumeInLog;
        updated = true;
      }
      if (bestRepsInLog > updatedPr.bestReps) {
        updatedPr.bestReps = bestRepsInLog;
        updatedPr.bestRepsWeight = bestRepsWeightInLog;
        updated = true;
      } else if (
        bestRepsInLog === updatedPr.bestReps &&
        bestRepsWeightInLog > (updatedPr.bestRepsWeight ?? 0)
      ) {
        updatedPr.bestRepsWeight = bestRepsWeightInLog;
        updated = true;
      }
      if (updated) {
        nextPersonalRecords[item.exerciseId] = updatedPr;
      }
    }
  }

  nextWeekdayMuscleCounts[weekdayKey] = dayMuscles;
  nextWeekdayExerciseCounts[weekdayKey] = dayExercises;

  return {
    nextStats: {
      totalWorkoutsLogged: prevStats.totalWorkoutsLogged + 1,
      exerciseStats: nextExerciseStats,
      weekdayMuscleCounts: nextWeekdayMuscleCounts,
      weekdayExerciseCounts: nextWeekdayExerciseCounts,
      personalRecords: nextPersonalRecords,
    },
    newPrs,
  };
}

export function rankExercises(
  exercises: Exercise[],
  userStats: UserStats,
  schedule: WeeklySchedule | null | undefined,
  today: Date = new Date()
): RankedExercise[] {
  const weekday = today.getDay();
  const weekdayKey = String(weekday);
  const weekdayName = WEEKDAY_NAMES[weekday];

  const k = RANKING_CONFIG.priorSmoothingK;
  const totalLogged = Math.max(0, userStats.totalWorkoutsLogged);
  const lambda = k / (k + totalLogged);

  // Precompute decayed frequency F and weekday affinity D across exercises
  const freqMap = new Map<string, number>();
  const weekdayMap = new Map<string, number>();
  let maxFreq = 0;
  let maxWeekday = 0;

  const dayExerciseStats = userStats.weekdayExerciseCounts[weekdayKey] || {};
  for (const ex of exercises) {
    const f = decayCounterValue(userStats.exerciseStats[ex.id], today);
    const d = decayCounterValue(dayExerciseStats[ex.id], today);
    freqMap.set(ex.id, f);
    weekdayMap.set(ex.id, d);
    if (f > maxFreq) maxFreq = f;
    if (d > maxWeekday) maxWeekday = d;
  }

  // Schedule for today
  const todaySchedule = schedule?.[weekday];
  const hasActiveMuscleSchedule = Boolean(
    todaySchedule && !todaySchedule.isRestDay && todaySchedule.muscles.length > 0
  );
  const scheduledSet = new Set<MuscleGroup>(
    hasActiveMuscleSchedule ? todaySchedule!.muscles : []
  );

  // Learned P(muscle | weekday d) normalized
  const dayMuscleCounts = userStats.weekdayMuscleCounts[weekdayKey] || {};
  let maxMuscleCount = 0;
  for (const count of Object.values(dayMuscleCounts)) {
    if (count > maxMuscleCount) maxMuscleCount = count;
  }

  const ranked: RankedExercise[] = exercises.map((ex) => {
    const boundedRank = Math.min(Math.max(1, ex.popularityRank), RANKING_CONFIG.totalSeedCount);
    const prior = 1 - (boundedRank - 1) / RANKING_CONFIG.totalSeedCount;

    const rawF = freqMap.get(ex.id) ?? 0;
    const rawD = weekdayMap.get(ex.id) ?? 0;
    const F = maxFreq > 0 ? rawF / maxFreq : 0;
    const D = maxWeekday > 0 ? rawD / maxWeekday : 0;

    let M = 0;
    const isScheduledToday = hasActiveMuscleSchedule && scheduledSet.has(ex.primaryMuscle);
    if (hasActiveMuscleSchedule) {
      M = isScheduledToday
        ? RANKING_CONFIG.scheduledMatchScore
        : RANKING_CONFIG.scheduledMismatchScore;
    } else if (todaySchedule?.isRestDay) {
      M = 0;
    } else if (maxMuscleCount > 0) {
      M = (dayMuscleCounts[ex.primaryMuscle] || 0) / maxMuscleCount;
    }

    const personal =
      RANKING_CONFIG.weights.frequency * F +
      RANKING_CONFIG.weights.weekday * D +
      RANKING_CONFIG.weights.muscle * M;

    const score = lambda * prior + (1 - lambda) * personal;

    // Determine human-friendly reason tag
    const useCount = userStats.exerciseStats[ex.id]?.count ?? 0;
    let reasonTag = ex.isCustom ? 'Custom' : 'Popular';

    if (isScheduledToday) {
      reasonTag = `Scheduled ${ex.primaryMuscle}`;
    } else if (totalLogged > 0) {
      if (D >= 0.45 && rawD > 0) {
        reasonTag = `Your ${weekdayName} favorite`;
      } else if (!hasActiveMuscleSchedule && M >= 0.55 && maxMuscleCount > 0) {
        reasonTag = `Usual ${ex.primaryMuscle} day`;
      } else if (F >= 0.35 && rawF > 0) {
        reasonTag = 'Recent go-to';
      } else if (useCount > 0) {
        reasonTag = `Logged ${useCount}x`;
      }
    }

    return {
      ...ex,
      score,
      reasonTag,
      isScheduledToday,
    };
  });

  ranked.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 1e-9) {
      return b.score - a.score;
    }
    return a.popularityRank - b.popularityRank;
  });

  return ranked;
}

export function fuzzyMatchExercise(query: string, exercise: Exercise): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;

  const haystack = `${exercise.name} ${exercise.primaryMuscle} ${exercise.equipment}`.toLowerCase();
  if (haystack.includes(trimmed)) return true;

  // Token match: every whitespace-separated token must match as substring or fuzzy subsequence
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  return tokens.every((token) => {
    if (haystack.includes(token)) return true;
    // Subsequence match on name
    const nameLower = exercise.name.toLowerCase();
    let ti = 0;
    for (let ni = 0; ni < nameLower.length && ti < token.length; ni++) {
      if (nameLower[ni] === token[ti]) ti++;
    }
    return ti === token.length;
  });
}

export function getLastTimeForExercise(
  exerciseId: string,
  workouts: WorkoutLog[]
): { date: string; time?: string; sets: WorkoutSet[] } | null {
  const sorted = [...workouts].sort(compareWorkoutsDesc);
  for (const w of sorted) {
    const match = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (match && match.sets.length > 0) {
      return { date: w.date, time: w.time, sets: match.sets };
    }
  }
  return null;
}

export interface ExerciseSeriesPoint {
  date: string;
  maxWeight: number;
  totalVolume: number;
  totalReps: number;
}

export function getExerciseHistorySeries(
  exerciseId: string,
  workouts: WorkoutLog[]
): ExerciseSeriesPoint[] {
  const asc = [...workouts].sort((a, b) => compareWorkoutsDesc(b, a));

  const points: ExerciseSeriesPoint[] = [];
  for (const w of asc) {
    const found = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (!found || found.sets.length === 0) continue;
    let maxWeight = 0;
    let totalVolume = 0;
    let totalReps = 0;
    for (const s of found.sets) {
      const wt = s.weight ?? 0;
      if (wt > maxWeight) maxWeight = wt;
      totalVolume += wt * s.reps;
      totalReps += s.reps;
    }
    points.push({ date: w.date, maxWeight, totalVolume, totalReps });
  }
  return points;
}

export function daysUntilExpiry(expireAtIso: string, now: Date = new Date()): number {
  const expMs = new Date(expireAtIso).getTime();
  if (Number.isNaN(expMs)) return RANKING_CONFIG.workoutExpiryDays;
  const diffDays = Math.ceil((expMs - now.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

export function isWorkoutExpired(workout: WorkoutLog, now: Date = new Date()): boolean {
  const expMs = new Date(workout.expireAt).getTime();
  if (!Number.isNaN(expMs)) {
    return expMs <= now.getTime();
  }
  const uploadedMs = new Date(workout.uploadedAt).getTime();
  if (!Number.isNaN(uploadedMs)) {
    const cutoff = uploadedMs + RANKING_CONFIG.workoutExpiryDays * 24 * 60 * 60 * 1000;
    return cutoff <= now.getTime();
  }
  return false;
}

export function suggestScheduleFromHistory(userStats: UserStats): {
  suggestions: { weekday: number; dayName: string; muscles: MuscleGroup[]; summary: string }[];
  schedule: WeeklySchedule;
} {
  const schedule: WeeklySchedule = {};
  const suggestions: { weekday: number; dayName: string; muscles: MuscleGroup[]; summary: string }[] = [];

  for (let d = 0; d < 7; d++) {
    const counts = userStats.weekdayMuscleCounts[String(d)] || {};
    const entries = Object.entries(counts)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);

    if (entries.length === 0) {
      schedule[d] = { isRestDay: true, muscles: [] };
      continue;
    }

    const topCount = entries[0][1];
    const picked = entries
      .filter(([, c]) => c >= Math.max(1, topCount * 0.45))
      .slice(0, 3)
      .map(([m]) => m as MuscleGroup);

    schedule[d] = { isRestDay: false, muscles: picked };
    const dayName = WEEKDAY_NAMES[d];
    suggestions.push({
      weekday: d,
      dayName,
      muscles: picked,
      summary: `You usually train ${picked.join(' & ')} on ${dayName}s`,
    });
  }

  return { suggestions, schedule };
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function workoutsToCsv(
  workouts: WorkoutLog[],
  exerciseLookup: Map<string, Exercise>,
  unit: 'kg' | 'lb'
): string {
  const header = [
    'workout_id',
    'date',
    'time',
    'duration_seconds',
    'exercise_name',
    'muscle_group',
    'set_number',
    'reps',
    `weight_${unit}`,
    'intensity_rpe',
    'note',
    'uploaded_at',
    'expire_at',
  ].join(',');

  const rows: string[] = [header];
  const sorted = [...workouts].sort(compareWorkoutsDesc);

  for (const w of sorted) {
    for (const ex of w.exercises) {
      const meta = exerciseLookup.get(ex.exerciseId);
      const exName = meta?.name ?? ex.exerciseId;
      const muscle = meta?.primaryMuscle ?? '';
      const isBw = meta?.equipment === 'Bodyweight';
      ex.sets.forEach((s, idx) => {
        const weightCell = isBw
          ? s.weight !== undefined && s.weight > 0
            ? `Bodyweight + ${s.weight}`
            : 'Bodyweight'
          : s.weight ?? '';
        rows.push(
          [
            escapeCsvCell(w.id),
            escapeCsvCell(w.date),
            escapeCsvCell(w.time ?? ''),
            escapeCsvCell(w.durationSeconds ?? ''),
            escapeCsvCell(exName),
            escapeCsvCell(muscle),
            escapeCsvCell(idx + 1),
            escapeCsvCell(s.reps),
            escapeCsvCell(weightCell),
            escapeCsvCell(s.intensity ?? ''),
            escapeCsvCell(w.note),
            escapeCsvCell(w.uploadedAt),
            escapeCsvCell(w.expireAt),
          ].join(',')
        );
      });
    }
  }

  return rows.join('\n');
}

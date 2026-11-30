export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core'
  | 'cardio'
  | 'full body';

export const ALL_MUSCLES: MuscleGroup[] = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'core',
  'cardio',
  'full body',
];

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: MuscleGroup;
  equipment: string;
  popularityRank: number;
  isCustom?: boolean;
}

export interface WorkoutSet {
  reps: number;
  weight?: number;
  intensity?: number; // 1-10 RPE
}

export interface LoggedExercise {
  exerciseId: string;
  sets: WorkoutSet[];
}

export interface WorkoutLog {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  time?: string; // e.g. "06:25 PM"
  durationSeconds?: number; // workout duration in seconds
  exercises: LoggedExercise[];
  note: string;
  uploadedAt: string; // ISO string
  expireAt: string; // ISO string (uploadedAt + 60 days)
}

export interface DraftWorkout {
  date: string; // YYYY-MM-DD
  time?: string; // e.g. "06:25 PM"
  exercises: LoggedExercise[];
  note: string;
}

export interface DecayedCounter {
  count: number;
  lastDoneAt: string; // YYYY-MM-DD
  decayedScore: number;
}

export interface PersonalRecord {
  maxWeight: number;
  bestWeightReps?: number;
  maxSetVolume: number;
  bestReps: number;
  bestRepsWeight?: number;
  achievedAt: string; // YYYY-MM-DD
}

export interface UserStats {
  totalWorkoutsLogged: number;
  exerciseStats: Record<string, DecayedCounter>;
  weekdayMuscleCounts: Record<string, Record<string, number>>; // weekday '0'..'6' -> muscle -> count
  weekdayExerciseCounts: Record<string, Record<string, DecayedCounter>>; // weekday '0'..'6' -> exerciseId -> decayed counter
  personalRecords: Record<string, PersonalRecord>;
}

export interface ScheduleDay {
  isRestDay: boolean;
  muscles: MuscleGroup[];
  exercisesByMuscle?: Partial<Record<MuscleGroup, string[]>>;
}

export type WeeklySchedule = Record<number, ScheduleDay>;

export interface UserSettings {
  unit: 'kg' | 'lb';
  showIntensity: boolean;
  darkMode: boolean;
  restSeconds: number;
  pinnedExerciseIds: string[];
}

export interface RankedExercise extends Exercise {
  score: number;
  reasonTag: string;
  isScheduledToday: boolean;
}

export interface DetectedPR {
  exerciseId: string;
  exerciseName: string;
  type: 'weight' | 'volume' | 'reps';
  value: number;
}

export type AppScreen = 'log' | 'draft' | 'history' | 'schedule' | 'settings';

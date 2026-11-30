import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import type {
  DraftWorkout,
  Exercise,
  LoggedExercise,
  UserSettings,
  UserStats,
  WeeklySchedule,
  WorkoutLog,
} from '../types';
import {
  compareWorkoutsDesc,
  createEmptyStats,
  formatDateISO,
  formatTimeAMPM,
  isWorkoutExpired,
  RANKING_CONFIG,
} from '../utils/ranking';
import { db, handleFirestoreError, OperationType } from './firebase';

export const DEFAULT_SETTINGS: UserSettings = {
  unit: 'kg',
  showIntensity: true,
  darkMode: false,
  restSeconds: 90,
  pinnedExerciseIds: [],
};

export function createEmptyDraft(): DraftWorkout {
  const now = new Date();
  return {
    date: formatDateISO(now),
    time: formatTimeAMPM(now),
    exercises: [],
    note: '',
  };
}

export function sanitizeLoggedExercises(exercises: LoggedExercise[]): LoggedExercise[] {
  return exercises.slice(0, 40).map((ex) => ({
    exerciseId: ex.exerciseId,
    sets: ex.sets.map((s) => {
      const clean: { reps: number; weight?: number; intensity?: number } = {
        reps: Math.max(1, Math.min(100, Math.round(s.reps))),
      };
      if (typeof s.weight === 'number' && !Number.isNaN(s.weight) && s.weight >= 0) {
        clean.weight = Math.round(s.weight * 100) / 100;
      }
      if (typeof s.intensity === 'number' && !Number.isNaN(s.intensity)) {
        clean.intensity = Math.max(1, Math.min(10, Math.round(s.intensity)));
      }
      return clean;
    }),
  }));
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  const attemptEnsure = async () => {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        createdAt: serverTimestamp(),
      };
      if (user.email) payload.email = user.email.slice(0, 256);
      if (user.displayName) payload.displayName = user.displayName.slice(0, 120);
      await setDoc(ref, payload);
    }
  };

  try {
    await attemptEnsure();
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    if (msg.includes('client is offline') && isOnline) {
      try {
        await enableNetwork(db);
        await new Promise((resolve) => setTimeout(resolve, 400));
        await attemptEnsure();
        return;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.WRITE, path);
      }
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface LoadedCloudState {
  workouts: WorkoutLog[];
  draft: DraftWorkout;
  stats: UserStats;
  schedule: WeeklySchedule | null;
  settings: UserSettings;
  customExercises: Exercise[];
  purgedCount: number;
}

function timestampToIso(val: unknown, fallbackIso: string): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return fallbackIso;
}

export async function loadUserCloudState(user: User): Promise<LoadedCloudState> {
  await ensureUserProfile(user);
  const uid = user.uid;

  // 1. Load workouts & purge expired (> 60 days)
  const workoutsPath = `users/${uid}/workouts`;
  let workouts: WorkoutLog[] = [];
  let purgedCount = 0;
  try {
    const q = query(collection(db, 'users', uid, 'workouts'), where('userId', '==', uid));
    const snap = await getDocs(q);
    const now = new Date();
    const expiredIds: string[] = [];

    for (const d of snap.docs) {
      const data = d.data();
      const uploadedAt = timestampToIso(data.uploadedAt, now.toISOString());
      const expireAt = timestampToIso(
        data.expireAt,
        new Date(
          new Date(uploadedAt).getTime() + RANKING_CONFIG.workoutExpiryDays * 86400000
        ).toISOString()
      );
      const item: WorkoutLog = {
        id: String(data.id || d.id),
        userId: String(data.userId || uid),
        date: String(data.date || formatDateISO(now)),
        time: typeof data.time === 'string' ? data.time : undefined,
        durationSeconds:
          typeof data.durationSeconds === 'number' &&
          !Number.isNaN(data.durationSeconds) &&
          data.durationSeconds > 0
            ? Math.min(86400, Math.round(data.durationSeconds))
            : undefined,
        exercises: Array.isArray(data.exercises) ? data.exercises : [],
        note: typeof data.note === 'string' ? data.note : '',
        uploadedAt,
        expireAt,
      };
      if (isWorkoutExpired(item, now)) {
        expiredIds.push(item.id);
      } else {
        workouts.push(item);
      }
    }

    if (expiredIds.length > 0) {
      purgedCount = expiredIds.length;
      await Promise.all(
        expiredIds.map((id) =>
          deleteDoc(doc(db, 'users', uid, 'workouts', id)).catch((err) =>
            handleFirestoreError(err, OperationType.DELETE, `${workoutsPath}/${id}`)
          )
        )
      );
    }
    workouts.sort(compareWorkoutsDesc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, workoutsPath);
  }

  // 2. Load draft
  let draft = createEmptyDraft();
  const draftPath = `users/${uid}/state/draft`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'state', 'draft'));
    if (snap.exists()) {
      const data = snap.data();
      draft = {
        date: typeof data.date === 'string' ? data.date : formatDateISO(new Date()),
        time: typeof data.time === 'string' ? data.time : formatTimeAMPM(new Date()),
        exercises: Array.isArray(data.exercises) ? data.exercises : [],
        note: typeof data.note === 'string' ? data.note : '',
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, draftPath);
  }

  // 3. Load stats
  let stats = createEmptyStats();
  const statsPath = `users/${uid}/state/stats`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'state', 'stats'));
    if (snap.exists()) {
      const data = snap.data();
      stats = {
        totalWorkoutsLogged:
          typeof data.totalWorkoutsLogged === 'number' ? data.totalWorkoutsLogged : 0,
        exerciseStats: data.exerciseStats || {},
        weekdayMuscleCounts: data.weekdayMuscleCounts || {},
        weekdayExerciseCounts: data.weekdayExerciseCounts || {},
        personalRecords: data.personalRecords || {},
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, statsPath);
  }

  // 4. Load schedule
  let schedule: WeeklySchedule | null = null;
  const schedulePath = `users/${uid}/state/schedule`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'state', 'schedule'));
    if (snap.exists()) {
      const data = snap.data();
      if (data.days && typeof data.days === 'object') {
        const parsed: WeeklySchedule = {};
        for (const [k, v] of Object.entries(data.days)) {
          const dayNum = Number(k);
          if (!Number.isNaN(dayNum) && v && typeof v === 'object') {
            const dayObj = v as {
              isRestDay?: boolean;
              muscles?: unknown[];
              exercisesByMuscle?: unknown;
            };
            const muscles = Array.isArray(dayObj.muscles) ? (dayObj.muscles as never[]) : [];
            const exercisesByMuscle: Record<string, string[]> = {};
            if (dayObj.exercisesByMuscle && typeof dayObj.exercisesByMuscle === 'object') {
              for (const [mKey, ids] of Object.entries(
                dayObj.exercisesByMuscle as Record<string, unknown>
              )) {
                if (Array.isArray(ids)) {
                  const cleanIds = ids
                    .filter((id): id is string => typeof id === 'string')
                    .slice(0, 60);
                  if (cleanIds.length > 0) {
                    exercisesByMuscle[mKey] = cleanIds;
                  }
                }
              }
            }
            parsed[dayNum] = {
              isRestDay: Boolean(dayObj.isRestDay),
              muscles,
              ...(Object.keys(exercisesByMuscle).length > 0
                ? { exercisesByMuscle: exercisesByMuscle as never }
                : {}),
            };
          }
        }
        if (Object.keys(parsed).length > 0) {
          schedule = parsed;
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, schedulePath);
  }

  // 5. Load settings
  let settings: UserSettings = { ...DEFAULT_SETTINGS };
  const settingsPath = `users/${uid}/state/settings`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'state', 'settings'));
    if (snap.exists()) {
      const data = snap.data();
      settings = {
        unit: data.unit === 'lb' ? 'lb' : 'kg',
        showIntensity: typeof data.showIntensity === 'boolean' ? data.showIntensity : true,
        darkMode: typeof data.darkMode === 'boolean' ? data.darkMode : false,
        restSeconds: typeof data.restSeconds === 'number' ? data.restSeconds : 90,
        pinnedExerciseIds: Array.isArray(data.pinnedExerciseIds) ? data.pinnedExerciseIds : [],
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, settingsPath);
  }

  // 6. Load custom exercises
  const customExercises: Exercise[] = [];
  const customPath = `users/${uid}/customExercises`;
  try {
    const q = query(collection(db, 'users', uid, 'customExercises'), where('userId', '==', uid));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const data = d.data();
      customExercises.push({
        id: String(data.id || d.id),
        name: String(data.name || ''),
        primaryMuscle: data.primaryMuscle,
        equipment: String(data.equipment || 'Other'),
        popularityRank: 120,
        isCustom: true,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, customPath);
  }

  return { workouts, draft, stats, schedule, settings, customExercises, purgedCount };
}

export async function saveCloudDraft(uid: string, draft: DraftWorkout): Promise<void> {
  const path = `users/${uid}/state/draft`;
  try {
    await setDoc(doc(db, 'users', uid, 'state', 'draft'), {
      userId: uid,
      date: draft.date,
      time: draft.time || formatTimeAMPM(new Date()),
      exercises: sanitizeLoggedExercises(draft.exercises),
      note: draft.note.slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudWorkout(uid: string, workout: WorkoutLog): Promise<void> {
  const path = `users/${uid}/workouts/${workout.id}`;
  const expireMs = Date.now() + RANKING_CONFIG.workoutExpiryDays * 24 * 60 * 60 * 1000;
  try {
    const payload: Record<string, unknown> = {
      id: workout.id,
      userId: uid,
      date: workout.date,
      time: workout.time || formatTimeAMPM(new Date()),
      exercises: sanitizeLoggedExercises(workout.exercises),
      note: workout.note.slice(0, 1000),
      uploadedAt: serverTimestamp(),
      expireAt: Timestamp.fromMillis(expireMs),
    };
    if (
      typeof workout.durationSeconds === 'number' &&
      !Number.isNaN(workout.durationSeconds) &&
      workout.durationSeconds > 0
    ) {
      payload.durationSeconds = Math.min(86400, Math.round(workout.durationSeconds));
    }
    await setDoc(doc(db, 'users', uid, 'workouts', workout.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudWorkout(uid: string, workoutId: string): Promise<void> {
  const path = `users/${uid}/workouts/${workoutId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'workouts', workoutId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudStats(uid: string, stats: UserStats): Promise<void> {
  const path = `users/${uid}/state/stats`;
  try {
    await setDoc(doc(db, 'users', uid, 'state', 'stats'), {
      userId: uid,
      totalWorkoutsLogged: stats.totalWorkoutsLogged,
      exerciseStats: stats.exerciseStats,
      weekdayMuscleCounts: stats.weekdayMuscleCounts,
      weekdayExerciseCounts: stats.weekdayExerciseCounts,
      personalRecords: stats.personalRecords,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudSchedule(
  uid: string,
  schedule: WeeklySchedule | null
): Promise<void> {
  const path = `users/${uid}/state/schedule`;
  try {
    if (!schedule) {
      await deleteDoc(doc(db, 'users', uid, 'state', 'schedule'));
      return;
    }
    const daysPayload: Record<
      string,
      { isRestDay: boolean; muscles: string[]; exercisesByMuscle?: Record<string, string[]> }
    > = {};
    for (let d = 0; d < 7; d++) {
      const entry = schedule[d];
      if (entry) {
        const cleanExercisesByMuscle: Record<string, string[]> = {};
        if (!entry.isRestDay && entry.exercisesByMuscle) {
          for (const muscle of entry.muscles) {
            const ids = entry.exercisesByMuscle[muscle];
            if (Array.isArray(ids) && ids.length > 0) {
              cleanExercisesByMuscle[muscle] = ids.slice(0, 60);
            }
          }
        }
        daysPayload[String(d)] = {
          isRestDay: Boolean(entry.isRestDay),
          muscles: entry.muscles,
          ...(Object.keys(cleanExercisesByMuscle).length > 0
            ? { exercisesByMuscle: cleanExercisesByMuscle }
            : {}),
        };
      }
    }
    await setDoc(doc(db, 'users', uid, 'state', 'schedule'), {
      userId: uid,
      days: daysPayload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudSettings(uid: string, settings: UserSettings): Promise<void> {
  const path = `users/${uid}/state/settings`;
  try {
    await setDoc(doc(db, 'users', uid, 'state', 'settings'), {
      userId: uid,
      unit: settings.unit,
      showIntensity: settings.showIntensity,
      darkMode: settings.darkMode,
      restSeconds: Math.max(10, Math.min(600, Math.round(settings.restSeconds))),
      pinnedExerciseIds: settings.pinnedExerciseIds.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudCustomExercise(uid: string, exercise: Exercise): Promise<void> {
  const path = `users/${uid}/customExercises/${exercise.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'customExercises', exercise.id), {
      id: exercise.id,
      userId: uid,
      name: exercise.name.slice(0, 80),
      primaryMuscle: exercise.primaryMuscle,
      equipment: exercise.equipment.slice(0, 40),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudCustomExercise(uid: string, exerciseId: string): Promise<void> {
  const path = `users/${uid}/customExercises/${exerciseId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customExercises', exerciseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllCloudUserData(uid: string): Promise<void> {
  try {
    const workoutsQ = query(collection(db, 'users', uid, 'workouts'), where('userId', '==', uid));
    const workoutsSnap = await getDocs(workoutsQ);
    await Promise.all(workoutsSnap.docs.map((d) => deleteDoc(d.ref)));

    const customQ = query(
      collection(db, 'users', uid, 'customExercises'),
      where('userId', '==', uid)
    );
    const customSnap = await getDocs(customQ);
    await Promise.all(customSnap.docs.map((d) => deleteDoc(d.ref)));

    await Promise.all([
      deleteDoc(doc(db, 'users', uid, 'state', 'draft')).catch(() => {}),
      deleteDoc(doc(db, 'users', uid, 'state', 'stats')).catch(() => {}),
      deleteDoc(doc(db, 'users', uid, 'state', 'schedule')).catch(() => {}),
      deleteDoc(doc(db, 'users', uid, 'state', 'settings')).catch(() => {}),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Dumbbell,
  History as HistoryIcon,
  Settings as SettingsIcon,
  Trophy,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ClockTimerButton,
  type RestTimerControl,
  type WorkoutTimerControl,
} from './components/ClockTimerButton';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CustomExerciseModal } from './components/CustomExerciseModal';
import { DraftScreen } from './components/DraftScreen';
import { ExerciseModal } from './components/ExerciseModal';
import { HistoryScreen } from './components/HistoryScreen';
import { HomeScreen } from './components/HomeScreen';
import { LandingPage } from './components/LandingPage';
import { LoginScreen } from './components/LoginScreen';
import { OverlayProvider, useHasActiveOverlay } from './components/OverlayContext';
import { ScheduleScreen } from './components/ScheduleScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { SEED_EXERCISES } from './data/exercises';
import { auth, googleProvider } from './lib/firebase';
import {
  createEmptyDraft,
  DEFAULT_SETTINGS,
  deleteAllCloudUserData,
  deleteCloudCustomExercise,
  deleteCloudWorkout,
  loadUserCloudState,
  sanitizeLoggedExercises,
  saveCloudCustomExercise,
  saveCloudDraft,
  saveCloudSchedule,
  saveCloudSettings,
  saveCloudStats,
  saveCloudWorkout,
} from './lib/firestoreStore';
import type {
  AppScreen,
  DetectedPR,
  DraftWorkout,
  Exercise,
  LoggedExercise,
  UserSettings,
  UserStats,
  WeeklySchedule,
  WorkoutLog,
  WorkoutSet,
} from './types';
import {
  compareWorkoutsDesc,
  createEmptyStats,
  formatDateISO,
  formatTimeAMPM,
  RANKING_CONFIG,
  rankExercises,
  updateStatsForWorkout,
} from './utils/ranking';
import {
  type AppRoute,
  HASH_APP,
  HASH_LANDING,
  isExplicitLandingHash,
  parseRouteFromLocation,
  readStoredSessionMode,
  resolveInitialRoute,
  writeStoredSessionMode,
} from './utils/routing';
import {
  computeElapsedSeconds,
  computeRemainingSeconds,
  isDraftEmpty,
  syncDraftWithCurrentDateTime,
} from './utils/timers';

function formatCloudErrorMessage(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.toLowerCase().includes('offline')) {
        return 'Could not reach cloud storage because the connection timed out or is offline. Please check your connection and tap Retry sync.';
      }
      return parsed.error;
    }
  } catch {
    // Plain-text error message
  }
  if (raw.toLowerCase().includes('offline')) {
    return 'Could not reach cloud storage because the connection timed out or is offline. Please check your connection and tap Retry sync.';
  }
  return raw;
}

export default function App() {
  return (
    <OverlayProvider>
      <AppInner />
    </OverlayProvider>
  );
}

function AppInner() {
  const hasActiveOverlay = useHasActiveOverlay();
  const manualLandingRef = useRef(false);
  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window !== 'undefined') {
      return resolveInitialRoute({
        hash: window.location.hash,
        search: window.location.search,
        sessionMode: readStoredSessionMode(),
      }).route;
    }
    return 'landing';
  });
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return resolveInitialRoute({
        hash: window.location.hash,
        search: window.location.search,
        sessionMode: readStoredSessionMode(),
      }).restoreGuest;
    }
    return false;
  });
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const [screen, setScreen] = useState<AppScreen>('log');
  const [workouts, setWorkouts] = useState<WorkoutLog[]>([]);
  const [draft, setDraft] = useState<DraftWorkout>(() => createEmptyDraft());
  const [isManualDateTime, setIsManualDateTime] = useState(false);
  const [stats, setStats] = useState<UserStats>(() => createEmptyStats());
  const [schedule, setSchedule] = useState<WeeklySchedule | null>(null);
  const [settings, setSettings] = useState<UserSettings>(() => ({ ...DEFAULT_SETTINGS }));
  const [customExercises, setCustomExercises] = useState<Exercise[]>([]);

  // Dual timer state (hoisted so timers persist across screens & stop on upload)
  const initialRestSec = Math.max(60, Math.min(600, DEFAULT_SETTINGS.restSeconds));
  const [restDuration, setRestDuration] = useState(initialRestSec);
  const [restPausedRemaining, setRestPausedRemaining] = useState(initialRestSec);
  const [restEndAtMs, setRestEndAtMs] = useState<number | null>(null);
  const [restRunning, setRestRunning] = useState(false);
  const [restFinished, setRestFinished] = useState(false);

  const [workoutAccumulatedMs, setWorkoutAccumulatedMs] = useState(0);
  const [workoutStartedAtMs, setWorkoutStartedAtMs] = useState<number | null>(null);
  const [workoutRunning, setWorkoutRunning] = useState(false);
  const [timerNowMs, setTimerNowMs] = useState(() => Date.now());

  // Modals & transient UI state
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);
  const [editingDraftIndex, setEditingDraftIndex] = useState<number | null>(null);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Guest draft carryover prompt after signing in
  const [carryoverDraft, setCarryoverDraft] = useState<DraftWorkout | null>(null);

  // Notifications: PR celebration, Delete Undo toast, status banner
  const [prCelebration, setPrCelebration] = useState<DetectedPR[] | null>(null);
  const [undoWorkout, setUndoWorkout] = useState<WorkoutLog | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Sync rest timer default duration from settings when idle
  useEffect(() => {
    if (!restRunning && !restFinished) {
      const next = Math.max(60, Math.min(600, settings.restSeconds));
      setRestDuration(next);
      setRestPausedRemaining(next);
    }
  }, [settings.restSeconds, restRunning, restFinished]);

  // Real-time 1s clock tick for timers and live current date/time on non-backdated drafts
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = new Date();
      const nowMs = now.getTime();
      if (restRunning || workoutRunning) {
        setTimerNowMs(nowMs);
      }
      if (restRunning && restEndAtMs !== null && nowMs >= restEndAtMs) {
        setRestRunning(false);
        setRestEndAtMs(null);
        setRestPausedRemaining(0);
        setRestFinished(true);
      }
      setDraft((prev) => syncDraftWithCurrentDateTime(prev, now, isManualDateTime));
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning, restEndAtMs, workoutRunning, isManualDateTime]);

  // Normalize bare root URL to #/app when a returning user skips straight into the app
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const normalizedHash = window.location.hash.trim().toLowerCase();
    if (route === 'app' && (normalizedHash === '' || normalizedHash === '#')) {
      const url = new URL(window.location.href);
      url.hash = HASH_APP;
      window.history.replaceState(null, '', url.toString());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep route synced with browser hash & Back/Forward navigation
  useEffect(() => {
    const syncFromLocation = () => {
      setRoute(parseRouteFromLocation(window.location.hash, window.location.search));
    };
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, []);

  const handleEnterApp = useCallback(() => {
    manualLandingRef.current = false;
    if (typeof window !== 'undefined') {
      if (window.location.hash !== HASH_APP) {
        window.location.hash = HASH_APP;
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setRoute('app');
  }, []);

  const handleBackToLanding = useCallback(() => {
    manualLandingRef.current = true;
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('autostart')) {
        url.searchParams.delete('autostart');
        url.hash = HASH_LANDING;
        window.history.replaceState(null, '', url.toString());
      } else if (window.location.hash !== HASH_LANDING) {
        window.location.hash = HASH_LANDING;
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setRoute('landing');
  }, []);

  const handleSelectScreen = useCallback(
    (nextScreen: AppScreen) => {
      const sameScreen = nextScreen === screen;
      setScreen(nextScreen);
      if (typeof window !== 'undefined') {
        const reduced =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({
          top: 0,
          behavior: !reduced && sameScreen ? 'smooth' : ('instant' as ScrollBehavior),
        });
      }
    },
    [screen]
  );

  // Always keep dark mode active for the monochrome obsidian aesthetic
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, [route, settings.darkMode]);

  // Auto-clear status toast
  useEffect(() => {
    if (!statusMessage) return;
    const t = window.setTimeout(() => setStatusMessage(null), 5000);
    return () => window.clearTimeout(t);
  }, [statusMessage]);

  // Auto-clear Undo toast after 8s
  useEffect(() => {
    if (!undoWorkout) return;
    const t = window.setTimeout(() => setUndoWorkout(null), 8000);
    return () => window.clearTimeout(t);
  }, [undoWorkout]);

  const syncUserCloudState = useCallback(async (firebaseUser: User) => {
    setIsLoadingCloud(true);
    setCloudError(null);
    try {
      const loaded = await loadUserCloudState(firebaseUser);
      setWorkouts(loaded.workouts);
      setStats(loaded.stats);
      setSchedule(loaded.schedule);
      setSettings(loaded.settings);
      setCustomExercises(loaded.customExercises);

      // Check if user had a guest draft before signing in
      const normalizedLoadedDraft = isDraftEmpty(loaded.draft)
        ? createEmptyDraft()
        : loaded.draft;
      setDraft((currentLocalDraft) => {
        if (currentLocalDraft.exercises.length > 0 && normalizedLoadedDraft.exercises.length === 0) {
          // Automatically carry over if cloud draft is empty
          saveCloudDraft(firebaseUser.uid, currentLocalDraft).catch(() => {});
          setStatusMessage('Carried over your guest draft to your account.');
          return currentLocalDraft;
        }
        if (currentLocalDraft.exercises.length > 0 && normalizedLoadedDraft.exercises.length > 0) {
          setCarryoverDraft(currentLocalDraft);
        }
        setIsManualDateTime(false);
        return normalizedLoadedDraft;
      });

      if (loaded.purgedCount > 0) {
        setStatusMessage(
          `${loaded.purgedCount} workout${loaded.purgedCount === 1 ? '' : 's'} older than 60 days expired and was removed.`
        );
      }
    } catch (err) {
      setCloudError(
        err instanceof Error ? err.message : 'Could not load your synced cloud data.'
      );
    } finally {
      setIsLoadingCloud(false);
    }
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        setIsGuest(false);
        writeStoredSessionMode('signed_in');
        if (
          typeof window !== 'undefined' &&
          !manualLandingRef.current &&
          !isExplicitLandingHash(window.location.hash) &&
          parseRouteFromLocation(window.location.hash, window.location.search) !== 'app'
        ) {
          const url = new URL(window.location.href);
          url.hash = HASH_APP;
          window.history.replaceState(null, '', url.toString());
          setRoute('app');
          setScreen('log');
        }
        await syncUserCloudState(firebaseUser);
      } else if (readStoredSessionMode() === 'signed_in') {
        writeStoredSessionMode(null);
      }
    });
    return () => unsub();
  }, [syncUserCloudState]);

  // Auto-retry cloud sync if the browser comes back online after an offline error
  useEffect(() => {
    if (!user || !cloudError) return;
    const handleOnline = () => {
      void syncUserCloudState(user);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [user, cloudError, syncUserCloudState]);

  const allExercises = useMemo(
    () => [...SEED_EXERCISES, ...customExercises],
    [customExercises]
  );

  const exerciseLookup = useMemo(
    () => new Map(allExercises.map((e) => [e.id, e])),
    [allExercises]
  );

  const rankedExercises = useMemo(
    () => rankExercises(allExercises, stats, schedule, new Date()),
    [allExercises, stats, schedule]
  );

  const todayWeekday = new Date().getDay();
  const todayScheduleEntry = schedule?.[todayWeekday];
  const todayHasSchedule = Boolean(
    todayScheduleEntry &&
      (todayScheduleEntry.isRestDay || todayScheduleEntry.muscles.length > 0)
  );
  const todayIsRestDay = Boolean(todayScheduleEntry?.isRestDay);
  const todayScheduledMuscles = todayScheduleEntry?.muscles ?? [];

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleContinueGuest = () => {
    setAuthError(null);
    writeStoredSessionMode('guest');
    setIsGuest(true);
    setScreen('log');
  };

  const handleSignOut = async () => {
    writeStoredSessionMode(null);
    await signOut(auth);
    setUser(null);
    setIsGuest(false);
    setWorkouts([]);
    setIsManualDateTime(false);
    setDraft(createEmptyDraft());
    setStats(createEmptyStats());
    setSchedule(null);
    setCustomExercises([]);
    setSettings({ ...DEFAULT_SETTINGS });
    setScreen('log');
  };

  const updateDraft = useCallback(
    (next: DraftWorkout, manualDateTime?: boolean) => {
      if (typeof manualDateTime === 'boolean') {
        setIsManualDateTime(manualDateTime);
      }
      setDraft(next);
      if (user) {
        saveCloudDraft(user.uid, next).catch((err) =>
          setCloudError(err instanceof Error ? err.message : 'Failed to sync draft.')
        );
      }
    },
    [user]
  );

  const handleSyncDraftToNow = useCallback(() => {
    setIsManualDateTime(false);
    const now = new Date();
    updateDraft({
      ...draft,
      date: formatDateISO(now),
      time: formatTimeAMPM(now),
    });
  }, [draft, updateDraft]);

  const handleSaveSetsFromModal = (exerciseId: string, sets: WorkoutSet[]) => {
    if (editingDraftIndex !== null) {
      const nextExercises = draft.exercises.map((item, idx) =>
        idx === editingDraftIndex ? { exerciseId, sets } : item
      );
      updateDraft({ ...draft, exercises: nextExercises });
      setEditingDraftIndex(null);
      setSelectedExercise(null);
      return;
    }

    const existingIdx = draft.exercises.findIndex((e) => e.exerciseId === exerciseId);
    let nextExercises: LoggedExercise[];
    if (existingIdx >= 0) {
      nextExercises = draft.exercises.map((item, idx) =>
        idx === existingIdx ? { exerciseId, sets: [...item.sets, ...sets] } : item
      );
    } else {
      nextExercises = [...draft.exercises, { exerciseId, sets }];
    }
    updateDraft({ ...draft, exercises: nextExercises });
    setSelectedExercise(null);
  };

  const handleUploadWorkout = async () => {
    if (draft.exercises.length === 0) return;
    setIsUploading(true);
    setCloudError(null);
    try {
      const now = new Date();
      const nowMs = now.getTime();
      const finalDurationSeconds = computeElapsedSeconds(
        workoutAccumulatedMs,
        workoutRunning ? workoutStartedAtMs : null,
        nowMs
      );
      const expireAt = new Date(
        nowMs + RANKING_CONFIG.workoutExpiryDays * 24 * 60 * 60 * 1000
      );
      const cleanExercises = sanitizeLoggedExercises(draft.exercises);
      const newWorkout: WorkoutLog = {
        id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId: user?.uid ?? 'guest',
        date: isManualDateTime && draft.date ? draft.date : formatDateISO(now),
        time: isManualDateTime && draft.time ? draft.time : formatTimeAMPM(now),
        ...(finalDurationSeconds > 0 ? { durationSeconds: finalDurationSeconds } : {}),
        exercises: cleanExercises,
        note: draft.note.trim().slice(0, 1000),
        uploadedAt: now.toISOString(),
        expireAt: expireAt.toISOString(),
      };

      const { nextStats, newPrs } = updateStatsForWorkout(
        stats,
        cleanExercises,
        newWorkout.date,
        exerciseLookup
      );

      if (user) {
        await saveCloudWorkout(user.uid, newWorkout);
        await saveCloudStats(user.uid, nextStats);
        const clearedDraft = createEmptyDraft();
        await saveCloudDraft(user.uid, clearedDraft);
        setDraft(clearedDraft);
      } else {
        setDraft(createEmptyDraft());
      }

      // Stop and reset workout duration timer automatically upon upload
      setWorkoutRunning(false);
      setWorkoutStartedAtMs(null);
      setWorkoutAccumulatedMs(0);
      setIsManualDateTime(false);

      setWorkouts((prev) => [newWorkout, ...prev].sort(compareWorkoutsDesc));
      setStats(nextStats);
      if (newPrs.length > 0) {
        setPrCelebration(newPrs);
      } else {
        setStatusMessage('Workout uploaded to History.');
      }
      setScreen('history');
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : 'Failed to upload workout.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteWorkout = async (workout: WorkoutLog) => {
    setWorkouts((prev) => prev.filter((w) => w.id !== workout.id));
    setUndoWorkout(workout);
    if (user) {
      try {
        await deleteCloudWorkout(user.uid, workout.id);
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : 'Failed to delete workout.');
      }
    }
  };

  const handleUndoDelete = async () => {
    if (!undoWorkout) return;
    const restored = undoWorkout;
    setUndoWorkout(null);
    setWorkouts((prev) => [restored, ...prev].sort(compareWorkoutsDesc));
    if (user) {
      try {
        await saveCloudWorkout(user.uid, restored);
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : 'Failed to restore workout.');
      }
    }
  };

  const handleRepeatWorkoutAsDraft = (workout: WorkoutLog) => {
    const now = new Date();
    const nextDraft: DraftWorkout = {
      date: formatDateISO(now),
      time: formatTimeAMPM(now),
      exercises: workout.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        sets: e.sets.map((s) => ({ ...s })),
      })),
      note: workout.note,
    };
    updateDraft(nextDraft, false);
    setScreen('draft');
    setStatusMessage('Loaded workout into your draft.');
  };

  const handleRepeatLastWorkout = () => {
    if (workouts.length === 0) return;
    const sorted = [...workouts].sort(compareWorkoutsDesc);
    handleRepeatWorkoutAsDraft(sorted[0]);
  };

  const handleUpdateSettings = (next: UserSettings) => {
    setSettings(next);
    if (user) {
      saveCloudSettings(user.uid, next).catch((err) =>
        setCloudError(err instanceof Error ? err.message : 'Failed to save settings.')
      );
    }
  };

  const handleTogglePin = (exerciseId: string) => {
    const exists = settings.pinnedExerciseIds.includes(exerciseId);
    const nextPinned = exists
      ? settings.pinnedExerciseIds.filter((id) => id !== exerciseId)
      : [...settings.pinnedExerciseIds, exerciseId];
    handleUpdateSettings({ ...settings, pinnedExerciseIds: nextPinned });
  };

  const handleCreateCustomExercise = (ex: Exercise) => {
    setCustomExercises((prev) => [ex, ...prev]);
    if (user) {
      saveCloudCustomExercise(user.uid, ex).catch((err) =>
        setCloudError(err instanceof Error ? err.message : 'Failed to save custom exercise.')
      );
    }
    setStatusMessage(`Added "${ex.name}" to your exercise library.`);
  };

  const handleDeleteCustomExercise = async (exerciseId: string) => {
    setCustomExercises((prev) => prev.filter((e) => e.id !== exerciseId));
    if (user) {
      await deleteCloudCustomExercise(user.uid, exerciseId);
    }
  };

  const handleSaveSchedule = async (next: WeeklySchedule) => {
    setSchedule(next);
    if (user) {
      await saveCloudSchedule(user.uid, next);
    }
  };

  const handleClearSchedule = async () => {
    setSchedule(null);
    if (user) {
      await saveCloudSchedule(user.uid, null);
    }
    setStatusMessage('Weekly schedule cleared.');
  };

  const handleResetLearnedData = async () => {
    const empty = createEmptyStats();
    setStats(empty);
    if (user) {
      await saveCloudStats(user.uid, empty);
    }
    setStatusMessage('Learned ranking counters reset to popularity order.');
  };

  const handleDeleteAllData = async () => {
    if (user) {
      await deleteAllCloudUserData(user.uid);
    }
    setWorkouts([]);
    setIsManualDateTime(false);
    setDraft(createEmptyDraft());
    setStats(createEmptyStats());
    setSchedule(null);
    setCustomExercises([]);
    setSettings({ ...DEFAULT_SETTINGS });
    setStatusMessage('All Track MaXXXer data deleted.');
  };

  // Landing page is the default view (#/)
  if (route === 'landing') {
    return <LandingPage isSignedIn={Boolean(user)} onEnterApp={handleEnterApp} />;
  }

  // Loading auth gate for app route (#/app)
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center app-monochrome text-[#A0A0A8] text-sm font-medium">
        Loading Track MaXXXer...
      </div>
    );
  }

  // Unauthenticated & not yet entered Guest mode -> Login screen (page 2)
  if (!user && !isGuest) {
    return (
      <LoginScreen
        onGoogleSignIn={handleGoogleSignIn}
        onContinueGuest={handleContinueGuest}
        onBackToLanding={handleBackToLanding}
        isSigningIn={isSigningIn}
        errorMessage={authError}
      />
    );
  }

  const restRemaining = computeRemainingSeconds(
    restRunning ? restEndAtMs : null,
    restPausedRemaining,
    timerNowMs
  );

  const restTimerControl: RestTimerControl = {
    duration: restDuration,
    remaining: restRemaining,
    running: restRunning,
    finished: restFinished,
    onStartPause: () => {
      const now = Date.now();
      setTimerNowMs(now);
      if (restRunning) {
        const left = computeRemainingSeconds(restEndAtMs, restPausedRemaining, now);
        setRestRunning(false);
        setRestEndAtMs(null);
        setRestPausedRemaining(left);
        setRestFinished(false);
        return;
      }
      const startSec = restRemaining <= 0 ? restDuration : restRemaining;
      setRestFinished(false);
      setRestPausedRemaining(startSec);
      setRestEndAtMs(now + startSec * 1000);
      setRestRunning(true);
    },
    onReset: () => {
      setRestRunning(false);
      setRestEndAtMs(null);
      setRestFinished(false);
      setRestPausedRemaining(restDuration);
    },
    onSelectDuration: (nextSec: number) => {
      const clamped = Math.max(60, Math.min(600, nextSec));
      setRestRunning(false);
      setRestEndAtMs(null);
      setRestFinished(false);
      setRestDuration(clamped);
      setRestPausedRemaining(clamped);
    },
    onAdjust: (delta: number) => {
      const now = Date.now();
      setTimerNowMs(now);
      const nextDur = Math.max(30, Math.min(600, restDuration + delta));
      const curLeft = computeRemainingSeconds(
        restRunning ? restEndAtMs : null,
        restPausedRemaining,
        now
      );
      const nextLeft = Math.max(30, Math.min(600, curLeft + delta));
      setRestDuration(nextDur);
      setRestPausedRemaining(nextLeft);
      setRestFinished(false);
      if (restRunning) {
        setRestEndAtMs(now + nextLeft * 1000);
      }
    },
  };

  const workoutElapsedSeconds = computeElapsedSeconds(
    workoutAccumulatedMs,
    workoutRunning ? workoutStartedAtMs : null,
    timerNowMs
  );

  const workoutTimerControl: WorkoutTimerControl = {
    elapsedSeconds: workoutElapsedSeconds,
    running: workoutRunning,
    onStart: () => {
      if (workoutRunning) return;
      const now = Date.now();
      setTimerNowMs(now);
      setWorkoutStartedAtMs(now);
      setWorkoutRunning(true);
    },
    onStop: () => {
      if (!workoutRunning) return;
      const now = Date.now();
      const delta = workoutStartedAtMs !== null ? Math.max(0, now - workoutStartedAtMs) : 0;
      setWorkoutAccumulatedMs((prev) => prev + delta);
      setWorkoutStartedAtMs(null);
      setWorkoutRunning(false);
      setTimerNowMs(now);
    },
    onReset: () => {
      setWorkoutRunning(false);
      setWorkoutStartedAtMs(null);
      setWorkoutAccumulatedMs(0);
    },
  };

  const navItems: { id: AppScreen; label: string; badge?: number; icon: typeof Dumbbell }[] = [
    { id: 'log', label: 'Log', icon: Dumbbell },
    { id: 'draft', label: 'Draft', badge: draft.exercises.length, icon: ClipboardList },
    { id: 'history', label: 'History', icon: HistoryIcon },
    { id: 'schedule', label: 'Schedule', icon: Calendar },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  return (
    <div className="min-h-screen app-monochrome flex flex-col">
      <div
        className={`min-h-screen flex flex-col flex-1 ${
          hasActiveOverlay ? 'app-shell-blurred pointer-events-none select-none' : 'app-shell-focus'
        }`}
        aria-hidden={hasActiveOverlay || undefined}
      >
        {/* Tablet & Desktop 3-Zone Fixed Top Bar (always stays pinned on scroll) */}
        <header className="hidden sm:block fixed top-0 left-0 right-0 z-30 bg-[#121215]/90 backdrop-blur-md border-b border-white/[0.14]">
          <div className="max-w-6xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4 md:gap-8">
            {/* Zone 1: Single wordmark */}
            <button
              type="button"
              onClick={handleBackToLanding}
              className="text-lg md:text-xl font-wordmark uppercase tracking-[0.02em] text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Track Ma<span className="text-[#A0A0A8]">XXX</span>er
            </button>

            {/* Zone 2: Concise single-line nav links */}
            <nav aria-label="Primary navigation" className="flex items-center gap-4 md:gap-6">
              {navItems.map((item) => {
                const active = screen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectScreen(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`min-h-[40px] px-1 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-white text-white'
                        : 'border-transparent text-[#A0A0A8] hover:text-white'
                    }`}
                  >
                    {item.label}
                    {item.badge && item.badge > 0 ? (
                      <span className="ml-1.5 font-mono-num text-xs text-white">
                        {' '}({item.badge})
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: 1 primary action */}
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => handleSelectScreen('draft')}
                className="min-h-[40px] px-4 md:px-5 py-2 btn-primary-pill text-xs font-semibold whitespace-nowrap shrink-0"
              >
                {draft.exercises.length > 0
                  ? `Review Draft (${draft.exercises.length})`
                  : 'Open Draft'}
              </button>
            </div>
          </div>
        </header>
        <div className="hidden sm:block h-16 shrink-0" aria-hidden="true" />

        {/* Mobile non-sticky compact header (respects 15% mobile sticky cap) */}
        <header className="sm:hidden px-4 h-12 flex items-center justify-between gap-2 border-b border-white/[0.14] bg-[#121215]">
          <button
            type="button"
            onClick={handleBackToLanding}
            className="text-lg font-wordmark uppercase tracking-[0.02em] text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Track Ma<span className="text-[#A0A0A8]">XXX</span>er
          </button>
          <ClockTimerButton
            rest={restTimerControl}
            workout={workoutTimerControl}
            variant="mobile-header"
          />
        </header>

        {/* Guest Banner (non-sticky, clear warning + Sign in to save) */}
        {isGuest && !user && (
          <div
            role="region"
            aria-label="Guest mode notice"
            className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-3"
          >
            <div className="rounded-2xl bg-[#121215]/90 border border-[#F87171]/60 shadow-[0_0_16px_rgba(248,113,113,0.22)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-[#A0A0A8]">
              <span>
                <strong className="text-[#F87171]">Guest mode:</strong> Nothing is saved on refresh
                (memory only for this session).
              </span>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="min-h-[34px] px-4 rounded-full bg-[#34D399] text-[#0A0A0B] border border-[#6EE7B7]/60 text-xs font-semibold whitespace-nowrap transition-[background-color,box-shadow,transform] duration-180 hover:bg-[#4ADE80] hover:shadow-[0_0_20px_rgba(52,211,153,0.6)] focus-visible:shadow-[0_0_20px_rgba(52,211,153,0.6)] active:scale-[0.98] cursor-pointer"
              >
                Sign in to save
              </button>
            </div>
          </div>
        )}

        {/* Cloud Loading / Error Notices */}
        {isLoadingCloud && (
          <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4">
            <div className="glass-card px-4 py-3 text-xs text-[#A0A0A8]">
              Syncing your workouts and learned ranking...
            </div>
          </div>
        )}

        {cloudError && (
          <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4">
            <div
              role="alert"
              className="rounded-2xl bg-[#F87171]/12 border border-[#F87171]/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#F87171]"
            >
              <span className="flex-1 min-w-[200px]">{formatCloudErrorMessage(cloudError)}</span>
              <div className="flex items-center gap-2 shrink-0">
                {user && (
                  <button
                    type="button"
                    disabled={isLoadingCloud}
                    onClick={() => void syncUserCloudState(user)}
                    className="min-h-[32px] px-3.5 btn-danger-solid text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
                  >
                    {isLoadingCloud ? 'Retrying...' : 'Retry sync'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCloudError(null)}
                  aria-label="Dismiss error"
                  className="p-1.5 rounded-lg hover:bg-[#F87171]/20 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PR Celebration Banner */}
        {prCelebration && prCelebration.length > 0 && (
          <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4">
            <div
              role="status"
              className="glass-card border-[#34D399]/35 p-4 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <Trophy
                  className="w-5 h-5 text-[#34D399] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <div className="text-sm font-bold text-white">
                    New Personal Record{prCelebration.length > 1 ? 's' : ''}!
                  </div>
                  <ul className="text-xs text-[#A0A0A8] space-y-0.5">
                    {prCelebration.map((pr, idx) => (
                      <li key={idx}>
                        {pr.exerciseName}:{' '}
                        <span className="font-mono-num font-bold text-[#34D399]">
                          {pr.value} {pr.type === 'reps' ? 'reps' : settings.unit}
                        </span>{' '}
                        ({pr.type === 'weight' ? 'heaviest weight' : pr.type === 'volume' ? 'best set volume' : 'most reps'})
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPrCelebration(null)}
                aria-label="Dismiss personal record celebration"
                className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center btn-secondary-glass"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main
          className={`flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 ${
            screen === 'log' && draft.exercises.length > 0 ? 'pb-32 sm:pb-10' : 'pb-24 sm:pb-10'
          }`}
        >
        {screen === 'log' && (
          <HomeScreen
            rankedExercises={rankedExercises}
            draft={draft}
            pinnedIds={settings.pinnedExerciseIds}
            todayHasSchedule={todayHasSchedule}
            todayIsRestDay={todayIsRestDay}
            todayScheduledMuscles={todayScheduledMuscles}
            todayScheduledExercisesByMuscle={todayScheduleEntry?.exercisesByMuscle}
            restTimer={restTimerControl}
            workoutTimer={workoutTimerControl}
            onSelectExercise={(ex) => {
              setEditingDraftIndex(null);
              setSelectedExercise(ex);
            }}
            onTogglePin={handleTogglePin}
            onOpenCustomExercise={() => setCustomModalOpen(true)}
            onGoToDraft={() => handleSelectScreen('draft')}
          />
        )}

        {screen === 'draft' && (
          <DraftScreen
            draft={draft}
            exerciseLookup={exerciseLookup}
            unit={settings.unit}
            workouts={workouts}
            isUploading={isUploading}
            isManualDateTime={isManualDateTime}
            workoutDurationSeconds={workoutElapsedSeconds}
            onUpdateDraft={updateDraft}
            onSyncNow={handleSyncDraftToNow}
            onEditExercise={(index, item) => {
              const ex = exerciseLookup.get(item.exerciseId);
              if (ex) {
                setEditingDraftIndex(index);
                setSelectedExercise(ex);
              }
            }}
            onAddMoreExercises={() => handleSelectScreen('log')}
            onRepeatLastWorkout={handleRepeatLastWorkout}
            onDiscardDraft={() => updateDraft(createEmptyDraft(), false)}
            onUploadWorkout={handleUploadWorkout}
          />
        )}

        {screen === 'history' && (
          <HistoryScreen
            workouts={workouts}
            exerciseLookup={exerciseLookup}
            unit={settings.unit}
            isGuest={isGuest && !user}
            onDeleteWorkout={handleDeleteWorkout}
            onRepeatAsDraft={handleRepeatWorkoutAsDraft}
            onGoToLog={() => handleSelectScreen('log')}
          />
        )}

        {screen === 'schedule' && (
          <ScheduleScreen
            schedule={schedule}
            userStats={stats}
            exercises={rankedExercises}
            pinnedIds={settings.pinnedExerciseIds}
            onSaveSchedule={handleSaveSchedule}
            onClearSchedule={handleClearSchedule}
          />
        )}

        {screen === 'settings' && (
          <SettingsScreen
            user={user}
            isGuest={isGuest}
            settings={settings}
            customExercises={customExercises}
            onUpdateSettings={handleUpdateSettings}
            onOpenCustomExercise={() => setCustomModalOpen(true)}
            onDeleteCustomExercise={handleDeleteCustomExercise}
            onGoogleSignIn={handleGoogleSignIn}
            onSignOut={handleSignOut}
            onResetLearnedData={handleResetLearnedData}
            onDeleteAllData={handleDeleteAllData}
          />
        )}
      </main>

        <footer className="hidden sm:block border-t border-white/[0.12] bg-[#121215]/70 py-4 px-6">
          <div className="max-w-6xl mx-auto flex items-center justify-between text-xs text-[#6E6E77]">
            <span>Track MaXXXer</span>
            {screen === 'settings' && (
              <span className="text-[11px] text-[#6E6E77] select-none">Made by Birsoumya</span>
            )}
          </div>
        </footer>

        {/* Mobile Sticky Draft Bar (44px, shown on Log when draft has items) */}
        {screen === 'log' && draft.exercises.length > 0 && (
          <div className="sm:hidden fixed bottom-14 left-0 right-0 z-30 h-11 px-4 bg-[#121215]/95 backdrop-blur-md border-t border-white/[0.16] text-white flex items-center justify-between gap-3">
            <span className="text-xs font-semibold font-mono-num">
              {draft.exercises.length} exercise{draft.exercises.length === 1 ? '' : 's'} in draft
            </span>
            <button
              type="button"
              onClick={() => handleSelectScreen('draft')}
              className="min-h-[34px] px-4 btn-primary-pill text-xs font-bold whitespace-nowrap"
            >
              Review draft
            </button>
          </div>
        )}

        {/* Mobile Fixed Bottom Navigation (56px, total sticky <= 100px < 15% of 844px) */}
        <nav
          aria-label="Mobile navigation"
          className="sm:hidden fixed bottom-0 left-0 right-0 z-40 h-14 pb-safe bg-[#121215]/95 backdrop-blur-md border-t border-white/[0.14] grid grid-cols-5 items-center"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectScreen(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`h-full flex flex-col items-center justify-center gap-0.5 relative cursor-pointer transition-colors ${
                  active ? 'text-white' : 'text-[#6E6E77] hover:text-[#A0A0A8]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  {item.badge && item.badge > 0 ? (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-white text-[#0A0A0B] text-[10px] font-mono-num font-bold flex items-center justify-center">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Undo Delete Toast */}
        {undoWorkout && (
          <div
            role="status"
            className="fixed bottom-20 sm:bottom-16 right-4 left-4 sm:left-auto sm:w-80 z-50 rounded-2xl glass-popup text-white p-3.5 flex items-center justify-between gap-3"
          >
            <span className="text-xs font-medium text-[#A0A0A8]">
              Workout (<strong className="text-white">{undoWorkout.date}</strong>) deleted.
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleUndoDelete}
                className="min-h-[36px] px-3.5 btn-primary-pill text-xs font-bold"
              >
                Undo
              </button>
              <button
                type="button"
                onClick={() => setUndoWorkout(null)}
                aria-label="Dismiss undo notification"
                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center btn-secondary-glass"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* General Status Toast */}
        {statusMessage && !undoWorkout && (
          <div
            role="status"
            className="fixed bottom-20 sm:bottom-16 right-4 left-4 sm:left-auto sm:max-w-sm z-40 rounded-2xl glass-popup text-white px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" />
              <span>{statusMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              aria-label="Dismiss message"
              className="p-1.5 rounded-lg text-[#A0A0A8] hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Exercise Log / Progress Modal */}
      <ExerciseModal
        exercise={selectedExercise}
        workouts={workouts}
        unit={settings.unit}
        defaultShowIntensity={settings.showIntensity}
        isGuest={isGuest && !user}
        personalRecord={
          selectedExercise ? stats.personalRecords[selectedExercise.id] : undefined
        }
        initialSets={
          editingDraftIndex !== null ? draft.exercises[editingDraftIndex]?.sets : undefined
        }
        isEditingDraft={editingDraftIndex !== null}
        onClose={() => {
          setSelectedExercise(null);
          setEditingDraftIndex(null);
        }}
        onSaveSets={handleSaveSetsFromModal}
      />

      {/* Custom Exercise Modal */}
      <CustomExerciseModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onCreate={handleCreateCustomExercise}
      />

      {/* Guest Draft Carryover Prompt when both guest draft and cloud draft exist */}
      <ConfirmDialog
        open={Boolean(carryoverDraft)}
        title="Carry over your guest draft?"
        description={`You had ${carryoverDraft?.exercises.length ?? 0} exercise(s) in your guest draft before signing in. Do you want to replace your cloud draft with your guest draft?`}
        confirmLabel="Carry over guest draft"
        cancelLabel="Keep cloud draft"
        onCancel={() => setCarryoverDraft(null)}
        onConfirm={() => {
          if (carryoverDraft) {
            updateDraft(carryoverDraft);
            setStatusMessage('Guest draft carried over to your account.');
          }
          setCarryoverDraft(null);
        }}
      />
    </div>
  );
}

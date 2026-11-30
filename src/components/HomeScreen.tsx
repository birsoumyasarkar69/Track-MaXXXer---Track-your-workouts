import { Check, ChevronDown, Plus, Search, Star, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ALL_MUSCLES, type DraftWorkout, type Exercise, type MuscleGroup, type RankedExercise } from '../types';
import { fuzzyMatchExercise, WEEKDAY_NAMES } from '../utils/ranking';
import {
  ClockTimerButton,
  type RestTimerControl,
  type WorkoutTimerControl,
} from './ClockTimerButton';
import { useOverlayBlur } from './OverlayContext';

interface HomeScreenProps {
  rankedExercises: RankedExercise[];
  draft: DraftWorkout;
  pinnedIds: string[];
  todayHasSchedule: boolean;
  todayIsRestDay: boolean;
  todayScheduledMuscles: MuscleGroup[];
  todayScheduledExercisesByMuscle?: Partial<Record<MuscleGroup, string[]>>;
  restTimer: RestTimerControl;
  workoutTimer: WorkoutTimerControl;
  onSelectExercise: (exercise: Exercise) => void;
  onTogglePin: (exerciseId: string) => void;
  onOpenCustomExercise: () => void;
  onGoToDraft: () => void;
}

export function HomeScreen({
  rankedExercises,
  draft,
  pinnedIds,
  todayHasSchedule,
  todayIsRestDay,
  todayScheduledMuscles,
  todayScheduledExercisesByMuscle,
  restTimer,
  workoutTimer,
  onSelectExercise,
  onTogglePin,
  onOpenCustomExercise,
  onGoToDraft,
}: HomeScreenProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | 'all'>('all');
  const [muscleModalOpen, setMuscleModalOpen] = useState(false);
  const [pinnedModalOpen, setPinnedModalOpen] = useState(false);
  const [activeProgramMuscle, setActiveProgramMuscle] = useState<MuscleGroup | null>(null);

  useOverlayBlur(muscleModalOpen || pinnedModalOpen || activeProgramMuscle !== null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!muscleModalOpen && !pinnedModalOpen && !activeProgramMuscle) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMuscleModalOpen(false);
        setPinnedModalOpen(false);
        setActiveProgramMuscle(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [muscleModalOpen, pinnedModalOpen, activeProgramMuscle]);

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);
  const draftExerciseIds = useMemo(
    () => new Set(draft.exercises.map((e) => e.exerciseId)),
    [draft.exercises]
  );

  const pinnedExercises = useMemo(
    () => rankedExercises.filter((ex) => pinnedSet.has(ex.id)),
    [rankedExercises, pinnedSet]
  );

  // Keep ranked score order while filtering!
  const filteredExercises = useMemo(() => {
    return rankedExercises.filter((ex) => {
      if (muscleFilter !== 'all' && ex.primaryMuscle !== muscleFilter) return false;
      if (debouncedQuery && !fuzzyMatchExercise(debouncedQuery, ex)) return false;
      return true;
    });
  }, [rankedExercises, muscleFilter, debouncedQuery]);

  const activeProgramCustomCount = activeProgramMuscle
    ? todayScheduledExercisesByMuscle?.[activeProgramMuscle]?.length ?? 0
    : 0;

  const activeProgramExercises = useMemo(() => {
    if (!activeProgramMuscle) return [];
    const scheduledIds = todayScheduledExercisesByMuscle?.[activeProgramMuscle] ?? [];
    if (scheduledIds.length > 0) {
      const idSet = new Set(scheduledIds);
      return rankedExercises.filter((ex) => idSet.has(ex.id));
    }
    return rankedExercises.filter((ex) => ex.primaryMuscle === activeProgramMuscle);
  }, [activeProgramMuscle, todayScheduledExercisesByMuscle, rankedExercises]);

  const todayName = WEEKDAY_NAMES[new Date().getDay()];

  const renderExerciseRow = (
    ex: RankedExercise,
    sectionKey: string,
    afterSelect?: () => void
  ) => {
    const isPinned = pinnedSet.has(ex.id);
    const inDraft = draftExerciseIds.has(ex.id);
    return (
      <div
        key={`${sectionKey}-${ex.id}`}
        className="flex items-center justify-between gap-3 px-4 border-b border-white/[0.08] last:border-b-0 hover:bg-white/[0.05] transition-colors"
      >
        <button
          type="button"
          onClick={() => {
            afterSelect?.();
            onSelectExercise(ex);
          }}
          className="flex-1 min-w-0 min-h-[60px] py-3 text-left flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-sm sm:text-[15px] font-bold tracking-tight text-white truncate">
                {ex.name}
              </span>
              {inDraft && (
                <span className="text-[11px] font-semibold text-[#34D399] shrink-0">
                  In draft
                </span>
              )}
            </div>
            <div className="text-xs text-[#A0A0A8] truncate capitalize">
              <span>{ex.primaryMuscle}</span>
              <span aria-hidden="true" className="text-[#6E6E77]"> · </span>
              <span>{ex.equipment}</span>
              <span aria-hidden="true" className="text-[#6E6E77]"> · </span>
              <span className="text-white/85 font-medium normal-case">
                {ex.reasonTag}
              </span>
            </div>
          </div>
          <span className="text-xs font-mono-num text-[#6E6E77] shrink-0 hidden sm:inline">
            #{ex.popularityRank}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onTogglePin(ex.id)}
          aria-label={isPinned ? `Unpin ${ex.name}` : `Pin ${ex.name}`}
          aria-pressed={isPinned}
          className={`group min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-all duration-180 shrink-0 cursor-pointer border ${
            isPinned
              ? 'bg-amber-400/12 border-amber-400/70 text-amber-400 hover:bg-amber-400/20 hover:border-amber-300 hover:shadow-[0_0_16px_rgba(251,191,36,0.45)] focus-visible:shadow-[0_0_16px_rgba(251,191,36,0.45)]'
              : 'bg-white/[0.04] border-white/35 text-white/85 hover:bg-white/[0.12] hover:border-white/85 hover:text-white hover:shadow-[0_0_14px_rgba(255,255,255,0.4)] focus-visible:shadow-[0_0_14px_rgba(255,255,255,0.4)]'
          }`}
        >
          <Star
            className={`w-4 h-4 transition-all duration-180 ${
              isPinned
                ? 'fill-amber-400 text-amber-400 group-hover:drop-shadow-[0_0_8px_rgba(251,191,36,0.85)]'
                : 'text-white/85 group-hover:text-white group-hover:drop-shadow-[0_0_8px_rgba(255,255,255,0.85)]'
            }`}
            aria-hidden="true"
          />
        </button>
      </div>
    );
  };

  return (
    <div className="w-full min-w-0 grid lg:grid-cols-12 gap-6 items-start">
      {/* Main Exercise Picker Column */}
      <div className="lg:col-span-8 min-w-0 w-full space-y-4">
        {/* Search & Filters */}
        <div className="glass-card glass-card-interactive p-4 space-y-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#6E6E77] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search exercises"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search 200+ exercises..."
              className={`w-full min-h-[46px] pl-10 rounded-xl glass-input text-sm ${
                searchInput ? 'pr-11' : 'pr-4'
              }`}
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedQuery('');
                }}
                aria-label="Clear search"
                className="min-h-[40px] min-w-[40px] absolute right-1 top-1/2 -translate-y-1/2 rounded-lg flex items-center justify-center text-[#A0A0A8] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
            <div className="col-span-2 sm:w-auto grid grid-cols-2 sm:flex items-center gap-1 p-1 rounded-xl bg-white/[0.06] border border-white/[0.14]">
              <button
                type="button"
                onClick={() => setPinnedModalOpen(false)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap text-center cursor-pointer ${
                  !pinnedModalOpen
                    ? 'bg-white text-[#0A0A0B] shadow-xs'
                    : 'text-[#A0A0A8] hover:text-white'
                }`}
              >
                All ({rankedExercises.length})
              </button>
              <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={pinnedModalOpen}
                onClick={() => setPinnedModalOpen(true)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap text-center cursor-pointer ${
                  pinnedModalOpen
                    ? 'bg-white text-[#0A0A0B] shadow-xs'
                    : 'text-[#A0A0A8] hover:text-white'
                }`}
              >
                Pinned ({pinnedExercises.length})
              </button>
            </div>

            <button
              type="button"
              aria-label="Filter by muscle group"
              aria-haspopup="dialog"
              aria-expanded={muscleModalOpen}
              onClick={() => setMuscleModalOpen(true)}
              className="w-full sm:w-auto min-w-0 min-h-[40px] px-3 rounded-xl glass-input text-xs font-medium capitalize flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="truncate">
                {muscleFilter === 'all' ? 'All muscles' : muscleFilter}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#A0A0A8] shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenCustomExercise}
              className="w-full sm:w-auto sm:ml-auto min-h-[40px] px-3.5 rounded-xl btn-secondary-glass text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Custom exercise</span>
            </button>
          </div>
        </div>

        {/* Tablet (sm to <lg) clock trigger in right corner */}
        <div className="hidden sm:flex lg:hidden justify-end">
          <ClockTimerButton rest={restTimer} workout={workoutTimer} variant="desktop-corner" />
        </div>

        {/* Today's schedule notice if rest day */}
        {todayHasSchedule && todayIsRestDay && !debouncedQuery && (
          <div className="glass-card px-4 py-3 text-xs text-[#A0A0A8]">
            {todayName} is marked as a <strong className="text-white">Rest day</strong> in your
            optional schedule. Full exercise list is available below.
          </div>
        )}

        {/* Today's Program (mobile/tablet only, compact buttons) */}
        {todayHasSchedule && !todayIsRestDay && todayScheduledMuscles.length > 0 && (
          <section
            aria-label="Today's program"
            className="lg:hidden glass-card glass-card-interactive p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs sm:text-sm font-bold tracking-tight text-white">
                Today&apos;s Program
              </h2>
              <span className="text-[11px] sm:text-xs font-medium text-[#A0A0A8]">
                {todayName}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {todayScheduledMuscles.map((muscle) => {
                const count = todayScheduledExercisesByMuscle?.[muscle]?.length ?? 0;
                return (
                  <button
                    key={muscle}
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={activeProgramMuscle === muscle}
                    onClick={() => setActiveProgramMuscle(muscle)}
                    className="min-h-[30px] sm:min-h-[34px] px-2.5 sm:px-3 py-1 rounded-lg btn-secondary-glass text-[11px] sm:text-xs font-semibold capitalize flex items-center gap-1 cursor-pointer"
                  >
                    <span>{muscle}</span>
                    {count > 0 && (
                      <span className="font-mono-num text-[#34D399]">({count})</span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Full Ranked Exercise List */}
        <section
          aria-label="Exercise list"
          className="glass-card glass-card-interactive overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-white/[0.12] flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold tracking-tight text-white">
              {debouncedQuery
                ? `Matches (${filteredExercises.length})`
                : muscleFilter !== 'all'
                  ? `${muscleFilter.charAt(0).toUpperCase() + muscleFilter.slice(1)} Exercises (${filteredExercises.length})`
                  : `All Exercises (${filteredExercises.length})`}
            </h2>
            <span className="text-xs text-[#A0A0A8]">
              Ranked for {todayName}
            </span>
          </div>

          {filteredExercises.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-white">
                No matching exercises found
              </p>
              <p className="text-xs text-[#A0A0A8]">
                Try another search term, clear filters, or add a custom exercise.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                {(searchInput || muscleFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setDebouncedQuery('');
                      setMuscleFilter('all');
                    }}
                    className="min-h-[40px] px-4 rounded-xl btn-secondary-glass text-xs font-semibold"
                  >
                    Reset filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenCustomExercise}
                  className="min-h-[40px] px-5 btn-primary-pill text-xs font-semibold"
                >
                  Create custom exercise
                </button>
              </div>
            </div>
          ) : (
            <div>{filteredExercises.map((ex) => renderExerciseRow(ex, 'all'))}</div>
          )}
        </section>
      </div>

      {/* Desktop Right Sidebar (Draft Summary + Rest/Workout Clock) */}
      <aside className="hidden lg:block lg:col-span-4 space-y-4 sticky top-20">
        <div className="glass-card glass-card-interactive p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight text-white">
              Current Draft
            </h2>
            <span className="text-xs font-mono-num font-semibold text-[#A0A0A8]">
              {draft.exercises.length} exercise{draft.exercises.length === 1 ? '' : 's'}
            </span>
          </div>

          {draft.exercises.length === 0 ? (
            <p className="text-xs text-[#A0A0A8] leading-relaxed">
              Tap any exercise from the list to log sets and add it to your active workout draft.
            </p>
          ) : (
            <ul className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {draft.exercises.map((item, idx) => {
                const meta = rankedExercises.find((e) => e.id === item.exerciseId);
                return (
                  <li
                    key={`${item.exerciseId}-${idx}`}
                    className="flex items-center justify-between text-xs py-1.5 border-b border-white/[0.08] last:border-b-0"
                  >
                    <span className="font-semibold text-white truncate pr-2">
                      {meta?.name ?? item.exerciseId}
                    </span>
                    <span className="font-mono-num text-[#A0A0A8] shrink-0">
                      {item.sets.length} set{item.sets.length === 1 ? '' : 's'}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          <button
            type="button"
            onClick={onGoToDraft}
            className="w-full min-h-[44px] px-4 py-2 btn-primary-pill text-sm font-semibold"
          >
            {draft.exercises.length > 0 ? 'Review & Upload Draft' : 'Open Draft'}
          </button>
        </div>

        <div className="flex items-start justify-between gap-3">
          {todayHasSchedule && !todayIsRestDay && todayScheduledMuscles.length > 0 ? (
            <section
              aria-label="Today's program"
              className="flex-1 min-w-0 glass-card glass-card-interactive p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold tracking-tight text-white truncate">
                  Today&apos;s Program
                </h2>
                <span className="text-[11px] font-medium text-[#A0A0A8] shrink-0">
                  {todayName}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {todayScheduledMuscles.map((muscle) => {
                  const count = todayScheduledExercisesByMuscle?.[muscle]?.length ?? 0;
                  return (
                    <button
                      key={muscle}
                      type="button"
                      aria-haspopup="dialog"
                      aria-expanded={activeProgramMuscle === muscle}
                      onClick={() => setActiveProgramMuscle(muscle)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg btn-secondary-glass text-xs font-semibold capitalize flex items-center gap-1 cursor-pointer"
                    >
                      <span>{muscle}</span>
                      {count > 0 && (
                        <span className="font-mono-num text-[#34D399]">({count})</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            <div />
          )}

          <div className="shrink-0">
            <ClockTimerButton rest={restTimer} workout={workoutTimer} variant="desktop-corner" />
          </div>
        </div>
      </aside>

      {/* Muscle Group Filter Popup */}
      {muscleModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 glass-backdrop"
              role="presentation"
              onClick={() => setMuscleModalOpen(false)}
            />
            <div
              className="fixed inset-0 h-[100dvh] z-50 flex items-center justify-center p-4 sm:p-6 pointer-events-none"
              role="presentation"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="muscle-filter-modal-title"
                className="pointer-events-auto my-auto mx-auto w-full max-w-md max-h-[calc(100dvh-2rem)] flex flex-col rounded-2xl glass-popup overflow-hidden text-white"
              >
                <div className="px-5 py-4 border-b border-white/[0.14] flex items-center justify-between gap-3 shrink-0">
                  <h2
                    id="muscle-filter-modal-title"
                    className="text-base sm:text-lg font-bold tracking-tight text-white"
                  >
                    Filter by Muscle
                  </h2>
                  <button
                    type="button"
                    onClick={() => setMuscleModalOpen(false)}
                    aria-label="Close muscle filter"
                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center btn-secondary-glass shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 overflow-y-auto">
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['all', ...ALL_MUSCLES] as const).map((option) => {
                      const active = muscleFilter === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setMuscleFilter(option);
                            setMuscleModalOpen(false);
                          }}
                          className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold capitalize flex items-center justify-between gap-2 transition-all cursor-pointer ${
                            active
                              ? 'bg-white text-[#0A0A0B] shadow-[0_0_16px_rgba(255,255,255,0.22)]'
                              : 'btn-secondary-glass text-white'
                          }`}
                        >
                          <span className="truncate">
                            {option === 'all' ? 'All muscles' : option}
                          </span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </>,
          document.body
        )}

      {/* Pinned Exercises Popup */}
      {pinnedModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 glass-backdrop"
              role="presentation"
              onClick={() => setPinnedModalOpen(false)}
            />
            <div
              className="fixed inset-0 h-[100dvh] z-50 flex items-center justify-center p-4 sm:p-6 pointer-events-none"
              role="presentation"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="pinned-modal-title"
                className="pointer-events-auto my-auto mx-auto w-full max-w-lg max-h-[calc(100dvh-2rem)] sm:max-h-[min(84dvh,590px)] flex flex-col rounded-2xl glass-popup overflow-hidden text-white"
              >
                <div className="px-5 py-4 border-b border-white/[0.14] flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-amber-400/12 border border-amber-400/60 text-amber-400 flex items-center justify-center shrink-0">
                      <Star className="w-4 h-4 fill-amber-400" aria-hidden="true" />
                    </span>
                    <h2
                      id="pinned-modal-title"
                      className="text-base sm:text-lg font-bold tracking-tight text-white truncate"
                    >
                      Pinned Exercises ({pinnedExercises.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPinnedModalOpen(false)}
                    aria-label="Close pinned exercises"
                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center btn-secondary-glass shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 min-h-0 overflow-y-auto flex-1">
                  {pinnedExercises.length === 0 ? (
                    <div className="glass-card p-6 sm:p-8 text-center space-y-2">
                      <p className="text-sm font-semibold text-white">
                        No pinned exercises yet
                      </p>
                      <p className="text-xs text-[#A0A0A8] leading-relaxed max-w-xs mx-auto">
                        Tap the star icon on any exercise in the list to pin it here for quick access.
                      </p>
                    </div>
                  ) : (
                    <div className="glass-card overflow-hidden">
                      {pinnedExercises.map((ex) =>
                        renderExerciseRow(ex, 'pinned-modal', () => setPinnedModalOpen(false))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>,
          document.body
        )}

      {/* Scheduled Muscle Exercises Popup */}
      {activeProgramMuscle &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 glass-backdrop"
              role="presentation"
              onClick={() => setActiveProgramMuscle(null)}
            />
            <div
              className="fixed inset-0 h-[100dvh] z-50 flex items-center justify-center p-4 sm:p-6 pointer-events-none"
              role="presentation"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="program-muscle-modal-title"
                className="pointer-events-auto my-auto mx-auto w-full max-w-lg max-h-[calc(100dvh-2rem)] sm:max-h-[min(84dvh,590px)] flex flex-col rounded-2xl glass-popup overflow-hidden text-white"
              >
                <div className="px-5 py-4 border-b border-white/[0.14] flex items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <h2
                      id="program-muscle-modal-title"
                      className="text-base sm:text-lg font-bold tracking-tight text-white capitalize truncate"
                    >
                      {todayName} · {activeProgramMuscle}
                    </h2>
                    <p className="text-xs text-[#A0A0A8]">
                      {activeProgramCustomCount > 0
                        ? `${activeProgramExercises.length} scheduled exercise${activeProgramExercises.length === 1 ? '' : 's'}`
                        : `Showing ${activeProgramMuscle} exercises`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveProgramMuscle(null)}
                    aria-label="Close scheduled exercises"
                    className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center btn-secondary-glass shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 min-h-0 overflow-y-auto flex-1">
                  {activeProgramExercises.length === 0 ? (
                    <div className="glass-card p-6 text-center space-y-2">
                      <p className="text-sm font-semibold text-white">
                        No exercises found
                      </p>
                      <p className="text-xs text-[#A0A0A8]">
                        Edit your program in the Schedule tab to pick exercises for this muscle group.
                      </p>
                    </div>
                  ) : (
                    <div className="glass-card overflow-hidden">
                      {activeProgramExercises.map((ex) =>
                        renderExerciseRow(ex, 'program-modal', () => setActiveProgramMuscle(null))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}

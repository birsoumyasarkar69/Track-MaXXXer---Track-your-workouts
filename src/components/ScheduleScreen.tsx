import { Check, Search, Sparkles, Star, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ALL_MUSCLES,
  type MuscleGroup,
  type RankedExercise,
  type UserStats,
  type WeeklySchedule,
} from '../types';
import { fuzzyMatchExercise, suggestScheduleFromHistory, WEEKDAY_NAMES } from '../utils/ranking';
import { ConfirmDialog } from './ConfirmDialog';
import { useOverlayBlur } from './OverlayContext';

interface ScheduleScreenProps {
  schedule: WeeklySchedule | null;
  userStats: UserStats;
  exercises: RankedExercise[];
  pinnedIds: string[];
  onSaveSchedule: (next: WeeklySchedule) => Promise<void>;
  onClearSchedule: () => Promise<void>;
}

const ORDERED_WEEKDAYS = [1, 2, 3, 4, 5, 6, 0]; // Monday .. Sunday

function normalizeExercisesByMuscle(
  muscles: MuscleGroup[],
  rawMap?: Partial<Record<MuscleGroup, string[]>>
): Partial<Record<MuscleGroup, string[]>> {
  const out: Partial<Record<MuscleGroup, string[]>> = {};
  if (!rawMap) return out;
  const activeMuscles = new Set(muscles);
  for (const [m, ids] of Object.entries(rawMap)) {
    const muscle = m as MuscleGroup;
    if (!activeMuscles.has(muscle) || !Array.isArray(ids)) continue;
    const deduped = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.length > 0)));
    if (deduped.length > 0) {
      out[muscle] = deduped;
    }
  }
  return out;
}

function buildEditableSchedule(existing: WeeklySchedule | null): WeeklySchedule {
  const out: WeeklySchedule = {};
  for (const d of ORDERED_WEEKDAYS) {
    const entry = existing?.[d];
    if (entry) {
      const muscles = [...entry.muscles];
      const exercisesByMuscle = normalizeExercisesByMuscle(muscles, entry.exercisesByMuscle);
      out[d] = {
        isRestDay: Boolean(entry.isRestDay),
        muscles,
        ...(Object.keys(exercisesByMuscle).length > 0 ? { exercisesByMuscle } : {}),
      };
    } else {
      out[d] = { isRestDay: false, muscles: [] };
    }
  }
  return out;
}

function hasScheduleConfigured(s: WeeklySchedule): boolean {
  return ORDERED_WEEKDAYS.some((d) => {
    const entry = s[d];
    return Boolean(entry && (entry.isRestDay || entry.muscles.length > 0));
  });
}

function areSchedulesEqual(a: WeeklySchedule, b: WeeklySchedule): boolean {
  return ORDERED_WEEKDAYS.every((d) => {
    const ea = a[d] ?? { isRestDay: false, muscles: [] };
    const eb = b[d] ?? { isRestDay: false, muscles: [] };
    if (Boolean(ea.isRestDay) !== Boolean(eb.isRestDay)) return false;
    if (ea.isRestDay && eb.isRestDay) return true;
    if (ea.muscles.length !== eb.muscles.length) return false;
    const setB = new Set(eb.muscles);
    if (!ea.muscles.every((m) => setB.has(m))) return false;

    for (const muscle of ea.muscles) {
      const listA = ea.exercisesByMuscle?.[muscle] ?? [];
      const listB = eb.exercisesByMuscle?.[muscle] ?? [];
      if (listA.length !== listB.length) return false;
      const exSetB = new Set(listB);
      if (!listA.every((id) => exSetB.has(id))) return false;
    }
    return true;
  });
}

function formatMuscleLabel(muscle: MuscleGroup): string {
  return muscle.charAt(0).toUpperCase() + muscle.slice(1);
}

export function ScheduleScreen({
  schedule,
  userStats,
  exercises,
  pinnedIds,
  onSaveSchedule,
  onClearSchedule,
}: ScheduleScreenProps) {
  const [draftSchedule, setDraftSchedule] = useState<WeeklySchedule>(() =>
    buildEditableSchedule(schedule)
  );
  const [suggestedPreview, setSuggestedPreview] = useState<{
    suggestions: { weekday: number; dayName: string; muscles: MuscleGroup[]; summary: string }[];
    schedule: WeeklySchedule;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const [pickerTarget, setPickerTarget] = useState<{ weekday: number; muscle: MuscleGroup } | null>(
    null
  );
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerSelectedIds, setPickerSelectedIds] = useState<string[]>([]);

  useOverlayBlur(Boolean(pickerTarget));

  useEffect(() => {
    setDraftSchedule(buildEditableSchedule(schedule));
  }, [schedule]);

  useEffect(() => {
    if (!pickerTarget) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickerTarget(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pickerTarget]);

  const savedBaseline = useMemo(() => buildEditableSchedule(schedule), [schedule]);
  const hasMadeSchedule = useMemo(() => hasScheduleConfigured(draftSchedule), [draftSchedule]);
  const hasUnsavedChanges = useMemo(
    () => !areSchedulesEqual(draftSchedule, savedBaseline),
    [draftSchedule, savedBaseline]
  );
  const showSaveButton = hasMadeSchedule && hasUnsavedChanges;

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);

  const openMusclePicker = (weekday: number, muscle: MuscleGroup) => {
    const dayState = draftSchedule[weekday] || { isRestDay: false, muscles: [] };
    const existingIds = dayState.exercisesByMuscle?.[muscle] ?? [];
    setPickerSelectedIds([...existingIds]);
    setPickerQuery('');
    setPickerTarget({ weekday, muscle });
  };

  const togglePickerExercise = (exerciseId: string) => {
    setPickerSelectedIds((prev) =>
      prev.includes(exerciseId) ? prev.filter((id) => id !== exerciseId) : [...prev, exerciseId]
    );
  };

  const handleSavePicker = () => {
    if (!pickerTarget) return;
    const { weekday, muscle } = pickerTarget;
    setDraftSchedule((prev) => {
      const current = prev[weekday] || { isRestDay: false, muscles: [] };
      const nextMuscles = current.muscles.includes(muscle)
        ? [...current.muscles]
        : [...current.muscles, muscle];
      const nextMap: Partial<Record<MuscleGroup, string[]>> = {
        ...(current.exercisesByMuscle ?? {}),
      };
      if (pickerSelectedIds.length > 0) {
        nextMap[muscle] = [...pickerSelectedIds];
      } else {
        delete nextMap[muscle];
      }
      const cleanedMap = normalizeExercisesByMuscle(nextMuscles, nextMap);
      return {
        ...prev,
        [weekday]: {
          isRestDay: false,
          muscles: nextMuscles,
          ...(Object.keys(cleanedMap).length > 0 ? { exercisesByMuscle: cleanedMap } : {}),
        },
      };
    });
    setSavedNotice(false);
    setPickerTarget(null);
  };

  const handleSkipExercises = () => {
    if (!pickerTarget) return;
    const { weekday, muscle } = pickerTarget;
    setDraftSchedule((prev) => {
      const current = prev[weekday] || { isRestDay: false, muscles: [] };
      const nextMuscles = current.muscles.includes(muscle)
        ? [...current.muscles]
        : [...current.muscles, muscle];
      const nextMap: Partial<Record<MuscleGroup, string[]>> = {
        ...(current.exercisesByMuscle ?? {}),
      };
      delete nextMap[muscle];
      const cleanedMap = normalizeExercisesByMuscle(nextMuscles, nextMap);
      return {
        ...prev,
        [weekday]: {
          isRestDay: false,
          muscles: nextMuscles,
          ...(Object.keys(cleanedMap).length > 0 ? { exercisesByMuscle: cleanedMap } : {}),
        },
      };
    });
    setSavedNotice(false);
    setPickerTarget(null);
  };

  const handleRemoveMuscleFromDay = () => {
    if (!pickerTarget) return;
    const { weekday, muscle } = pickerTarget;
    setDraftSchedule((prev) => {
      const current = prev[weekday] || { isRestDay: false, muscles: [] };
      const nextMuscles = current.muscles.filter((m) => m !== muscle);
      const nextMap: Partial<Record<MuscleGroup, string[]>> = {
        ...(current.exercisesByMuscle ?? {}),
      };
      delete nextMap[muscle];
      const cleanedMap = normalizeExercisesByMuscle(nextMuscles, nextMap);
      return {
        ...prev,
        [weekday]: {
          isRestDay: false,
          muscles: nextMuscles,
          ...(Object.keys(cleanedMap).length > 0 ? { exercisesByMuscle: cleanedMap } : {}),
        },
      };
    });
    setSavedNotice(false);
    setPickerTarget(null);
  };

  const toggleRestDay = (weekday: number) => {
    setDraftSchedule((prev) => {
      const current = prev[weekday] || { isRestDay: false, muscles: [] };
      const nextRest = !current.isRestDay;
      if (nextRest) {
        return {
          ...prev,
          [weekday]: {
            isRestDay: true,
            muscles: [],
          },
        };
      }
      return {
        ...prev,
        [weekday]: {
          isRestDay: false,
          muscles: current.muscles,
          ...(current.exercisesByMuscle && Object.keys(current.exercisesByMuscle).length > 0
            ? { exercisesByMuscle: current.exercisesByMuscle }
            : {}),
        },
      };
    });
    setSavedNotice(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveSchedule(draftSchedule);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateSuggestion = () => {
    const res = suggestScheduleFromHistory(userStats);
    setSuggestedPreview(res);
  };

  const handleApplySuggestion = () => {
    if (!suggestedPreview) return;
    setDraftSchedule(buildEditableSchedule(suggestedPreview.schedule));
    setSuggestedPreview(null);
    setSavedNotice(false);
  };

  const pickerPinnedExercises = useMemo(() => {
    if (!pickerTarget) return [];
    const targetMuscle = pickerTarget.muscle;
    return exercises
      .filter((ex) => ex.primaryMuscle === targetMuscle && pinnedSet.has(ex.id))
      .filter((ex) => !pickerQuery || fuzzyMatchExercise(pickerQuery, ex));
  }, [exercises, pinnedSet, pickerQuery, pickerTarget]);

  const pickerAllExercises = useMemo(() => {
    if (!pickerTarget) return [];
    const targetMuscle = pickerTarget.muscle;
    return exercises
      .filter((ex) => ex.primaryMuscle === targetMuscle)
      .filter((ex) => !pickerQuery || fuzzyMatchExercise(pickerQuery, ex))
      .sort((a, b) => {
        const aPinned = pinnedSet.has(a.id) ? 1 : 0;
        const bPinned = pinnedSet.has(b.id) ? 1 : 0;
        return bPinned - aPinned;
      });
  }, [exercises, pinnedSet, pickerQuery, pickerTarget]);

  const pickerDayMuscles = pickerTarget ? draftSchedule[pickerTarget.weekday]?.muscles ?? [] : [];
  const isEditingExistingMuscle = Boolean(
    pickerTarget && pickerDayMuscles.includes(pickerTarget.muscle)
  );
  const pickerSelectedSet = useMemo(() => new Set(pickerSelectedIds), [pickerSelectedIds]);

  const renderPickerRow = (ex: RankedExercise, sectionKey: string) => {
    const checked = pickerSelectedSet.has(ex.id);
    const isPinned = pinnedSet.has(ex.id);
    return (
      <button
        key={`${sectionKey}-${ex.id}`}
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => togglePickerExercise(ex.id)}
        className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 border-b border-white/[0.08] last:border-b-0 transition-colors cursor-pointer ${
          checked ? 'bg-[#34D399]/10 hover:bg-[#34D399]/15' : 'hover:bg-white/[0.05]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
              checked
                ? 'bg-[#34D399] border-[#34D399] text-[#0A0A0B]'
                : 'bg-white/[0.04] border-white/30 text-transparent'
            }`}
            aria-hidden="true"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.75]" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm font-semibold text-white truncate">{ex.name}</span>
              {ex.isCustom && (
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[#A0A0A8] shrink-0">
                  Custom
                </span>
              )}
            </div>
            <div className="text-xs text-[#A0A0A8] capitalize truncate">
              {ex.primaryMuscle} · {ex.equipment}
            </div>
          </div>
        </div>

        {isPinned && (
          <Star
            className="w-4 h-4 fill-amber-400 text-amber-400 shrink-0"
            aria-label="Pinned exercise"
          />
        )}
      </button>
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Build Your Program
          </h1>
          <p className="text-sm text-[#A0A0A8]">
            Tap any muscle group on a day to pick exercises and organize your weekly training split.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGenerateSuggestion}
          className="min-h-[44px] px-4 py-2 rounded-xl btn-gold-glow text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
        >
          <Sparkles
            className="w-4 h-4 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.55)]"
            aria-hidden="true"
          />
          Suggest a schedule from my history
        </button>
      </div>

      {/* History suggestion preview */}
      {suggestedPreview && (
        <div className="glass-card glass-card-interactive p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white">
              Pattern detected from your history
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSuggestedPreview(null)}
                className="min-h-[36px] px-3 rounded-lg btn-secondary-glass text-xs font-medium"
              >
                Dismiss
              </button>
              {suggestedPreview.suggestions.length > 0 && (
                <button
                  type="button"
                  onClick={handleApplySuggestion}
                  className="min-h-[36px] px-4 btn-primary-pill text-xs font-semibold"
                >
                  Use this
                </button>
              )}
            </div>
          </div>

          {suggestedPreview.suggestions.length === 0 ? (
            <p className="text-xs text-[#A0A0A8]">
              Log at least one workout so Track MaXXXer can detect your weekday muscle patterns.
            </p>
          ) : (
            <ul className="space-y-1 text-xs text-[#A0A0A8]">
              {suggestedPreview.suggestions.map((s) => (
                <li key={s.weekday}>{s.summary}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* 7 Weekday Rows */}
      <div className="glass-card glass-card-interactive divide-y divide-white/[0.1]">
        {ORDERED_WEEKDAYS.map((weekday) => {
          const dayState = draftSchedule[weekday] || { isRestDay: false, muscles: [] };
          const dayName = WEEKDAY_NAMES[weekday];
          return (
            <div key={weekday} className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-bold text-white">
                  {dayName}
                </span>
                <button
                  type="button"
                  aria-pressed={dayState.isRestDay}
                  onClick={() => toggleRestDay(weekday)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    dayState.isRestDay
                      ? 'bg-white text-[#0A0A0B] border-white'
                      : 'btn-secondary-glass text-[#A0A0A8]'
                  }`}
                >
                  Rest day
                </button>
              </div>

              {!dayState.isRestDay && (
                <div className="flex flex-wrap gap-1.5">
                  {ALL_MUSCLES.map((muscle) => {
                    const active = dayState.muscles.includes(muscle);
                    const exCount = dayState.exercisesByMuscle?.[muscle]?.length ?? 0;
                    return (
                      <button
                        key={muscle}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${dayName} ${muscle}`}
                        onClick={() => openMusclePicker(weekday, muscle)}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold capitalize border transition-colors cursor-pointer ${
                          active
                            ? 'bg-white border-white text-[#0A0A0B]'
                            : 'bg-white/[0.05] border-white/[0.16] text-[#A0A0A8] hover:text-white hover:border-white/40'
                        }`}
                      >
                        {muscle}
                        {active && exCount > 0 ? ` (${exCount})` : ''}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Save & Clear Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setConfirmClearOpen(true)}
          className="min-h-[44px] px-4 py-2 rounded-xl btn-danger-glass text-sm font-medium flex items-center gap-2"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          Clear schedule
        </button>

        <div className="flex items-center gap-3">
          {savedNotice && !hasUnsavedChanges && (
            <span className="text-xs font-semibold text-[#34D399] flex items-center gap-1">
              <Check className="w-4 h-4" aria-hidden="true" />
              Schedule saved
            </span>
          )}
          {showSaveButton && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="min-h-[44px] px-6 py-2 btn-primary-pill text-sm font-semibold"
            >
              {saving ? 'Saving...' : 'Save schedule'}
            </button>
          )}
        </div>
      </div>

      {/* Muscle Group Exercise Picker Modal */}
      {pickerTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 glass-backdrop"
              role="presentation"
              onClick={() => setPickerTarget(null)}
            />
            <div
              className="fixed inset-0 h-[100dvh] z-50 flex items-center justify-center p-4 sm:p-6 pointer-events-none"
              role="presentation"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="schedule-picker-title"
                className="pointer-events-auto my-auto mx-auto w-full max-w-lg max-h-[calc(100dvh-2rem)] sm:max-h-[min(86dvh,640px)] flex flex-col rounded-2xl glass-popup overflow-hidden text-white"
              >
                {/* Header */}
                <div className="px-5 py-4 border-b border-white/[0.14] flex items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <h2
                      id="schedule-picker-title"
                      className="text-base sm:text-lg font-bold tracking-tight text-white truncate"
                    >
                      {WEEKDAY_NAMES[pickerTarget.weekday]} · {formatMuscleLabel(pickerTarget.muscle)}
                    </h2>
                    <p className="text-xs text-[#A0A0A8]">
                      Select {pickerTarget.muscle} exercises or skip to save muscle only
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleSkipExercises}
                      aria-label={`Skip picking exercises and save ${pickerTarget.muscle} only`}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#F87171]/14 border border-[#F87171]/80 text-[#FCA5A5] hover:bg-[#F87171]/24 hover:text-white hover:border-[#F87171] shadow-[0_0_14px_rgba(248,113,113,0.42)] hover:shadow-[0_0_20px_rgba(248,113,113,0.65)] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                    >
                      Skip
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickerTarget(null)}
                      aria-label="Close exercise picker"
                      className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center btn-secondary-glass shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Search Bar */}
                <div className="px-5 py-3 border-b border-white/[0.1] shrink-0">
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-[#6E6E77] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      aria-label="Search exercises for program"
                      value={pickerQuery}
                      onChange={(e) => setPickerQuery(e.target.value)}
                      placeholder={`Search ${pickerTarget.muscle} & custom exercises...`}
                      className={`w-full min-h-[42px] pl-10 rounded-xl glass-input text-sm ${
                        pickerQuery ? 'pr-10' : 'pr-3.5'
                      }`}
                    />
                    {pickerQuery && (
                      <button
                        type="button"
                        onClick={() => setPickerQuery('')}
                        aria-label="Clear exercise search"
                        className="min-h-[36px] min-w-[36px] absolute right-1 top-1/2 -translate-y-1/2 rounded-lg flex items-center justify-center text-[#A0A0A8] hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Scrollable Body: Pinned Section + Muscle Exercises */}
                <div className="p-5 min-h-0 overflow-y-auto space-y-5 flex-1">
                  {/* Pinned Section */}
                  <section aria-label="Pinned exercises" className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-amber-400 flex items-center gap-1.5">
                        <Star className="w-3.5 h-3.5 fill-amber-400" aria-hidden="true" />
                        Pinned ({pickerPinnedExercises.length})
                      </h3>
                    </div>

                    {pickerPinnedExercises.length === 0 ? (
                      <div className="glass-card px-4 py-3 text-xs text-[#A0A0A8]">
                        {pickerQuery
                          ? `No pinned ${pickerTarget.muscle} exercises match your search.`
                          : `No pinned ${pickerTarget.muscle} exercises yet. Star them on the Log screen to see them here.`}
                      </div>
                    ) : (
                      <div className="glass-card overflow-hidden">
                        {pickerPinnedExercises.map((ex) => renderPickerRow(ex, 'pinned'))}
                      </div>
                    )}
                  </section>

                  {/* Selected Muscle Exercises (Pinned Ranked Higher Up) */}
                  <section aria-label="Muscle exercises" className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-[#A0A0A8]">
                        {formatMuscleLabel(pickerTarget.muscle)} Exercises ({pickerAllExercises.length})
                      </h3>
                      <span className="text-[11px] text-[#6E6E77]">Pinned ranked first</span>
                    </div>

                    {pickerAllExercises.length === 0 ? (
                      <div className="glass-card px-4 py-4 text-xs text-[#A0A0A8] text-center">
                        No {pickerTarget.muscle} exercises match your search.
                      </div>
                    ) : (
                      <div className="glass-card overflow-hidden">
                        {pickerAllExercises.map((ex) => renderPickerRow(ex, 'all'))}
                      </div>
                    )}
                  </section>
                </div>

                {/* Symmetrical Footer */}
                <div className="px-5 py-4 border-t border-white/[0.14] bg-white/[0.06] flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2">
                    {isEditingExistingMuscle ? (
                      <button
                        type="button"
                        onClick={handleRemoveMuscleFromDay}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl btn-danger-glass text-xs font-semibold whitespace-nowrap"
                      >
                        Remove {formatMuscleLabel(pickerTarget.muscle)}
                      </button>
                    ) : (
                      <span className="text-xs font-mono-num text-[#A0A0A8]">
                        {pickerSelectedIds.length} selected
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPickerTarget(null)}
                      className="min-h-[40px] px-4 py-2 rounded-xl btn-secondary-glass text-xs sm:text-sm font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSavePicker}
                      className="min-h-[40px] px-5 py-2 btn-primary-pill text-xs sm:text-sm font-semibold"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>,
          document.body
        )}

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear weekly schedule?"
        description="Track MaXXXer will fall back to your learned workout history for exercise ranking."
        confirmLabel="Clear schedule"
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={async () => {
          setConfirmClearOpen(false);
          await onClearSchedule();
          setDraftSchedule(buildEditableSchedule(null));
          setSavedNotice(false);
        }}
      />
    </div>
  );
}

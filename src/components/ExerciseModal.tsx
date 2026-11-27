import { BarChart3, Copy, Minus, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Exercise, PersonalRecord, WorkoutLog, WorkoutSet } from '../types';
import {
  formatSetSummary,
  getExerciseHistorySeries,
  getLastTimeForExercise,
} from '../utils/ranking';
import { useOverlayBlur } from './OverlayContext';
import { ProgressChart } from './ProgressChart';

function buildExerciseGoogleUrl(exerciseName: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(`${exerciseName} exercise`)}`;
}

function GoogleMark({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

interface ExerciseModalProps {
  exercise: Exercise | null;
  workouts: WorkoutLog[];
  unit: 'kg' | 'lb';
  defaultShowIntensity: boolean;
  personalRecord?: PersonalRecord;
  initialSets?: WorkoutSet[];
  isEditingDraft?: boolean;
  onClose: () => void;
  onSaveSets: (exerciseId: string, sets: WorkoutSet[]) => void;
}

export function ExerciseModal({
  exercise,
  workouts,
  unit,
  defaultShowIntensity,
  personalRecord,
  initialSets,
  isEditingDraft = false,
  onClose,
  onSaveSets,
}: ExerciseModalProps) {
  const [tab, setTab] = useState<'log' | 'progress'>('log');
  const showIntensity = defaultShowIntensity;
  const [sets, setSets] = useState<WorkoutSet[]>([{ reps: 10 }]);
  const [expandedAddedWeight, setExpandedAddedWeight] = useState<Record<number, boolean>>({});

  useOverlayBlur(Boolean(exercise));

  useEffect(() => {
    if (!exercise) return;
    setTab('log');

    const nextSets =
      initialSets && initialSets.length > 0
        ? initialSets.map((s) => ({ ...s }))
        : [{ reps: 10 }];
    setSets(nextSets);

    const initialExpanded: Record<number, boolean> = {};
    nextSets.forEach((s, idx) => {
      if (typeof s.weight === 'number' && s.weight > 0) {
        initialExpanded[idx] = true;
      }
    });
    setExpandedAddedWeight(initialExpanded);
  }, [exercise, initialSets]);

  useEffect(() => {
    if (!exercise) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exercise, onClose]);

  if (!exercise || typeof document === 'undefined') return null;

  const lastTime = getLastTimeForExercise(exercise.id, workouts);
  const series = getExerciseHistorySeries(exercise.id, workouts);
  const isBodyweight = exercise.equipment === 'Bodyweight';
  const googleSearchUrl = buildExerciseGoogleUrl(exercise.name);

  const handleCopyLastTime = () => {
    if (!lastTime) return;
    const copied = lastTime.sets.map((s) => ({ ...s }));
    setSets(copied);
    const nextExpanded: Record<number, boolean> = {};
    copied.forEach((s, idx) => {
      if (typeof s.weight === 'number' && s.weight > 0) {
        nextExpanded[idx] = true;
      }
    });
    setExpandedAddedWeight(nextExpanded);
  };

  const updateSet = (index: number, patch: Partial<WorkoutSet>) => {
    setSets((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const handleRepsChange = (index: number, value: number) => {
    const clamped = Math.max(1, Math.min(100, Number.isNaN(value) ? 1 : Math.round(value)));
    updateSet(index, { reps: clamped });
  };

  const handleAddSet = () => {
    const lastIdx = sets.length - 1;
    const last = sets[lastIdx] ?? { reps: 10 };
    const nextIdx = sets.length;
    setSets((prev) => [...prev, { ...last }]);
    if (expandedAddedWeight[lastIdx] || (typeof last.weight === 'number' && last.weight > 0)) {
      setExpandedAddedWeight((prev) => ({ ...prev, [nextIdx]: true }));
    }
  };

  const handleDuplicateSet = (index: number) => {
    const source = sets[index];
    const sourceExpanded =
      Boolean(expandedAddedWeight[index]) ||
      (typeof source?.weight === 'number' && source.weight > 0);

    setSets((prev) => {
      const copy = [...prev];
      copy.splice(index + 1, 0, { ...prev[index] });
      return copy;
    });

    setExpandedAddedWeight((prev) => {
      const next: Record<number, boolean> = {};
      Object.entries(prev).forEach(([k, v]) => {
        const keyNum = Number(k);
        if (keyNum <= index) next[keyNum] = v;
        else next[keyNum + 1] = v;
      });
      if (sourceExpanded) next[index + 1] = true;
      return next;
    });
  };

  const handleRemoveSet = (index: number) => {
    if (sets.length <= 1) return;
    setSets((prev) => prev.filter((_, i) => i !== index));
    setExpandedAddedWeight((prev) => {
      const next: Record<number, boolean> = {};
      Object.entries(prev).forEach(([k, v]) => {
        const keyNum = Number(k);
        if (keyNum < index) next[keyNum] = v;
        else if (keyNum > index) next[keyNum - 1] = v;
      });
      return next;
    });
  };

  const handleExpandAddedWeight = (index: number) => {
    setExpandedAddedWeight((prev) => ({ ...prev, [index]: true }));
    window.requestAnimationFrame(() => {
      const input = document.getElementById(`weight-input-${index}`);
      if (input instanceof HTMLInputElement) {
        input.focus();
      }
    });
  };

  const handleCollapseAddedWeight = (index: number) => {
    updateSet(index, { weight: undefined });
    setExpandedAddedWeight((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
  };

  const handleSubmit = () => {
    const cleaned = sets.map((s) => {
      const out: WorkoutSet = { reps: Math.max(1, Math.min(100, Math.round(s.reps || 1))) };
      if (typeof s.weight === 'number' && !Number.isNaN(s.weight)) {
        if (isBodyweight) {
          if (s.weight > 0) out.weight = s.weight;
        } else if (s.weight >= 0) {
          out.weight = s.weight;
        }
      }
      if (showIntensity && typeof s.intensity === 'number' && !Number.isNaN(s.intensity)) {
        out.intensity = Math.max(1, Math.min(10, Math.round(s.intensity)));
      }
      return out;
    });
    onSaveSets(exercise.id, cleaned);
  };

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-50 glass-backdrop"
        role="presentation"
        onClick={onClose}
      />
      <div
        className="fixed inset-0 h-[100dvh] z-50 flex items-center justify-center p-3 sm:p-5 pointer-events-none"
        role="presentation"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="exercise-modal-title"
          className="pointer-events-auto w-full sm:max-w-xl max-h-[calc(100dvh-1.5rem)] sm:max-h-[min(84dvh,590px)] lg:max-h-[min(88dvh,720px)] flex flex-col rounded-2xl glass-popup overflow-hidden text-white"
        >

        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-white/[0.14] flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0 space-y-0.5 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2
                id="exercise-modal-title"
                className="text-lg font-bold tracking-tight text-white truncate"
              >
                {exercise.name}
              </h2>
              <a
                href={googleSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Search Google for ${exercise.name}`}
                title={`Search Google for ${exercise.name}`}
                className="min-h-[44px] min-w-[44px] -my-2 flex items-center justify-center rounded-xl shrink-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <span className="w-7 h-7 rounded-full btn-secondary-glass flex items-center justify-center">
                  <GoogleMark className="w-3.5 h-3.5" />
                </span>
              </a>
            </div>
            <p className="text-xs text-[#A0A0A8] capitalize">
              {exercise.primaryMuscle}
              <span aria-hidden="true"> · </span>
              {exercise.equipment}
              {personalRecord && personalRecord.maxWeight > 0 && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono-num text-[#34D399] font-semibold normal-case">
                    PR {personalRecord.maxWeight} {unit}
                  </span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${exercise.name}`}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center btn-secondary-glass shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs & Pinned Add Set Action */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.06] border border-white/[0.14]">
            <button
              type="button"
              onClick={() => setTab('log')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'log'
                  ? 'bg-white text-[#0A0A0B] shadow-xs'
                  : 'text-[#A0A0A8] hover:text-white'
              }`}
            >
              Log Sets
            </button>
            <button
              type="button"
              onClick={() => setTab('progress')}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'progress'
                  ? 'bg-white text-[#0A0A0B] shadow-xs'
                  : 'text-[#A0A0A8] hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              Progress
            </button>
          </div>

          {tab === 'log' && (
            <button
              type="button"
              onClick={handleAddSet}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl btn-secondary-glass text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add set
            </button>
          )}
        </div>

        {/* Scrollable body */}
        <div className="p-3.5 sm:p-4 min-h-0 overflow-y-auto space-y-3.5 flex-1">
          {tab === 'progress' ? (
            <ProgressChart points={series} unit={unit} />
          ) : (
            <>
              {/* Last time panel */}
              <section
                aria-label="Last time stats"
                className="glass-card p-3 sm:p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    Last time
                  </span>
                  {lastTime && (
                    <span className="text-xs font-mono-num text-[#A0A0A8]">
                      {lastTime.date}
                      {lastTime.time ? ` · ${lastTime.time}` : ''}
                    </span>
                  )}
                </div>

                {lastTime ? (
                  <div className="space-y-1.5">
                    {lastTime.sets.map((s, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs font-mono-num tabular-nums text-white"
                      >
                        <span className="text-[#A0A0A8]">Set {idx + 1}</span>
                        <span className="font-semibold">{formatSetSummary(s, unit, exercise.equipment)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-[#A0A0A8]">
                    First time doing this
                  </p>
                )}

                <button
                  type="button"
                  disabled={!lastTime}
                  onClick={handleCopyLastTime}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl btn-secondary-glass text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy last time&apos;s sets
                </button>
              </section>

              {/* Set Builder */}
              <section aria-label="Set builder" className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">
                    Sets ({sets.length})
                  </h3>
                </div>

                <div className="space-y-2.5">
                  {sets.map((s, idx) => {
                    const showAddedInput =
                      Boolean(expandedAddedWeight[idx]) ||
                      (typeof s.weight === 'number' && s.weight > 0);

                    return (
                      <div
                        key={idx}
                        className="glass-card glass-card-interactive p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#A0A0A8] font-mono-num">
                            Set {idx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDuplicateSet(idx)}
                              aria-label={`Duplicate set ${idx + 1}`}
                              className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg text-xs font-medium text-[#A0A0A8] hover:text-white hover:bg-white/[0.08] flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Duplicate</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveSet(idx)}
                              disabled={sets.length <= 1}
                              aria-label={`Remove set ${idx + 1}`}
                              className="min-h-[40px] min-w-[40px] rounded-lg text-[#6E6E77] hover:text-[#F87171] hover:bg-[#F87171]/12 disabled:opacity-35 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {/* Reps stepper + typed input */}
                          <div className="space-y-1">
                            <label
                              htmlFor={`reps-input-${idx}`}
                              className="block text-xs font-medium text-[#A0A0A8]"
                            >
                              Reps (1–100)
                            </label>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleRepsChange(idx, (s.reps || 1) - 1)}
                                aria-label={`Decrease reps for set ${idx + 1}`}
                                className="min-h-[44px] min-w-[44px] rounded-xl btn-secondary-glass flex items-center justify-center"
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <input
                                id={`reps-input-${idx}`}
                                type="number"
                                min={1}
                                max={100}
                                value={s.reps}
                                onChange={(e) => handleRepsChange(idx, Number(e.target.value))}
                                className="w-full min-h-[44px] px-3 rounded-xl glass-input text-center font-mono-num text-sm font-bold text-white"
                              />
                              <button
                                type="button"
                                onClick={() => handleRepsChange(idx, (s.reps || 1) + 1)}
                                aria-label={`Increase reps for set ${idx + 1}`}
                                className="min-h-[44px] min-w-[44px] rounded-xl btn-secondary-glass flex items-center justify-center"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Optional Weight */}
                          <div className="space-y-1">
                            <label
                              htmlFor={!isBodyweight || showAddedInput ? `weight-input-${idx}` : undefined}
                              className="block text-xs font-medium text-[#A0A0A8]"
                            >
                              {isBodyweight
                                ? showAddedInput
                                  ? `Added weight (${unit})`
                                  : 'Weight'
                                : `Weight (${unit}, optional)`}
                            </label>

                            {isBodyweight ? (
                              showAddedInput ? (
                                <div className="min-h-[44px] px-3 rounded-xl glass-input flex items-center gap-2">
                                  <span className="text-xs font-semibold text-white whitespace-nowrap select-none">
                                    Bodyweight +
                                  </span>
                                  <input
                                    id={`weight-input-${idx}`}
                                    type="number"
                                    min={0}
                                    step="0.5"
                                    placeholder={`Added (${unit})`}
                                    value={
                                      s.weight !== undefined && s.weight > 0 ? s.weight : ''
                                    }
                                    onChange={(e) => {
                                      const raw = e.target.value;
                                      const num = Number(raw);
                                      updateSet(idx, {
                                        weight:
                                          raw === '' || Number.isNaN(num) || num <= 0
                                            ? undefined
                                            : num,
                                      });
                                    }}
                                    className="w-full min-w-0 bg-transparent font-mono-num text-sm font-bold text-white placeholder:text-[#6E6E77] focus:outline-none"
                                  />
                                  <span className="text-xs font-mono-num text-[#A0A0A8] shrink-0">
                                    {unit}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleCollapseAddedWeight(idx)}
                                    aria-label={`Remove added weight for set ${idx + 1}`}
                                    className="min-h-[32px] min-w-[32px] -mr-1 rounded-lg text-[#A0A0A8] hover:text-white hover:bg-white/[0.08] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              ) : (
                                <div className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/[0.16] flex items-center justify-between gap-2">
                                  <span className="text-sm font-semibold text-white">
                                    Bodyweight
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleExpandAddedWeight(idx)}
                                    aria-label={`Add weight for set ${idx + 1}`}
                                    className="min-h-[32px] px-2.5 -mr-1 rounded-lg btn-secondary-glass text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                    Add weight
                                  </button>
                                </div>
                              )
                            ) : (
                              <input
                                id={`weight-input-${idx}`}
                                type="number"
                                min={0}
                                step="0.5"
                                placeholder="Optional"
                                value={s.weight ?? ''}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  updateSet(idx, {
                                    weight: raw === '' ? undefined : Math.max(0, Number(raw)),
                                  });
                                }}
                                className="w-full min-h-[44px] px-3.5 rounded-xl glass-input font-mono-num text-sm font-bold text-white"
                              />
                            )}
                          </div>
                        </div>

                        {/* Optional Intensity (RPE 1-10) */}
                        {showIntensity && (
                          <div className="space-y-1.5 pt-1">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-medium text-[#A0A0A8]">
                                Effort / Intensity (RPE 1–10, optional)
                              </span>
                              <button
                                type="button"
                                onClick={() => updateSet(idx, { intensity: undefined })}
                                aria-label={`Skip intensity for set ${idx + 1}`}
                                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                  s.intensity === undefined
                                    ? 'bg-white text-[#0A0A0B]'
                                    : 'text-[#A0A0A8] hover:text-white hover:bg-white/[0.08]'
                                }`}
                              >
                                Skip
                              </button>
                            </div>
                            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1">
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => {
                                const active = s.intensity === val;
                                return (
                                  <button
                                    key={val}
                                    type="button"
                                    aria-label={`Set ${idx + 1} RPE ${val}`}
                                    aria-pressed={active}
                                    onClick={() =>
                                      updateSet(idx, { intensity: active ? undefined : val })
                                    }
                                    className={`min-h-[38px] rounded-lg font-mono-num text-xs font-bold transition-colors cursor-pointer ${
                                      active
                                        ? 'bg-white text-[#0A0A0B]'
                                        : 'bg-white/[0.06] border border-white/[0.12] text-[#A0A0A8] hover:text-white hover:border-white/30'
                                    }`}
                                  >
                                    {val}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>

        {/* Pinned Footer Actions */}
        <div className="px-4 sm:px-5 py-3 border-t border-white/[0.16] bg-white/[0.06] flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl btn-secondary-glass text-sm font-medium"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="min-h-[44px] px-6 py-2 btn-primary-pill text-sm font-semibold"
          >
            {isEditingDraft ? 'Update draft' : 'Add to draft'}
          </button>
        </div>
        </div>
      </div>
    </>,
    document.body
  );
}

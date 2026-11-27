import { ArrowDown, ArrowUp, CheckCircle2, Edit3, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { DraftWorkout, Exercise, LoggedExercise, WorkoutLog } from '../types';
import { formatSetSummary, formatTimeAMPM, parseTimeAMPMParts } from '../utils/ranking';
import { formatWorkoutDuration } from '../utils/timers';
import { ConfirmDialog } from './ConfirmDialog';

interface DraftScreenProps {
  draft: DraftWorkout;
  exerciseLookup: Map<string, Exercise>;
  unit: 'kg' | 'lb';
  workouts: WorkoutLog[];
  isUploading: boolean;
  isManualDateTime: boolean;
  workoutDurationSeconds: number;
  onUpdateDraft: (next: DraftWorkout, manualDateTime?: boolean) => void;
  onSyncNow: () => void;
  onEditExercise: (index: number, item: LoggedExercise) => void;
  onAddMoreExercises: () => void;
  onRepeatLastWorkout: () => void;
  onDiscardDraft: () => void;
  onUploadWorkout: () => Promise<void>;
}

export function DraftScreen({
  draft,
  exerciseLookup,
  unit,
  workouts,
  isUploading,
  isManualDateTime,
  workoutDurationSeconds,
  onUpdateDraft,
  onSyncNow,
  onEditExercise,
  onAddMoreExercises,
  onRepeatLastWorkout,
  onDiscardDraft,
  onUploadWorkout,
}: DraftScreenProps) {
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [confirmUploadOpen, setConfirmUploadOpen] = useState(false);

  const totalSets = draft.exercises.reduce((sum, e) => sum + e.sets.length, 0);

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draft.exercises.length) return;
    const next = [...draft.exercises];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onUpdateDraft({ ...draft, exercises: next });
  };

  const handleDeleteExercise = (index: number) => {
    const next = draft.exercises.filter((_, i) => i !== index);
    onUpdateDraft({ ...draft, exercises: next });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Workout Draft
          </h1>
          <p className="text-sm text-[#A0A0A8]">
            Edit sets, reorder exercises, or backdate before uploading to History.
          </p>
        </div>

        {workouts.length > 0 && (
          <button
            type="button"
            onClick={onRepeatLastWorkout}
            className="min-h-[44px] px-4 py-2 rounded-xl btn-secondary-glass text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Repeat my last workout
          </button>
        )}
      </div>

      {/* Date, Time (AM/PM) & Note Card */}
      <div className="glass-card glass-card-interactive p-5 space-y-4">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="draft-date"
              className="block text-xs font-semibold text-[#A0A0A8]"
            >
              Workout date (backdating allowed)
            </label>
            <input
              id="draft-date"
              type="date"
              value={draft.date}
              onChange={(e) => {
                if (e.target.value) {
                  onUpdateDraft({ ...draft, date: e.target.value }, true);
                }
              }}
              className="w-full min-h-[44px] px-3.5 rounded-xl glass-input font-mono-num text-sm font-semibold text-white"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="block text-xs font-semibold text-[#A0A0A8]">
                Workout time (AM / PM)
              </span>
              {isManualDateTime && (
                <button
                  type="button"
                  onClick={onSyncNow}
                  className="text-[11px] font-semibold text-white underline decoration-white/40 hover:decoration-white cursor-pointer"
                >
                  Use live time
                </button>
              )}
            </div>
            {(() => {
              const parts = parseTimeAMPMParts(draft.time);
              const setParts = (
                nextHour: string,
                nextMinute: string,
                nextPeriod: 'AM' | 'PM'
              ) => {
                onUpdateDraft(
                  {
                    ...draft,
                    time: `${nextHour}:${nextMinute} ${nextPeriod}`,
                  },
                  true
                );
              };
              return (
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Workout hour"
                    value={parts.hour}
                    onChange={(e) => setParts(e.target.value, parts.minute, parts.period)}
                    className="min-h-[44px] px-2.5 rounded-xl glass-input font-mono-num text-sm font-semibold text-white"
                  >
                    {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(
                      (h) => (
                        <option key={h} value={h} className="bg-[#121215] text-white">
                          {h}
                        </option>
                      )
                    )}
                  </select>
                  <span className="font-mono-num font-bold text-[#6E6E77]">:</span>
                  <select
                    aria-label="Workout minute"
                    value={parts.minute}
                    onChange={(e) => setParts(parts.hour, e.target.value, parts.period)}
                    className="min-h-[44px] px-2.5 rounded-xl glass-input font-mono-num text-sm font-semibold text-white"
                  >
                    {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map((m) => (
                      <option key={m} value={m} className="bg-[#121215] text-white">
                        {m}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center p-1 rounded-xl bg-white/[0.06] border border-white/[0.14] shrink-0">
                    {(['AM', 'PM'] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        aria-label={`Set workout period ${p}`}
                        aria-pressed={parts.period === p}
                        onClick={() => setParts(parts.hour, parts.minute, p)}
                        className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          parts.period === p
                            ? 'bg-white text-[#0A0A0B] shadow-xs'
                            : 'text-[#A0A0A8] hover:text-white'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-[#A0A0A8]">
              Summary
            </span>
            <div className="min-h-[44px] px-3.5 rounded-xl glass-input flex items-center justify-between gap-2 text-sm font-mono-num tabular-nums text-white">
              <span className="font-bold">
                {draft.exercises.length} ex · {totalSets} set{totalSets === 1 ? '' : 's'}
              </span>
              {workoutDurationSeconds > 0 && (
                <span className="text-xs font-semibold text-[#34D399]">
                  {formatWorkoutDuration(workoutDurationSeconds)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="draft-note"
            className="block text-xs font-semibold text-[#A0A0A8]"
          >
            Workout note (optional)
          </label>
          <textarea
            id="draft-note"
            rows={2}
            maxLength={1000}
            value={draft.note}
            onChange={(e) => onUpdateDraft({ ...draft, note: e.target.value })}
            placeholder="How did the session feel? Any cues for next time..."
            className="w-full p-3 rounded-xl glass-input text-sm"
          />
        </div>
      </div>

      {/* Draft Exercises */}
      {draft.exercises.length === 0 ? (
        <div className="glass-card p-8 text-center space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white">
              Your draft is empty
            </h2>
            <p className="text-sm text-[#A0A0A8]">
              Add exercises from the Log tab or repeat your last workout to get started.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onAddMoreExercises}
              className="min-h-[44px] px-6 py-2 btn-primary-pill text-sm font-semibold flex items-center gap-2"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add exercises
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {draft.exercises.map((item, idx) => {
            const meta = exerciseLookup.get(item.exerciseId);
            const name = meta?.name ?? item.exerciseId;
            return (
              <div
                key={`${item.exerciseId}-${idx}`}
                className="glass-card glass-card-interactive p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold tracking-tight text-white truncate">
                      {idx + 1}. {name}
                    </h3>
                    {meta && (
                      <p className="text-xs text-[#A0A0A8] capitalize">
                        {meta.primaryMuscle} · {meta.equipment}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${name} up`}
                      className="min-h-[40px] min-w-[40px] rounded-xl btn-secondary-glass flex items-center justify-center"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === draft.exercises.length - 1}
                      aria-label={`Move ${name} down`}
                      className="min-h-[40px] min-w-[40px] rounded-xl btn-secondary-glass flex items-center justify-center"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditExercise(idx, item)}
                      aria-label={`Edit sets for ${name}`}
                      className="min-h-[40px] min-w-[40px] rounded-xl btn-secondary-glass flex items-center justify-center"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteExercise(idx)}
                      aria-label={`Remove ${name} from draft`}
                      className="min-h-[40px] min-w-[40px] rounded-xl btn-danger-glass flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2.5 border-t border-white/[0.1]">
                  {item.sets.map((s, sIdx) => (
                    <div
                      key={sIdx}
                      className="flex items-center justify-between text-xs font-mono-num tabular-nums text-[#A0A0A8]"
                    >
                      <span>Set {sIdx + 1}</span>
                      <span className="text-white font-semibold">
                        {formatSetSummary(s, unit, meta?.equipment)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onAddMoreExercises}
                className="min-h-[44px] px-4 py-2 rounded-xl btn-secondary-glass text-sm font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add more exercises
              </button>
              <button
                type="button"
                onClick={() => setConfirmDiscardOpen(true)}
                className="min-h-[44px] px-4 py-2 rounded-xl btn-danger-glass text-sm font-semibold"
              >
                Discard draft
              </button>
            </div>

            <button
              type="button"
              disabled={isUploading}
              onClick={() => setConfirmUploadOpen(true)}
              className="w-full sm:w-auto min-h-[48px] px-6 py-2.5 btn-green-pill text-sm font-semibold flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              {isUploading ? 'Uploading...' : 'Upload workout'}
            </button>
          </div>
        </div>
      )}

      {/* Confirm Discard */}
      <ConfirmDialog
        open={confirmDiscardOpen}
        title="Discard current draft?"
        description="This will remove all exercises and notes in your active draft. Your completed history will not be affected."
        confirmLabel="Discard draft"
        destructive
        onCancel={() => setConfirmDiscardOpen(false)}
        onConfirm={() => {
          setConfirmDiscardOpen(false);
          onDiscardDraft();
        }}
      />

      {/* Confirm Upload Summary */}
      <ConfirmDialog
        open={confirmUploadOpen}
        title="Upload workout to History?"
        description="Review your session summary before saving to your workout history."
        confirmLabel={isUploading ? 'Uploading...' : 'Confirm & Upload'}
        confirmVariant="success"
        onCancel={() => setConfirmUploadOpen(false)}
        onConfirm={async () => {
          setConfirmUploadOpen(false);
          await onUploadWorkout();
        }}
      >
        <div className="glass-card p-3.5 space-y-2 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-[#A0A0A8]">Date &amp; Time</span>
            <span className="font-mono-num font-semibold text-white text-right">
              {draft.date} · {draft.time || formatTimeAMPM(new Date())}
              {workoutDurationSeconds > 0 ? ` · ${formatWorkoutDuration(workoutDurationSeconds)}` : ''}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#A0A0A8]">Exercises</span>
            <span className="font-mono-num font-semibold text-white">
              {draft.exercises.length} ({totalSets} sets)
            </span>
          </div>
          {draft.note.trim() && (
            <div className="pt-1.5 border-t border-white/[0.12] text-[#A0A0A8]">
              Note: {draft.note}
            </div>
          )}
        </div>
      </ConfirmDialog>
    </div>
  );
}

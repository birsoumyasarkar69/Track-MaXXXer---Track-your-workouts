import { ChevronDown, ChevronUp, Clock, Download, RotateCcw, Trash2, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Exercise, WorkoutLog } from '../types';
import {
  compareWorkoutsDesc,
  daysUntilExpiry,
  formatSetSummary,
  workoutsToCsv,
} from '../utils/ranking';
import { formatWorkoutDuration } from '../utils/timers';
import { ConfirmDialog } from './ConfirmDialog';
import { useOverlayBlur } from './OverlayContext';

interface HistoryScreenProps {
  workouts: WorkoutLog[];
  exerciseLookup: Map<string, Exercise>;
  unit: 'kg' | 'lb';
  isGuest: boolean;
  onDeleteWorkout: (workout: WorkoutLog) => Promise<void>;
  onRepeatAsDraft: (workout: WorkoutLog) => void;
  onGoToLog: () => void;
}

export function HistoryScreen({
  workouts,
  exerciseLookup,
  unit,
  isGuest: _isGuest,
  onDeleteWorkout,
  onRepeatAsDraft,
  onGoToLog,
}: HistoryScreenProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [pendingDelete, setPendingDelete] = useState<WorkoutLog | null>(null);
  const [retentionOpen, setRetentionOpen] = useState(false);
  const [showTtlGuide, setShowTtlGuide] = useState(false);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number }>({ top: 100, left: 16 });
  const infoTriggerRef = useRef<HTMLButtonElement>(null);

  useOverlayBlur(retentionOpen);

  useLayoutEffect(() => {
    if (!retentionOpen) return;
    const updatePos = () => {
      if (!infoTriggerRef.current) return;
      const rect = infoTriggerRef.current.getBoundingClientRect();
      const maxLeft = Math.max(16, window.innerWidth - 368);
      setPopoverPos({
        top: Math.min(rect.bottom + 10, Math.max(16, window.innerHeight - 260)),
        left: Math.min(Math.max(16, rect.left), maxLeft),
      });
    };
    updatePos();
    window.addEventListener('resize', updatePos);
    return () => window.removeEventListener('resize', updatePos);
  }, [retentionOpen]);

  useEffect(() => {
    if (!retentionOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRetentionOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [retentionOpen]);

  const groupedByDate = useMemo(() => {
    const groups: { date: string; items: WorkoutLog[] }[] = [];
    const byDate = new Map<string, WorkoutLog[]>();
    const sorted = [...workouts].sort(compareWorkoutsDesc);
    for (const w of sorted) {
      const list = byDate.get(w.date) || [];
      list.push(w);
      byDate.set(w.date, list);
    }
    for (const [date, items] of byDate.entries()) {
      groups.push({ date, items });
    }
    return groups;
  }, [workouts]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDownloadCsv = () => {
    const csv = workoutsToCsv(workouts, exerciseLookup, unit);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `track-maxxxer-history-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-end gap-1">
            <h1 className="text-2xl font-bold tracking-tight text-white leading-tight">
              Workout History
            </h1>
            <button
              ref={infoTriggerRef}
              type="button"
              onClick={() => setRetentionOpen((v) => !v)}
              aria-label="Workout retention info"
              aria-expanded={retentionOpen}
              aria-haspopup="dialog"
              className="group min-h-[44px] min-w-[44px] -mb-2.5 -ml-1.5 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
            >
              <span className="w-[18px] h-[18px] rounded-full border-[1.5px] border-[#60A5FA] text-[#60A5FA] shadow-[0_0_8px_rgba(96,165,250,0.32)] group-hover:bg-[#60A5FA]/15 flex items-center justify-center text-[11px] font-bold leading-none transition-colors">
                i
              </span>
            </button>
          </div>
          <p className="text-sm text-[#A0A0A8] mt-1">
            Completed sessions grouped by date.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={workouts.length === 0}
          className="min-h-[44px] px-4 py-2 rounded-xl btn-secondary-glass text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Download my history (CSV)
        </button>
      </div>

      {retentionOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 glass-backdrop"
              role="presentation"
              onClick={() => setRetentionOpen(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="2-month retention rule"
              style={{ top: `${popoverPos.top}px`, left: `${popoverPos.left}px` }}
              className="fixed z-50 w-[min(22rem,calc(100vw-2rem))] rounded-2xl glass-popup popup-glow-blue p-4 space-y-2.5 text-white"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-[#E4E4EC] leading-relaxed">
                  <strong className="text-white">2-month retention rule:</strong> Uploaded workouts
                  automatically expire after 60 days. Your learned exercise ranking stats are kept
                  separately and never auto-deleted.
                </p>
                <button
                  type="button"
                  onClick={() => setRetentionOpen(false)}
                  aria-label="Close retention info"
                  className="min-h-[32px] min-w-[32px] -mt-1 -mr-1 rounded-lg flex items-center justify-center btn-secondary-glass shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowTtlGuide((v) => !v)}
                  aria-expanded={showTtlGuide}
                  className="text-xs font-semibold text-[#93C5FD] underline decoration-[#60A5FA]/50 hover:decoration-[#93C5FD] cursor-pointer"
                >
                  {showTtlGuide ? 'Hide Firestore TTL guide' : 'Firestore TTL console setup'}
                </button>
              </div>

              {showTtlGuide && (
                <div className="pt-2 border-t border-white/[0.16] text-xs text-[#E4E4EC] space-y-1 leading-relaxed">
                  <p className="font-semibold text-white">
                    Enable automatic server-side deletion via Firestore TTL:
                  </p>
                  <ol className="list-decimal list-inside space-y-0.5">
                    <li>Open Firebase Console &rarr; Build &rarr; Firestore Database.</li>
                    <li>Select your database and open the <strong className="text-white">Time-to-live (TTL)</strong> tab.</li>
                    <li>
                      Click <strong className="text-white">Create policy</strong>, enter Collection group{' '}
                      <code className="font-mono-num text-white">workouts</code> and Timestamp field{' '}
                      <code className="font-mono-num text-white">expireAt</code>.
                    </li>
                    <li>
                      Save the policy. App-load purging also runs automatically as a client-side safeguard.
                    </li>
                  </ol>
                </div>
              )}
            </div>
          </>,
          document.body
        )}

      {/* Empty State */}
      {groupedByDate.length === 0 ? (
        <div className="glass-card p-8 text-center space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white">
              No workouts logged yet
            </h2>
            <p className="text-sm text-[#A0A0A8]">
              Add exercises to a draft and upload your first session to start building your history
              and personalized ranking.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToLog}
            className="min-h-[44px] px-6 py-2 btn-primary-pill text-sm font-semibold"
          >
            Log a workout
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDate.map((group) => (
            <section key={group.date} aria-label={`Workouts on ${group.date}`} className="space-y-3">
              <h2 className="text-xs font-bold tracking-wide text-[#A0A0A8] font-mono-num">
                {group.date}
              </h2>

              <div className="space-y-3">
                {group.items.map((w) => {
                  const isExpanded = Boolean(expandedIds[w.id]);
                  const totalSets = w.exercises.reduce((s, e) => s + e.sets.length, 0);
                  const daysLeft = daysUntilExpiry(w.expireAt);

                  return (
                    <article
                      key={w.id}
                      className="glass-card glass-card-interactive overflow-hidden"
                    >
                      <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => toggleExpand(w.id)}
                          aria-expanded={isExpanded}
                          className="flex-1 min-w-0 text-left flex items-center justify-between gap-3 min-h-[44px] cursor-pointer"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-sm sm:text-base font-bold tracking-tight text-white truncate">
                              {w.exercises
                                .slice(0, 3)
                                .map((e) => exerciseLookup.get(e.exerciseId)?.name ?? e.exerciseId)
                                .join(', ')}
                              {w.exercises.length > 3 ? ` +${w.exercises.length - 3} more` : ''}
                            </div>
                            <div className="text-xs text-[#A0A0A8] font-mono-num tabular-nums flex flex-wrap items-center gap-x-2">
                              {(w.time || (typeof w.durationSeconds === 'number' && w.durationSeconds > 0)) && (
                                <>
                                  <span className="font-semibold text-white">
                                    {w.time ? w.time : ''}
                                    {w.time && typeof w.durationSeconds === 'number' && w.durationSeconds > 0
                                      ? ' · '
                                      : ''}
                                    {typeof w.durationSeconds === 'number' && w.durationSeconds > 0
                                      ? formatWorkoutDuration(w.durationSeconds)
                                      : ''}
                                  </span>
                                  <span aria-hidden="true" className="text-[#6E6E77]">·</span>
                                </>
                              )}
                              <span>
                                {w.exercises.length} exercise{w.exercises.length === 1 ? '' : 's'} ·{' '}
                                {totalSets} set{totalSets === 1 ? '' : 's'}
                              </span>
                              <span aria-hidden="true" className="text-[#6E6E77]">·</span>
                              <span
                                className={`inline-flex items-center gap-1 ${
                                  daysLeft <= 7 ? 'text-white font-semibold' : 'text-[#A0A0A8]'
                                }`}
                              >
                                <Clock className="w-3 h-3 text-[#6E6E77]" aria-hidden="true" />
                                expires in {daysLeft} day{daysLeft === 1 ? '' : 's'}
                              </span>
                            </div>
                          </div>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4 text-[#A0A0A8] shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[#6E6E77] shrink-0" />
                          )}
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onRepeatAsDraft(w)}
                            className="min-h-[40px] px-3 rounded-xl btn-secondary-glass text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            Repeat as draft
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(w)}
                            aria-label={`Delete workout from ${w.date}`}
                            className="min-h-[40px] min-w-[40px] rounded-xl btn-danger-glass flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="px-4 pb-4 pt-3 border-t border-white/[0.12] space-y-3 bg-[#121215]/70">
                          {w.note && (
                            <p className="text-xs text-[#A0A0A8] italic">
                              &ldquo;{w.note}&rdquo;
                            </p>
                          )}
                          <div className="space-y-3">
                            {w.exercises.map((ex, i) => {
                              const meta = exerciseLookup.get(ex.exerciseId);
                              return (
                                <div key={`${ex.exerciseId}-${i}`} className="space-y-1">
                                  <div className="text-xs font-bold text-white">
                                    {meta?.name ?? ex.exerciseId}
                                  </div>
                                  <div className="space-y-0.5 pl-2">
                                    {ex.sets.map((s, sIdx) => (
                                      <div
                                        key={sIdx}
                                        className="text-xs font-mono-num tabular-nums text-[#A0A0A8]"
                                      >
                                        Set {sIdx + 1}:{' '}
                                        <span className="text-white font-semibold">
                                          {formatSetSummary(s, unit, meta?.equipment)}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this workout log?"
        description="It will be removed from your history. You can undo right after deleting."
        confirmLabel="Delete workout"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          const target = pendingDelete;
          setPendingDelete(null);
          if (target) {
            await onDeleteWorkout(target);
          }
        }}
      />
    </div>
  );
}

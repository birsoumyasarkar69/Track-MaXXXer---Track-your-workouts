import { Check, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ALL_MUSCLES, type MuscleGroup, type UserStats, type WeeklySchedule } from '../types';
import { suggestScheduleFromHistory, WEEKDAY_NAMES } from '../utils/ranking';
import { ConfirmDialog } from './ConfirmDialog';

interface ScheduleScreenProps {
  schedule: WeeklySchedule | null;
  userStats: UserStats;
  onSaveSchedule: (next: WeeklySchedule) => Promise<void>;
  onClearSchedule: () => Promise<void>;
}

const ORDERED_WEEKDAYS = [1, 2, 3, 4, 5, 6, 0]; // Monday .. Sunday

function buildEditableSchedule(existing: WeeklySchedule | null): WeeklySchedule {
  const out: WeeklySchedule = {};
  for (const d of ORDERED_WEEKDAYS) {
    const entry = existing?.[d];
    out[d] = entry
      ? { isRestDay: Boolean(entry.isRestDay), muscles: [...entry.muscles] }
      : { isRestDay: false, muscles: [] };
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
    return ea.muscles.every((m) => setB.has(m));
  });
}

export function ScheduleScreen({
  schedule,
  userStats,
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

  useEffect(() => {
    setDraftSchedule(buildEditableSchedule(schedule));
  }, [schedule]);

  const savedBaseline = useMemo(() => buildEditableSchedule(schedule), [schedule]);
  const hasMadeSchedule = useMemo(() => hasScheduleConfigured(draftSchedule), [draftSchedule]);
  const hasUnsavedChanges = useMemo(
    () => !areSchedulesEqual(draftSchedule, savedBaseline),
    [draftSchedule, savedBaseline]
  );
  const showSaveButton = hasMadeSchedule && hasUnsavedChanges;

  const toggleMuscle = (weekday: number, muscle: MuscleGroup) => {
    setDraftSchedule((prev) => {
      const current = prev[weekday] || { isRestDay: false, muscles: [] };
      const exists = current.muscles.includes(muscle);
      const nextMuscles = exists
        ? current.muscles.filter((m) => m !== muscle)
        : [...current.muscles, muscle];
      return {
        ...prev,
        [weekday]: {
          isRestDay: false,
          muscles: nextMuscles,
        },
      };
    });
    setSavedNotice(false);
  };

  const toggleRestDay = (weekday: number) => {
    setDraftSchedule((prev) => {
      const current = prev[weekday] || { isRestDay: false, muscles: [] };
      const nextRest = !current.isRestDay;
      return {
        ...prev,
        [weekday]: {
          isRestDay: nextRest,
          muscles: nextRest ? [] : current.muscles,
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

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Weekly Schedule
            </h1>
            <span className="text-xs font-semibold text-[#6E6E77]">
              · OPTIONAL
            </span>
          </div>
          <p className="text-sm text-[#A0A0A8]">
            Optional — Track MaXXXer learns your weekday habits automatically and works fully without a
            schedule. Set one if you want a &ldquo;Suggested for today&rdquo; section on the Log
            screen.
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
                    return (
                      <button
                        key={muscle}
                        type="button"
                        aria-pressed={active}
                        aria-label={`${dayName} ${muscle}`}
                        onClick={() => toggleMuscle(weekday, muscle)}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold capitalize border transition-colors cursor-pointer ${
                          active
                            ? 'bg-white border-white text-[#0A0A0B]'
                            : 'bg-white/[0.05] border-white/[0.16] text-[#A0A0A8] hover:text-white hover:border-white/40'
                        }`}
                      >
                        {muscle}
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

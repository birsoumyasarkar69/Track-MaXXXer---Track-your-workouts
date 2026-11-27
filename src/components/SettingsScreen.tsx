import type { User } from 'firebase/auth';
import { LogOut, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Exercise, UserSettings } from '../types';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsScreenProps {
  user: User | null;
  isGuest: boolean;
  settings: UserSettings;
  customExercises: Exercise[];
  onUpdateSettings: (next: UserSettings) => void;
  onOpenCustomExercise: () => void;
  onDeleteCustomExercise: (exerciseId: string) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onResetLearnedData: () => Promise<void>;
  onDeleteAllData: () => Promise<void>;
}

export function SettingsScreen({
  user,
  isGuest,
  settings,
  customExercises,
  onUpdateSettings,
  onOpenCustomExercise,
  onDeleteCustomExercise,
  onGoogleSignIn,
  onSignOut,
  onResetLearnedData,
  onDeleteAllData,
}: SettingsScreenProps) {
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmDeleteAllOpen, setConfirmDeleteAllOpen] = useState(false);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Settings</h1>
        <p className="text-sm text-[#A0A0A8]">
          Units, workout preferences, custom exercises, and data controls.
        </p>
      </div>

      {/* Account */}
      <section className="glass-card glass-card-interactive p-5 space-y-4">
        <h2 className="text-sm font-bold text-white">Account</h2>
        {isGuest || !user ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-white">
                Guest Session (memory only)
              </div>
              <p className="text-xs text-[#A0A0A8]">
                Sign in with Google to sync drafts, history, and learned ranking across devices.
              </p>
            </div>
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="min-h-[44px] px-5 py-2 btn-primary-pill text-xs font-semibold whitespace-nowrap"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-white">
                {user.displayName || 'Google User'}
              </div>
              <div className="text-xs text-[#A0A0A8]">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] px-4 py-2 rounded-xl btn-secondary-glass text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        )}
      </section>

      {/* Preferences */}
      <section className="glass-card glass-card-interactive divide-y divide-white/[0.1]">
        {/* Unit kg / lb */}
        <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-white">
              Weight unit
            </div>
            <div className="text-xs text-[#A0A0A8]">
              Used for set weights, PRs, and CSV export.
            </div>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.06] border border-white/[0.14] shrink-0">
            {(['kg', 'lb'] as const).map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={settings.unit === u}
                onClick={() => onUpdateSettings({ ...settings, unit: u })}
                className={`min-h-[36px] min-w-[48px] px-3 rounded-lg text-xs font-semibold uppercase transition-colors cursor-pointer ${
                  settings.unit === u
                    ? 'bg-white text-[#0A0A0B] shadow-xs'
                    : 'text-[#A0A0A8] hover:text-white'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        {/* Intensity RPE on/off */}
        <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-white">
              Intensity selector (RPE 1–10)
            </div>
            <div className="text-xs text-[#A0A0A8]">
              Show effort scale by default in the set builder.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.showIntensity}
            aria-label="Toggle intensity selector"
            onClick={() =>
              onUpdateSettings({ ...settings, showIntensity: !settings.showIntensity })
            }
            className={`min-h-[36px] px-4 rounded-xl text-xs font-semibold transition-colors shrink-0 cursor-pointer ${
              settings.showIntensity
                ? 'bg-white text-[#0A0A0B]'
                : 'btn-secondary-glass text-[#A0A0A8]'
            }`}
          >
            {settings.showIntensity ? 'On' : 'Off'}
          </button>
        </div>

        {/* Default rest timer */}
        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-white">
                Default rest timer
              </div>
              <div className="text-xs text-[#A0A0A8]">
                Starting duration from 1 to 10 minutes.
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.06] border border-white/[0.14] shrink-0">
              {[
                { label: '1m', sec: 60 },
                { label: '3m', sec: 180 },
                { label: '5m', sec: 300 },
                { label: '10m', sec: 600 },
              ].map((p) => (
                <button
                  key={p.sec}
                  type="button"
                  aria-pressed={settings.restSeconds === p.sec}
                  onClick={() => onUpdateSettings({ ...settings, restSeconds: p.sec })}
                  className={`min-h-[36px] px-3 rounded-lg font-mono-num text-xs font-semibold transition-colors cursor-pointer ${
                    settings.restSeconds === p.sec
                      ? 'bg-white text-[#0A0A0B] shadow-xs'
                      : 'text-[#A0A0A8] hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="range"
              min={60}
              max={600}
              step={30}
              value={Math.max(60, Math.min(600, settings.restSeconds))}
              aria-label="Default rest timer duration (1 to 10 minutes)"
              onChange={(e) =>
                onUpdateSettings({ ...settings, restSeconds: Number(e.target.value) })
              }
              className="flex-1 accent-white cursor-pointer"
            />
            <span className="font-mono-num text-xs font-bold text-white w-12 text-right tabular-nums">
              {Math.floor(settings.restSeconds / 60)}:
              {String(settings.restSeconds % 60).padStart(2, '0')}
            </span>
          </div>
        </div>
      </section>

      {/* Custom Exercises */}
      <section className="glass-card glass-card-interactive p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">
              Custom Exercises ({customExercises.length})
            </h2>
            <p className="text-xs text-[#A0A0A8]">
              Add movements not included in the 200-exercise library.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCustomExercise}
            className="min-h-[40px] px-4 btn-primary-pill text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add custom
          </button>
        </div>

        {customExercises.length === 0 ? (
          <p className="text-xs text-[#A0A0A8]">
            No custom exercises added yet.
          </p>
        ) : (
          <ul className="divide-y divide-white/[0.1]">
            {customExercises.map((ex) => (
              <li key={ex.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    {ex.name}
                  </div>
                  <div className="text-xs text-[#A0A0A8] capitalize">
                    {ex.primaryMuscle} · {ex.equipment}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteCustomExercise(ex.id)}
                  aria-label={`Delete custom exercise ${ex.name}`}
                  className="min-h-[40px] min-w-[40px] rounded-xl btn-danger-glass flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Danger Zone */}
      <section className="glass-card border-[#F87171]/30 p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-white">
            Learned Data &amp; Account Wipe
          </h2>
          <p className="text-xs text-[#A0A0A8]">
            Resetting learned data clears your personalized ranking counters back to popularity
            order. Deleting all data removes history, drafts, schedule, custom exercises, and stats.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="min-h-[44px] px-4 py-2 rounded-xl btn-secondary-glass text-xs font-semibold"
          >
            Reset learned data
          </button>
          <button
            type="button"
            onClick={() => setConfirmDeleteAllOpen(true)}
            className="min-h-[44px] px-5 py-2 btn-danger-solid text-xs font-semibold"
          >
            Delete all my data
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset learned ranking data?"
        description="Your exercise list will revert to global popularity order until you log new workouts. Your saved workout history will remain intact."
        confirmLabel="Reset learned data"
        destructive
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={async () => {
          setConfirmResetOpen(false);
          await onResetLearnedData();
        }}
      />

      <ConfirmDialog
        open={confirmDeleteAllOpen}
        title="Delete all your Track MaXXXer data?"
        description="This permanently deletes all workout logs, drafts, learned stats, schedules, custom exercises, and settings."
        confirmLabel="Delete everything"
        destructive
        onCancel={() => setConfirmDeleteAllOpen(false)}
        onConfirm={async () => {
          setConfirmDeleteAllOpen(false);
          await onDeleteAllData();
        }}
      />
      <div className="sm:hidden flex justify-end pt-1">
        <span className="text-[11px] text-[#6E6E77] select-none">Made by Birsoumya</span>
      </div>
    </div>
  );
}

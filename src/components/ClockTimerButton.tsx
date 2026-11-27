import { Clock, Pause, Play, RotateCcw, Square, Timer, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatClockSeconds } from '../utils/timers';
import { useOverlayBlur } from './OverlayContext';

export interface RestTimerControl {
  duration: number;
  remaining: number;
  running: boolean;
  finished: boolean;
  onStartPause: () => void;
  onReset: () => void;
  onSelectDuration: (sec: number) => void;
  onAdjust: (delta: number) => void;
}

export interface WorkoutTimerControl {
  elapsedSeconds: number;
  running: boolean;
  onStart: () => void;
  onStop: () => void;
  onReset: () => void;
}

interface ClockTimerButtonProps {
  rest: RestTimerControl;
  workout: WorkoutTimerControl;
  variant?: 'mobile-header' | 'desktop-corner';
}

const PRESETS = [
  { label: '1m', sec: 60 },
  { label: '3m', sec: 180 },
  { label: '5m', sec: 300 },
  { label: '10m', sec: 600 },
];

export function ClockTimerButton({
  rest,
  workout,
  variant = 'desktop-corner',
}: ClockTimerButtonProps) {
  const [open, setOpen] = useState(false);
  const [activeOption, setActiveOption] = useState<'rest' | 'workout'>('rest');
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [popupPos, setPopupPos] = useState<{ top: number; right: number }>({ top: 64, right: 16 });
  const triggerRef = useRef<HTMLButtonElement>(null);

  useOverlayBlur(open);

  useEffect(() => {
    if (!open) return;
    if (workout.running && !rest.running) {
      setActiveOption('workout');
    }
  }, [open, workout.running, rest.running]);

  useLayoutEffect(() => {
    if (!open) return;
    const updatePos = () => {
      const mobile = window.innerWidth < 640;
      setIsMobileViewport(mobile);
      if (mobile || !triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const maxTop = Math.max(16, window.innerHeight - 400);
      setPopupPos({
        top: Math.max(16, Math.min(rect.bottom + 10, maxTop)),
        right: Math.max(16, window.innerWidth - rect.right),
      });
    };
    updatePos();
    window.addEventListener('resize', updatePos);
    return () => window.removeEventListener('resize', updatePos);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const hasActiveTimer = rest.running || rest.finished || workout.running;
  const activeStatusLabel = workout.running
    ? `Workout ${formatClockSeconds(workout.elapsedSeconds)}`
    : rest.running
      ? `Rest ${formatClockSeconds(rest.remaining)}`
      : rest.finished
        ? 'Rest done'
        : workout.elapsedSeconds > 0
          ? `Workout ${formatClockSeconds(workout.elapsedSeconds)}`
          : null;

  return (
    <div className="relative inline-flex items-center gap-2.5 shrink-0">
      {variant === 'desktop-corner' && activeStatusLabel && (
        <span
          className={`text-xs font-mono-num tabular-nums font-semibold ${
            workout.running || rest.finished ? 'text-[#34D399]' : 'text-[#A0A0A8]'
          }`}
        >
          {activeStatusLabel}
        </span>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open rest and workout timers"
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`relative flex items-center justify-center rounded-xl btn-secondary-glass ${
          variant === 'mobile-header' ? 'min-h-[38px] min-w-[38px]' : 'min-h-[44px] min-w-[44px]'
        }`}
      >
        <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-white" aria-hidden="true" />
        {hasActiveTimer && (
          <span
            aria-hidden="true"
            className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
              rest.finished
                ? 'bg-[#34D399]'
                : workout.running
                  ? 'bg-[#34D399] animate-pulse'
                  : 'bg-white animate-pulse'
            }`}
          />
        )}
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50 glass-backdrop"
              role="presentation"
              onClick={() => setOpen(false)}
            />
            <div
              className={
                isMobileViewport
                  ? 'fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none'
                  : 'contents'
              }
              role="presentation"
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Rest timer and workout timer"
                style={
                  isMobileViewport
                    ? undefined
                    : { top: `${popupPos.top}px`, right: `${popupPos.right}px` }
                }
                className={
                  isMobileViewport
                    ? 'pointer-events-auto w-full max-w-[21.5rem] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl glass-popup p-4 space-y-3.5 text-white'
                    : 'fixed z-50 w-[min(21.5rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl glass-popup p-4 space-y-3.5 text-white'
                }
              >
              {/* Popover Header */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold tracking-tight text-white">Timers</span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close timers popup"
                  className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center btn-secondary-glass"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Two Options Switcher */}
              <div
                role="tablist"
                aria-label="Timer options"
                className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.06] border border-white/[0.14]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeOption === 'rest'}
                  onClick={() => setActiveOption('rest')}
                  className={`min-h-[44px] px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                    activeOption === 'rest'
                      ? 'bg-white text-[#0A0A0B] shadow-xs'
                      : 'text-[#A0A0A8] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Rest Timer</span>
                  </div>
                  <div
                    className={`mt-0.5 text-[11px] font-mono-num tabular-nums ${
                      activeOption === 'rest'
                        ? rest.finished
                          ? 'text-emerald-700 font-semibold'
                          : 'text-[#0A0A0B]/75'
                        : rest.finished
                          ? 'text-[#34D399]'
                          : 'text-[#A0A0A8]'
                    }`}
                  >
                    {rest.finished ? 'Done!' : formatClockSeconds(rest.remaining)}
                    {rest.running ? ' · Active' : ''}
                  </div>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeOption === 'workout'}
                  onClick={() => setActiveOption('workout')}
                  className={`min-h-[44px] px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                    activeOption === 'workout'
                      ? 'bg-white text-[#0A0A0B] shadow-xs'
                      : 'text-[#A0A0A8] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <Clock
                      className={`w-3.5 h-3.5 shrink-0 ${
                        workout.running && activeOption !== 'workout' ? 'text-[#34D399]' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>Workout Timer</span>
                  </div>
                  <div
                    className={`mt-0.5 text-[11px] font-mono-num tabular-nums ${
                      activeOption === 'workout'
                        ? 'text-[#0A0A0B]/75'
                        : workout.running
                          ? 'text-[#34D399]'
                          : 'text-[#A0A0A8]'
                    }`}
                  >
                    {formatClockSeconds(workout.elapsedSeconds)}
                    {workout.running ? ' · Live' : ''}
                  </div>
                </button>
              </div>

              {/* Option 1: Rest Timer */}
              {activeOption === 'rest' ? (
                <div role="tabpanel" aria-label="Rest Timer" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono-num text-2xl font-bold tracking-tight tabular-nums ${
                        rest.finished ? 'text-[#34D399]' : 'text-white'
                      }`}
                    >
                      {rest.finished ? 'Rest complete' : formatClockSeconds(rest.remaining)}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => rest.onAdjust(-30)}
                        aria-label="Subtract 30 seconds"
                        className="min-h-[36px] px-2.5 rounded-lg btn-secondary-glass text-xs font-semibold"
                      >
                        -30s
                      </button>
                      <button
                        type="button"
                        onClick={() => rest.onAdjust(30)}
                        aria-label="Add 30 seconds"
                        className="min-h-[36px] px-2.5 rounded-lg btn-secondary-glass text-xs font-semibold"
                      >
                        +30s
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <input
                      type="range"
                      min={60}
                      max={600}
                      step={30}
                      value={Math.max(60, rest.duration)}
                      aria-label="Rest timer duration (1 to 10 minutes)"
                      onChange={(e) => rest.onSelectDuration(Number(e.target.value))}
                      className="w-full accent-white cursor-pointer"
                    />
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-[#6E6E77]">
                      <span>1m</span>
                      <span>5m</span>
                      <span>10m</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {PRESETS.map((p) => (
                      <button
                        key={p.sec}
                        type="button"
                        onClick={() => rest.onSelectDuration(p.sec)}
                        className={`min-h-[36px] rounded-lg text-xs font-semibold font-mono-num transition-colors cursor-pointer ${
                          rest.duration === p.sec
                            ? 'bg-white text-[#0A0A0B]'
                            : 'btn-secondary-glass text-[#A0A0A8]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={rest.onStartPause}
                      className={`flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold flex items-center justify-center gap-2 ${
                        rest.running ? 'rounded-full btn-secondary-glass' : 'btn-green-pill'
                      }`}
                    >
                      {rest.running ? (
                        <>
                          <Pause className="w-4 h-4" aria-hidden="true" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" aria-hidden="true" />{' '}
                          {rest.remaining < rest.duration && rest.remaining > 0 ? 'Resume' : 'Start'}
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={rest.onReset}
                      aria-label="Reset rest timer"
                      className="min-h-[44px] min-w-[44px] px-3 rounded-xl btn-secondary-glass flex items-center justify-center"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : (
                /* Option 2: Workout Duration Timer */
                <div role="tabpanel" aria-label="Workout Timer" className="space-y-3">
                  <div className="glass-card p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#D0D0D8]">
                        Workout Duration
                      </span>
                      {workout.running && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#34D399]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] animate-pulse" />
                          Live
                        </span>
                      )}
                    </div>
                    <div
                      data-testid="workout-timer-display"
                      className="font-mono-num text-3xl font-bold tracking-tight tabular-nums text-white"
                    >
                      {formatClockSeconds(workout.elapsedSeconds)}
                    </div>
                    <p className="text-xs text-[#D0D0D8]">
                      {workout.running
                        ? 'Timer is running — stops automatically when you upload your workout.'
                        : workout.elapsedSeconds > 0
                          ? 'Timer stopped — duration will appear beside your uploaded workout.'
                          : 'Start to track your session. Stops automatically when you upload.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {workout.running ? (
                      <button
                        type="button"
                        onClick={workout.onStop}
                        className="flex-1 min-h-[44px] px-4 py-2 btn-danger-solid text-sm font-semibold flex items-center justify-center gap-2"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        Stop
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={workout.onStart}
                        className="flex-1 min-h-[44px] px-4 py-2 btn-green-pill text-sm font-semibold flex items-center justify-center gap-2"
                      >
                        <Play className="w-4 h-4" aria-hidden="true" />
                        {workout.elapsedSeconds > 0 ? 'Resume' : 'Start'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={workout.onReset}
                      disabled={!workout.running && workout.elapsedSeconds === 0}
                      aria-label="Reset workout timer"
                      className="min-h-[44px] min-w-[44px] px-3 rounded-xl btn-secondary-glass flex items-center justify-center"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
              </div>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}

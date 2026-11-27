import { Calendar, CheckCircle2, ClipboardList, Trophy, Upload } from 'lucide-react';
import { useDemoTimeline } from './useDemoPlayback';
import type { FeatureDemoProps } from './FeatureSearchDemo';

export function FeaturePlanDemo({ active, videoSrc }: FeatureDemoProps) {
  // 30 ticks * 250ms = 7.5s loop
  const { tick, reducedMotion } = useDemoTimeline({
    active,
    totalTicks: 30,
    tickMs: 250,
    staticTick: 24,
  });

  if (videoSrc) {
    return (
      <video
        src={videoSrc}
        autoPlay={!reducedMotion}
        muted
        loop
        playsInline
        aria-label="Weekly schedule, draft workout, and history preview"
        className="w-full h-full object-cover rounded-2xl"
      />
    );
  }

  // Stage 0 (0..9): Weekly Schedule timetable
  // Stage 1 (10..20): Draft review with AM/PM time & editable sets + Upload ripple
  // Stage 2 (21..29): Saved in History with PR summary
  const stage: 'schedule' | 'draft' | 'history' =
    tick < 10 ? 'schedule' : tick < 21 ? 'draft' : 'history';
  const showUploadRipple = tick >= 18 && tick <= 20;

  return (
    <div
      className="w-full h-full bg-[#0A0A0B]/95 border border-white/[0.16] rounded-xl lg:rounded-2xl p-3 lg:p-5 flex flex-col justify-between select-none overflow-hidden"
      aria-hidden="true"
    >
      {/* Top Stage Stepper */}
      <div className="flex items-center justify-between gap-2 pb-2 lg:pb-3 border-b border-white/[0.12] text-[11px] lg:text-xs">
        <div className="flex items-center gap-2 lg:gap-3">
          <span
            className={`flex items-center gap-1 lg:gap-1.5 font-semibold transition-opacity duration-300 ${
              stage === 'schedule' ? 'text-white opacity-100' : 'text-[#6E6E77] opacity-65'
            }`}
          >
            <Calendar className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
            Schedule
          </span>
          <span className="text-[#6E6E77]">/</span>
          <span
            className={`flex items-center gap-1 lg:gap-1.5 font-semibold transition-opacity duration-300 ${
              stage === 'draft' ? 'text-white opacity-100' : 'text-[#6E6E77] opacity-65'
            }`}
          >
            <ClipboardList className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
            Draft
          </span>
          <span className="text-[#6E6E77]">/</span>
          <span
            className={`flex items-center gap-1 lg:gap-1.5 font-semibold transition-opacity duration-300 ${
              stage === 'history' ? 'text-white opacity-100' : 'text-[#6E6E77] opacity-65'
            }`}
          >
            <CheckCircle2 className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
            History
          </span>
        </div>
      </div>

      {/* Stage Body */}
      <div className="flex-1 flex flex-col justify-center py-2 lg:py-3">
        {stage === 'schedule' && (
          <div className="space-y-1.5 lg:space-y-2 transition-all duration-300">
            {[
              { day: 'Monday', split: 'Chest · Triceps', activeDay: true },
              { day: 'Tuesday', split: 'Back · Biceps', activeDay: false },
              { day: 'Wednesday', split: 'Rest day', activeDay: false },
              { day: 'Thursday', split: 'Quads · Hamstrings', activeDay: false },
            ].map((row) => (
              <div
                key={row.day}
                className={`rounded-lg lg:rounded-xl px-3 py-2 lg:px-3.5 lg:py-2.5 border flex items-center justify-between text-[11px] lg:text-xs ${
                  row.activeDay
                    ? 'bg-white/[0.14] border-white/40 text-white'
                    : 'bg-[rgba(120,120,130,0.14)] border-white/[0.16] text-[#A0A0A8]'
                }`}
              >
                <span className="font-semibold">{row.day}</span>
                <span className={row.activeDay ? 'text-white' : 'text-[#A0A0A8]'}>
                  {row.split}
                </span>
              </div>
            ))}
          </div>
        )}

        {stage === 'draft' && (
          <div className="space-y-2 lg:space-y-3 transition-all duration-300">
            <div className="flex items-center justify-between text-[11px] lg:text-xs text-[#A0A0A8]">
              <span>Mon, Nov 23</span>
              <span className="font-mono-num text-white">07:15 AM</span>
            </div>

            <div className="space-y-1.5 lg:space-y-2">
              <div className="rounded-lg lg:rounded-xl px-3 py-2 lg:px-3.5 lg:py-2.5 bg-[rgba(120,120,130,0.14)] border border-white/[0.16] flex items-center justify-between text-[11px] lg:text-xs">
                <div className="min-w-0 pr-2">
                  <div className="font-semibold text-white truncate">Barbell Bench Press</div>
                  <div className="text-[#A0A0A8] font-mono-num">82.5 kg × 8 · 3 sets</div>
                </div>
                <span className="text-white font-semibold shrink-0">Edit</span>
              </div>
              <div className="rounded-lg lg:rounded-xl px-3 py-2 lg:px-3.5 lg:py-2.5 bg-[rgba(120,120,130,0.14)] border border-white/[0.16] flex items-center justify-between text-[11px] lg:text-xs">
                <div className="min-w-0 pr-2">
                  <div className="font-semibold text-white truncate">Weighted Dip</div>
                  <div className="text-[#A0A0A8] font-mono-num">Bodyweight +10 kg × 10</div>
                </div>
                <span className="text-white font-semibold shrink-0">Edit</span>
              </div>
            </div>

            <div className="relative">
              <div className="h-9 lg:h-10 rounded-full bg-[#34D399] text-[#0A0A0B] shadow-[0_0_18px_rgba(52,211,153,0.3)] text-[11px] lg:text-xs font-semibold flex items-center justify-center gap-2">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload workout</span>
              </div>
              {showUploadRipple && !reducedMotion && (
                <span className="pointer-events-none absolute inset-0 m-auto w-7 h-7 lg:w-8 lg:h-8 rounded-full border-2 border-white animate-tap-ripple" />
              )}
            </div>
          </div>
        )}

        {stage === 'history' && (
          <div className="space-y-3 transition-all duration-300">
            <div className="rounded-xl lg:rounded-2xl bg-[rgba(120,120,130,0.16)] border border-[#34D399]/40 p-3.5 lg:p-4 space-y-2">
              <div className="flex items-center justify-between text-[11px] lg:text-xs">
                <span className="font-bold text-white">Nov 23 · 07:15 AM</span>
                <span className="font-mono-num text-[#34D399] flex items-center gap-1 font-semibold">
                  <Trophy className="w-3.5 h-3.5" />
                  New PR
                </span>
              </div>
              <div className="text-[11px] lg:text-xs text-[#A0A0A8]">2 exercises · 6 sets · 1,980 kg volume</div>
              <div className="pt-2 border-t border-white/[0.12] flex items-center justify-between text-[11px] lg:text-xs text-[#D0D0D8]">
                <span>Barbell Bench Press</span>
                <span className="font-mono-num font-semibold text-white">82.5 kg × 8</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer note */}
      <div className="pt-2 border-t border-white/[0.12] flex items-center justify-between text-[11px] lg:text-xs text-[#A0A0A8]">
        <span className="truncate">60-day history · Instant CSV export</span>
        <span className="font-mono-num text-white shrink-0">AM / PM</span>
      </div>
    </div>
  );
}

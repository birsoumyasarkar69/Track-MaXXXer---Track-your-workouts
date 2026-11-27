import { Check, Copy, Plus } from 'lucide-react';
import { useDemoTimeline } from './useDemoPlayback';
import type { FeatureDemoProps } from './FeatureSearchDemo';

export function FeatureLogDemo({ active, videoSrc }: FeatureDemoProps) {
  // 28 ticks * 250ms = 7.0s loop
  const { tick, reducedMotion } = useDemoTimeline({
    active,
    totalTicks: 28,
    tickMs: 250,
    staticTick: 22,
  });

  if (videoSrc) {
    return (
      <video
        src={videoSrc}
        autoPlay={!reducedMotion}
        muted
        loop
        playsInline
        aria-label="Log sets in seconds preview"
        className="w-full h-full object-cover rounded-2xl"
      />
    );
  }

  // Timeline:
  // 0..3:   Last session bar visible, empty Set 1
  // 4..7:   Copy Last tap ripple -> Set 1 & Set 2 auto-fill 80 kg x 8
  // 8..13:  Progressive overload nudge -> 82.5 kg, RPE 8 selected
  // 14..20: Add Set -> Set 3 82.5 kg x 8, RPE 9 appears cleanly
  // 21..26: Tap Add to Draft -> confirmation state
  const copied = tick >= 5;
  const showCopyRipple = tick >= 4 && tick <= 6;
  const progressiveWeight = tick >= 10 ? '82.5' : '80';
  const showSet3 = tick >= 15;
  const savedToDraft = tick >= 22;
  const showSaveRipple = tick >= 21 && tick <= 23;

  const sets = copied
    ? [
        { num: 1, weight: progressiveWeight, reps: '8', rpe: tick >= 11 ? '8' : '—' },
        { num: 2, weight: '80', reps: '8', rpe: tick >= 12 ? '8' : '—' },
        ...(showSet3 ? [{ num: 3, weight: '82.5', reps: '8', rpe: '9' }] : []),
      ]
    : [{ num: 1, weight: '0', reps: '0', rpe: '—' }];

  return (
    <div
      className="w-full h-full bg-[#0A0A0B]/95 border border-white/[0.16] rounded-xl lg:rounded-2xl p-3 lg:p-5 flex flex-col justify-between select-none overflow-hidden"
      aria-hidden="true"
    >
      <div className="space-y-2 lg:space-y-3">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs lg:text-sm font-bold text-white truncate">Barbell Bench Press</div>
            <div className="text-[11px] lg:text-xs text-[#A0A0A8]">chest · Barbell</div>
          </div>
          <span className="font-mono-num text-[11px] lg:text-xs font-semibold text-[#34D399] shrink-0">
            PR · 85 kg
          </span>
        </div>

        {/* Last Session Banner + Copy Last button */}
        <div className="rounded-lg lg:rounded-xl bg-[rgba(120,120,130,0.16)] border border-white/[0.18] px-2.5 py-2 lg:px-3 lg:py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] lg:text-[11px] font-medium text-[#A0A0A8]">Last session</div>
            <div className="font-mono-num text-[11px] lg:text-xs text-white truncate">
              80 kg × 8 · 80 kg × 8
            </div>
          </div>

          <div className="relative shrink-0">
            <div
              className={`px-2 py-1 lg:px-2.5 lg:py-1.5 rounded-md lg:rounded-lg text-[11px] lg:text-xs font-semibold flex items-center gap-1 transition-colors duration-200 ${
                copied
                  ? 'bg-white text-[#0A0A0B] border border-white'
                  : 'bg-white/[0.08] text-white border border-white/20'
              }`}
            >
              <Copy className="w-3 h-3" />
              <span>Copy last</span>
            </div>
            {showCopyRipple && !reducedMotion && (
              <span className="pointer-events-none absolute inset-0 m-auto w-6 h-6 lg:w-7 lg:h-7 rounded-full border-2 border-white animate-tap-ripple" />
            )}
          </div>
        </div>

        {/* Sets Table */}
        <div className="space-y-1 lg:space-y-1.5">
          <div className="grid grid-cols-12 text-[10px] lg:text-[11px] font-medium text-[#6E6E77] px-2">
            <span className="col-span-2">Set</span>
            <span className="col-span-4">Weight</span>
            <span className="col-span-3">Reps</span>
            <span className="col-span-3 text-right">RPE</span>
          </div>

          {sets.map((s) => (
            <div
              key={s.num}
              className="grid grid-cols-12 items-center px-2.5 py-1.5 lg:py-2 rounded-lg lg:rounded-xl bg-[rgba(120,120,130,0.14)] border border-white/[0.16] text-[11px] lg:text-xs font-mono-num transition-all duration-300"
            >
              <span className="col-span-2 text-[#A0A0A8]">#{s.num}</span>
              <span className="col-span-4 text-white font-semibold">{s.weight} kg</span>
              <span className="col-span-3 text-white">{s.reps}</span>
              <span
                className={`col-span-3 text-right font-semibold ${
                  s.rpe !== '—' ? 'text-white' : 'text-[#6E6E77]'
                }`}
              >
                {s.rpe}
              </span>
            </div>
          ))}
        </div>

        {/* Quick Intensity (RPE) Selector Preview */}
        <div className="pt-0.5 flex items-center justify-between gap-2 text-[10px] lg:text-[11px]">
          <span className="text-[#A0A0A8] font-medium">Intensity (RPE)</span>
          <div className="flex items-center gap-1 font-mono-num">
            {[6, 7, 8, 9, 10].map((val) => {
              const activeRpe = (tick >= 15 && val === 9) || (tick >= 10 && tick < 15 && val === 8);
              return (
                <span
                  key={val}
                  className={`w-5 h-5 lg:w-6 lg:h-6 rounded-md flex items-center justify-center border transition-colors ${
                    activeRpe
                      ? 'bg-white border-white text-[#0A0A0B] font-bold'
                      : 'bg-white/[0.06] border-white/[0.14] text-[#A0A0A8]'
                  }`}
                >
                  {val}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Save CTA */}
      <div className="relative pt-1.5">
        <div
          className={`w-full h-9 lg:h-10 rounded-full flex items-center justify-center gap-1.5 text-[11px] lg:text-xs font-semibold transition-all duration-300 ${
            savedToDraft
              ? 'bg-[#34D399] text-[#0A0A0B] shadow-[0_0_18px_rgba(52,211,153,0.3)]'
              : 'bg-white text-[#0A0A0B] shadow-[0_0_20px_rgba(255,255,255,0.25)]'
          }`}
        >
          {savedToDraft ? (
            <>
              <Check className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
              <span>Added {sets.length} sets to draft</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
              <span>Add to draft ({sets.length} {sets.length === 1 ? 'set' : 'sets'})</span>
            </>
          )}
        </div>
        {showSaveRipple && !reducedMotion && (
          <span className="pointer-events-none absolute inset-0 m-auto w-7 h-7 lg:w-8 lg:h-8 rounded-full border-2 border-white animate-tap-ripple" />
        )}
      </div>
    </div>
  );
}

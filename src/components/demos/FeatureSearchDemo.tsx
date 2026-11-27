import { CalendarCheck, Search, Sparkles, TrendingUp } from 'lucide-react';
import { useDemoTimeline } from './useDemoPlayback';

export interface FeatureDemoProps {
  active: boolean;
  videoSrc?: string;
}

const SEARCH_WORD = 'bench';

export function FeatureSearchDemo({ active, videoSrc }: FeatureDemoProps) {
  // 28 ticks * 250ms = 7.0s loop
  const { tick, reducedMotion } = useDemoTimeline({
    active,
    totalTicks: 28,
    tickMs: 250,
    staticTick: 18,
  });

  if (videoSrc) {
    return (
      <video
        src={videoSrc}
        autoPlay={!reducedMotion}
        muted
        loop
        playsInline
        aria-label="Smart exercise search and habit re-ranking preview"
        className="w-full h-full object-cover rounded-2xl"
      />
    );
  }

  // Timeline:
  // 0..3:   Popular baseline (Squat, Deadlift, Bench Press)
  // 4..9:   Typing 'b', 'be', 'ben', 'benc', 'bench'
  // 10..22: Habit re-ranked matches appear cleanly with Monday Chest boost
  // 23..26: Tap ripple on top match before seamless loop reset
  const typedCount =
    tick < 4 ? 0 : tick <= 9 ? Math.min(SEARCH_WORD.length, tick - 3) : tick <= 26 ? SEARCH_WORD.length : 0;
  const query = SEARCH_WORD.slice(0, typedCount);
  const isFiltered = typedCount >= 2;
  const showRipple = tick >= 21 && tick <= 24;

  const baseItems = [
    {
      name: 'Barbell Back Squat',
      meta: 'quads · Barbell · Popular',
      rank: '#1',
      boost: null,
      icon: TrendingUp,
    },
    {
      name: 'Conventional Deadlift',
      meta: 'back · Barbell · Popular',
      rank: '#2',
      boost: null,
      icon: TrendingUp,
    },
    {
      name: 'Barbell Bench Press',
      meta: 'chest · Barbell · Popular',
      rank: '#3',
      boost: null,
      icon: TrendingUp,
    },
  ];

  const rankedBenchItems = [
    {
      name: 'Barbell Bench Press',
      meta: 'chest · Barbell · Trained Mondays',
      rank: '1st',
      boost: 'Habit boost',
      icon: CalendarCheck,
    },
    {
      name: 'Incline Bench Press',
      meta: 'chest · Barbell · Recent favorite',
      rank: '2nd',
      boost: 'Frequent',
      icon: Sparkles,
    },
    {
      name: 'Dumbbell Bench Press',
      meta: 'chest · Dumbbell · Popular',
      rank: '3rd',
      boost: null,
      icon: TrendingUp,
    },
  ];

  const visibleItems = isFiltered ? rankedBenchItems : baseItems;

  return (
    <div
      className="w-full h-full bg-[#0A0A0B]/95 border border-white/[0.16] rounded-xl lg:rounded-2xl p-3 lg:p-5 flex flex-col justify-between select-none overflow-hidden"
      aria-hidden="true"
    >
      <div className="space-y-2 lg:space-y-3.5">
        {/* Top contextual row */}
        <div className="flex items-center justify-between text-[11px] lg:text-xs text-[#A0A0A8]">
          <span className="font-semibold text-white truncate">Monday Push · Ranked for today</span>
          <span className="font-mono-num text-[#A0A0A8] shrink-0">200 movements</span>
        </div>

        {/* Mock Search Bar */}
        <div className="flex items-center gap-2 px-3 h-9 lg:h-11 rounded-lg lg:rounded-xl bg-white/[0.06] border border-white/[0.18]">
          <Search className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-[#6E6E77] shrink-0" />
          <div className="flex items-center text-xs lg:text-sm text-white font-medium min-h-[18px] truncate">
            {query ? (
              <span>{query}</span>
            ) : (
              <span className="text-[#6E6E77]">Search exercises, muscles, equipment...</span>
            )}
            {!reducedMotion && (
              <span className="inline-block w-0.5 h-3.5 lg:h-4 bg-white ml-0.5 animate-pulse" />
            )}
          </div>
        </div>

        {/* Ranked Exercise Rows */}
        <div className="space-y-1.5 lg:space-y-2 pt-0.5">
          {visibleItems.map((item, idx) => {
            const Icon = item.icon;
            const highlightTop = isFiltered && idx === 0;
            return (
              <div
                key={item.name + (isFiltered ? '-f' : '-b')}
                className={`relative rounded-lg lg:rounded-xl px-2.5 py-2 lg:px-3.5 lg:py-3 border transition-all duration-300 flex items-center justify-between gap-2 ${
                  highlightTop
                    ? 'bg-white/[0.14] border-white/45 translate-y-0 opacity-100'
                    : 'bg-[rgba(120,120,130,0.14)] border-white/[0.16] opacity-95'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs lg:text-sm font-semibold text-white truncate">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] lg:text-xs text-[#A0A0A8] mt-0.5 truncate">
                    <Icon
                      className={`w-3 h-3 lg:w-3.5 lg:h-3.5 shrink-0 ${
                        highlightTop ? 'text-white' : 'text-[#6E6E77]'
                      }`}
                    />
                    <span className="truncate">{item.meta}</span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`font-mono-num text-[11px] lg:text-xs font-bold ${
                      highlightTop ? 'text-white' : 'text-[#A0A0A8]'
                    }`}
                  >
                    {item.rank}
                  </span>
                </div>

                {highlightTop && showRipple && !reducedMotion && (
                  <span className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 w-6 h-6 lg:w-7 lg:h-7 rounded-full border-2 border-white animate-tap-ripple" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Caption strip */}
      <div className="pt-2 lg:pt-3 border-t border-white/[0.12] flex items-center justify-between text-[11px] lg:text-xs text-[#A0A0A8]">
        <span className="truncate">{isFiltered ? 'Re-ranked by your Monday pattern' : 'Sorted by global popularity'}</span>
        <span className="font-mono-num text-white shrink-0">21d decay</span>
      </div>
    </div>
  );
}

import { Calendar, Search, Timer } from 'lucide-react';
import { type MutableRefObject, useCallback, useEffect, useRef, useState } from 'react';
import { computeCenteredScrollY, getSequentialShowcaseWheelAction } from '../utils/scrollSnap';
import { FeatureLogDemo } from './demos/FeatureLogDemo';
import { FeaturePlanDemo } from './demos/FeaturePlanDemo';
import { FeatureSearchDemo } from './demos/FeatureSearchDemo';
import { usePrefersReducedMotion } from './demos/useDemoPlayback';

export const FEATURE_VIDEO_PLACEHOLDERS = [
  '/videos/feature-1.mp4',
  '/videos/feature-2.mp4',
  '/videos/feature-3.mp4',
] as const;

interface LandingShowcaseProps {
  /** Optional real screen recordings matching FEATURE_VIDEO_PLACEHOLDERS */
  videoSources?: readonly [string?, string?, string?];
  bypassWheelUntilRef?: MutableRefObject<number>;
  jumpToFeatureRequest?: { index: number; seq: number } | null;
}

const FEATURES = [
  {
    id: 'feature-search',
    stepLabel: '01',
    title: 'Smart exercise search',
    description:
      'Type any movement or muscle in the search bar and see the 200+ exercise library instantly re-ranked around what you actually lift and which muscles you train on this weekday.',
    detail: '21-day recency weighting + Monday–Sunday habit detection.',
    icon: Search,
  },
  {
    id: 'feature-log',
    stepLabel: '02',
    title: 'Log sets in seconds',
    description:
      'Tap an exercise and a quick sheet surfaces your last session numbers right at the top. Copy sets in one tap, nudge weight or reps, log optional RPE intensity, and move to your next set.',
    detail: 'Built for one-handed speed between sets, with a 1–10 min rest timer.',
    icon: Timer,
  },
  {
    id: 'feature-plan',
    stepLabel: '03',
    title: 'Plan and progress',
    description:
      'Map out an optional weekly muscle timetable, stage workouts in an editable draft with AM/PM timestamps, and upload clean logs to History with PR tracking and CSV export.',
    detail: '60-day history pruning keeps your log fast while PRs stay forever.',
    icon: Calendar,
  },
] as const;

const DEMO_COMPONENTS = [FeatureSearchDemo, FeatureLogDemo, FeaturePlanDemo] as const;

export function LandingShowcase({
  videoSources,
  bypassWheelUntilRef,
  jumpToFeatureRequest,
}: LandingShowcaseProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [showcaseVisible, setShowcaseVisible] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  const activeIndexRef = useRef(0);
  const fallbackBypassRef = useRef(0);
  const effectiveBypassRef = bypassWheelUntilRef ?? fallbackBypassRef;

  const programmaticScrollRef = useRef<{
    targetY: number;
    startedAt: number;
    expiresAt: number;
  } | null>(null);
  const lastStepAtRef = useRef(0);
  const lastWheelAtRef = useRef(0);
  const lastDirectionRef = useRef<1 | -1 | null>(null);

  const setSyncedActiveIndex = useCallback((idx: number) => {
    activeIndexRef.current = idx;
    setActiveIndex(idx);
  }, []);

  const getStepCenterScrollY = useCallback((idx: number): number | null => {
    const el = stepRefs.current[idx];
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const docTop = rect.top + window.scrollY;
    const maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return computeCenteredScrollY(docTop, rect.height, window.innerHeight, maxScrollY);
  }, []);

  const getBenefitsTargetScrollY = useCallback((): number | null => {
    const el = document.getElementById('benefits');
    if (!el) return null;
    const docTop = el.getBoundingClientRect().top + window.scrollY;
    const maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    // Offset slightly for the fixed top bar so "Why Track MaXXXer" sits cleanly in view
    return Math.max(0, Math.min(maxScrollY, Math.round(docTop - 68)));
  }, []);

  const scrollToTarget = useCallback(
    (featureIdx: number, targetY: number) => {
      setSyncedActiveIndex(featureIdx);
      const now = performance.now();
      programmaticScrollRef.current = reducedMotion
        ? null
        : { targetY, startedAt: now, expiresAt: now + 950 };

      window.scrollTo({
        top: targetY,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    },
    [reducedMotion, setSyncedActiveIndex]
  );

  const goToStep = useCallback(
    (idx: number) => {
      const targetY = getStepCenterScrollY(idx);
      if (targetY === null) return;
      scrollToTarget(idx, targetY);
    },
    [getStepCenterScrollY, scrollToTarget]
  );

  // Allow external jumps (e.g. Hero CTA, Nav Features, Footer Showcase) to center cleanly without flicker
  useEffect(() => {
    if (!jumpToFeatureRequest) return;
    goToStep(jumpToFeatureRequest.index);
  }, [jumpToFeatureRequest, goToStep]);

  // Pause animated demos when the showcase section scrolls out of view
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShowcaseVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setShowcaseVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Track whichever feature card crosses the equatorial band during manual scroll (scrollbar / touch)
  // Suspended while a programmatic step transition is in flight
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const lock = programmaticScrollRef.current;
        if (lock) {
          const now = performance.now();
          const arrived = Math.abs(window.scrollY - lock.targetY) <= 6 && now - lock.startedAt >= 200;
          if (!arrived && now < lock.expiresAt) {
            return;
          }
          programmaticScrollRef.current = null;
        }

        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.featureIndex);
            if (!Number.isNaN(idx)) {
              setSyncedActiveIndex(idx);
            }
          }
        }
      },
      {
        rootMargin: '-42% 0px -42% 0px',
        threshold: 0.05,
      }
    );

    for (const ref of stepRefs.current) {
      if (ref) observer.observe(ref);
    }
    return () => observer.disconnect();
  }, [setSyncedActiveIndex]);

  // Clear programmatic scroll lock promptly when browser scroll settles
  useEffect(() => {
    const handleScroll = () => {
      const lock = programmaticScrollRef.current;
      if (!lock) return;
      const now = performance.now();
      if (Math.abs(window.scrollY - lock.targetY) <= 4 && now - lock.startedAt >= 180) {
        programmaticScrollRef.current = null;
      } else if (now >= lock.expiresAt) {
        programmaticScrollRef.current = null;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Strict single-step sequential wheel navigation:
  // Hero <-> Feature 1 <-> Feature 2 <-> Feature 3 <-> Why Track MaXXXer (zero skipped steps)
  useEffect(() => {
    if (reducedMotion) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || window.innerWidth < 640 || Math.abs(e.deltaY) < 4) return;

      const now = performance.now();
      const prevWheelAt = lastWheelAtRef.current;
      lastWheelAtRef.current = now;

      if (now < effectiveBypassRef.current) return;

      const y0 = getStepCenterScrollY(0);
      const y1 = getStepCenterScrollY(1);
      const y2 = getStepCenterScrollY(2);
      const benefitsY = getBenefitsTargetScrollY();
      if (y0 === null || y1 === null || y2 === null || benefitsY === null) return;

      const stepTargets = [y0, y1, y2] as const;

      // Clear expired/settled programmatic scroll lock
      const lock = programmaticScrollRef.current;
      if (lock) {
        const arrived = Math.abs(window.scrollY - lock.targetY) <= 5 && now - lock.startedAt >= 180;
        if (arrived || now >= lock.expiresAt) {
          programmaticScrollRef.current = null;
        } else {
          if (window.scrollY <= benefitsY + 120) {
            e.preventDefault();
          }
          return;
        }
      }

      const direction: 1 | -1 = e.deltaY > 0 ? 1 : -1;
      const action = getSequentialShowcaseWheelAction(
        window.scrollY,
        stepTargets,
        benefitsY,
        activeIndexRef.current,
        direction,
        90
      );

      if (!action) return;

      // Separate continuous trackpad inertia tail from an intentional new scroll gesture
      const isContinuousInertiaTail =
        now - lastStepAtRef.current < 850 &&
        direction === lastDirectionRef.current &&
        now - prevWheelAt < 130;

      if (isContinuousInertiaTail) {
        e.preventDefault();
        return;
      }

      e.preventDefault();
      lastStepAtRef.current = now;
      lastDirectionRef.current = direction;
      scrollToTarget(action.featureIndex, action.targetY);
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    return () => window.removeEventListener('wheel', handleWheel);
  }, [
    effectiveBypassRef,
    getBenefitsTargetScrollY,
    getStepCenterScrollY,
    reducedMotion,
    scrollToTarget,
  ]);

  return (
    <section
      id="showcase"
      ref={sectionRef}
      aria-label="How Track MaXXXer works"
      className="relative py-10 sm:py-16 px-4 sm:px-6 max-w-6xl mx-auto"
    >

      {/* Side-by-side grid from 640px+ (sm:grid-cols-12) so non-fullscreen windows never overlap video on text */}
      <div className="flex flex-col sm:grid sm:grid-cols-12 sm:gap-5 md:gap-8 lg:gap-12 items-start">
        {/* Sticky Equatorial Demo Frame (640px+: side-by-side right column centered on viewport equator) */}
        <div className="hidden sm:block sm:col-span-7 sm:order-2 sm:sticky sm:top-[max(4.75rem,calc(50vh-176px))] md:top-[max(4.75rem,calc(50vh-201px))] lg:top-[max(4.75rem,calc(50vh-248px))] z-20">
          <div className="relative rounded-2xl lg:rounded-3xl p-3 md:p-4 lg:p-6 glass-card shadow-2xl">
            {/* Subtle top device chrome */}
            <div className="flex items-center justify-between pb-2.5 mb-2.5 lg:pb-3 lg:mb-3 border-b border-white/[0.14]">
              <div className="flex items-center gap-1.5 lg:gap-2 text-[11px] lg:text-xs font-semibold text-[#A0A0A8] truncate">
                <span className="text-white">Track MaXXXer</span>
                <span aria-hidden="true" className="text-[#6E6E77]">
                  ·
                </span>
                <span className="text-white truncate">{FEATURES[activeIndex].title}</span>
              </div>

              {/* 3-dot progress indicator */}
              <div className="flex items-center gap-1.5 shrink-0" aria-label="Feature progress">
                {FEATURES.map((f, idx) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => goToStep(idx)}
                    aria-label={`Show ${f.title}`}
                    aria-current={activeIndex === idx ? 'step' : undefined}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70 ${
                      activeIndex === idx ? 'w-6 bg-white' : 'w-2 bg-white/20 hover:bg-white/45'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Proportional Animated Stage (compact at sm/md non-fullscreen, roomy at lg) */}
            <div className="relative h-[288px] md:h-[330px] lg:h-[405px] w-full overflow-hidden rounded-xl lg:rounded-2xl">
              {DEMO_COMPONENTS.map((DemoComp, idx) => {
                const isActive = activeIndex === idx;
                return (
                  <div
                    key={FEATURES[idx].id}
                    style={{
                      transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                    className={`absolute inset-0 transition-[transform,opacity] duration-500 ${
                      isActive
                        ? 'opacity-100 translate-y-0 pointer-events-auto'
                        : 'opacity-0 translate-y-3 pointer-events-none'
                    }`}
                  >
                    <DemoComp
                      active={showcaseVisible && isActive}
                      videoSrc={videoSources?.[idx]}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Feature Text Steps (left 5 cols at 640px+; paired cleanly on <640px phones without overlap) */}
        <div
          className="w-full sm:col-span-5 sm:order-1 space-y-8 sm:space-y-0"
          onMouseLeave={() => setHoveredIndex(null)}
        >
          {FEATURES.map((feature, idx) => {
            const Icon = feature.icon;
            const isActive = activeIndex === idx;
            const isHovered = hoveredIndex === idx;
            const DemoComp = DEMO_COMPONENTS[idx];

            return (
              <div
                key={feature.id}
                ref={(el) => {
                  stepRefs.current[idx] = el;
                }}
                data-feature-index={idx}
                className="sm:min-h-[76vh] lg:min-h-[82vh] flex flex-col justify-center py-4 sm:py-10 gap-4"
              >
                <div className="relative w-full">
                  {idx === 0 && (
                    <div className="mb-4 sm:mb-0 sm:absolute sm:bottom-full sm:left-0 sm:right-0 sm:pb-3">
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-[#A0A0A8]">
                        Scroll to explore
                      </p>
                      <h2 className="mt-1 text-xl lg:text-2xl font-extrabold tracking-tight text-white text-balance leading-tight">
                        Built to stay out of your way on the gym floor.
                      </h2>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => goToStep(idx)}
                    onPointerEnter={(e) => {
                      if (e.pointerType !== 'touch') {
                        setHoveredIndex(idx);
                      }
                    }}
                    onPointerLeave={() => {
                      setHoveredIndex((prev) => (prev === idx ? null : prev));
                    }}
                    aria-current={isActive ? 'step' : undefined}
                    className={`text-left w-full sm:min-h-[212px] md:min-h-[242px] lg:min-h-[298px] sm:flex sm:flex-col sm:justify-center rounded-2xl lg:rounded-3xl p-3 sm:p-4 lg:p-6 border backdrop-blur-md opacity-100 transition-[border-color,box-shadow,background-color,color] duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70 ${
                      isHovered
                        ? 'bg-[rgba(24,24,30,0.84)] border-white/50 shadow-[0_0_40px_-10px_rgba(255,255,255,0.22)]'
                        : 'bg-[rgba(10,10,12,0.78)] border-white/[0.22]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 sm:gap-3 lg:gap-3.5">
                      <div
                        className={`mt-0.5 w-7 h-7 sm:w-8 sm:h-8 lg:w-9 lg:h-9 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 border transition-[background-color,border-color,box-shadow,color] duration-200 ${
                          isHovered
                            ? 'bg-white text-[#0A0A0B] border-white shadow-[0_0_20px_rgba(255,255,255,0.3)]'
                            : 'bg-white/[0.08] text-white border-white/20'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                      </div>

                      <div className="space-y-1 sm:space-y-1.5 lg:space-y-2 min-w-0">
                        <div
                          className={`text-[10px] sm:text-[11px] lg:text-xs font-mono-num font-bold transition-colors duration-200 ${
                            isHovered ? 'text-white' : 'text-[#A0A0A8]'
                          }`}
                        >
                          {feature.stepLabel} / 03
                        </div>
                        <h3 className="text-[15px] leading-tight sm:text-lg md:text-xl lg:text-2xl font-extrabold tracking-tight text-white">
                          {feature.title}
                        </h3>
                        <p
                          className={`text-[11px] leading-[1.35] sm:text-xs sm:leading-snug lg:text-sm lg:leading-relaxed transition-colors duration-200 ${
                            isHovered ? 'text-white/95' : 'text-[#D0D0D8]'
                          }`}
                        >
                          {feature.description}
                        </p>
                        <p
                          className={`text-[10px] leading-snug sm:text-[11px] lg:text-xs pt-0 sm:pt-0.5 transition-colors duration-200 ${
                            isHovered ? 'text-[#D0D0D8]' : 'text-[#A0A0A8]'
                          }`}
                        >
                          {feature.detail}
                        </p>
                      </div>
                    </div>
                  </button>
                </div>

                {/* Narrow Phone (<640px) non-overlapping inline preview card */}
                <div className="sm:hidden glass-card p-3">
                  <div className="h-[260px] w-full overflow-hidden rounded-xl">
                    <DemoComp
                      active={showcaseVisible && isActive}
                      videoSrc={videoSources?.[idx]}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}


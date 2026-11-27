import { ArrowDown, ArrowRight, Check, ClipboardCheck, Smartphone, Sparkles, UserCheck } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { HERO_PARTICLE_COUNT } from '../utils/heroParticles';
import { getPrimaryCtaLabel } from '../utils/routing';
import { ClosingWordmark } from './ClosingWordmark';
import { HeroParticleCanvas } from './HeroParticleCanvas';
import { LandingFaq } from './LandingFaq';
import { LandingNav } from './LandingNav';
import { LandingShowcase } from './LandingShowcase';

interface LandingPageProps {
  isSignedIn: boolean;
  onEnterApp: () => void;
}

const BENEFITS = [
  { label: 'Guest mode, no signup', icon: UserCheck },
  { label: 'Learns your routine', icon: Sparkles },
  { label: 'Draft & edit before saving', icon: ClipboardCheck },
  { label: 'Works on phone and desktop', icon: Smartphone },
] as const;

export function LandingPage({ isSignedIn, onEnterApp }: LandingPageProps) {
  const bypassWheelUntilRef = useRef(0);
  const [jumpToFeatureRequest, setJumpToFeatureRequest] = useState<{
    index: number;
    seq: number;
  } | null>(null);

  const jumpToFeature = useCallback((index = 0) => {
    setJumpToFeatureRequest((prev) => ({ index, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const jumpOutsideShowcase = useCallback((sectionId?: string) => {
    bypassWheelUntilRef.current = performance.now() + 1200;
    if (!sectionId) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <div className="min-h-screen app-monochrome overflow-x-clip">
      {/* A. Sticky Nav */}
      <LandingNav
        isSignedIn={isSignedIn}
        onEnterApp={onEnterApp}
        onJumpToFeatures={() => jumpToFeature(0)}
        onJumpToSection={jumpOutsideShowcase}
      />

      <main>
        {/* B. Hero (Full Viewport) */}
        <section
          aria-label="Hero"
          style={{
            background: 'radial-gradient(circle at 50% 48%, #18181f 0%, #0A0A0B 100%)',
          }}
          className="relative min-h-[100svh] flex flex-col justify-center items-center px-4 sm:px-6 pt-20 pb-10 overflow-hidden"
        >
          {/* Interactive Cosmic HTML5 Canvas Particle Background (locked at 300 particles) */}
          <HeroParticleCanvas particleCount={HERO_PARTICLE_COUNT} />

          {/* Centered Hero Headline, Subtitle & Call-To-Action Layer */}
          <div className="relative z-10 my-auto max-w-6xl w-full mx-auto text-center flex flex-col items-center py-6">
            {/* Prominent Brand Title on First Screen */}
            <div className="w-full overflow-hidden py-2 sm:py-4 text-center select-none">
              <h1 className="font-wordmark uppercase font-black tracking-normal leading-[0.9] text-[clamp(2.85rem,11.6vw,11.5rem)] whitespace-nowrap text-white">
                TRACK MA<span className="text-[#A0A0A8]">XXX</span>ER
              </h1>
            </div>

            {/* Sub-Headline, Lead Copy & Primary Action Pair */}
            <div className="mt-8 sm:mt-12 space-y-5 max-w-2xl mx-auto">
              <p className="text-xl sm:text-3xl font-bold tracking-tight text-white text-balance">
                Lift. Log. Level up.
              </p>

              <p className="text-sm sm:text-base text-[#A0A0A8] leading-relaxed">
                The fast workout tracker that learns your weekly routine and logs sets in under 30
                seconds.
              </p>

              <div className="pt-3 flex flex-wrap items-center justify-center gap-3.5">
                <button
                  type="button"
                  onClick={onEnterApp}
                  className="min-h-[48px] px-7 py-3 btn-primary-pill text-sm sm:text-base font-semibold whitespace-nowrap inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70"
                >
                  <span>{getPrimaryCtaLabel(isSignedIn, 'hero')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => jumpToFeature(0)}
                  className="min-h-[48px] px-6 py-3 rounded-full btn-secondary-glass text-sm sm:text-base font-semibold whitespace-nowrap inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70"
                >
                  <span>See how it works</span>
                  <ArrowDown className="w-4 h-4 text-[#A0A0A8]" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* C. Scroll-Driven Feature Showcase */}
        <LandingShowcase
          bypassWheelUntilRef={bypassWheelUntilRef}
          jumpToFeatureRequest={jumpToFeatureRequest}
        />

        {/* D. Benefit Strip ("Why Track MaXXXer") */}
        <section
          id="benefits"
          aria-labelledby="why-heading"
          className="py-14 sm:py-20 px-4 sm:px-6 max-w-6xl mx-auto border-t border-white/[0.12] space-y-6"
        >
          <div className="space-y-1.5">
            <h2
              id="why-heading"
              className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white"
            >
              Why Track Ma<span className="text-[#A0A0A8]">XXX</span>er
            </h2>
            <p className="text-sm text-[#A0A0A8]">
              Built for speed between sets, without clutter or mandatory signups.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {BENEFITS.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <div
                  key={benefit.label}
                  className="glass-card glass-card-interactive px-4 py-3.5 flex items-center gap-3"
                >
                  <div className="w-8 h-8 rounded-xl btn-secondary-glass text-white flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <span className="text-sm font-semibold text-white">{benefit.label}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* FAQ Section */}
        <LandingFaq />

        {/* E. Final Call-To-Action */}
        <section
          aria-label="Get started"
          className="py-16 sm:py-24 px-4 sm:px-6 max-w-6xl mx-auto border-t border-white/[0.12]"
        >
          <div className="glass-card glass-card-interactive p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white text-balance">
                Ready for your next session?
              </h2>
              <p className="text-sm sm:text-base text-[#A0A0A8] leading-relaxed">
                Jump straight in with Guest mode or sign in with Google to keep your workouts,
                schedule, and personal records synced across devices.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#A0A0A8]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                  200+ seeded exercises
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                  1–10 min rest timer
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                  Instant CSV export
                </span>
              </div>
            </div>

            <div className="shrink-0">
              <button
                type="button"
                onClick={onEnterApp}
                className="min-h-[48px] px-7 py-3 btn-primary-pill text-sm sm:text-base font-bold whitespace-nowrap inline-flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70"
              >
                <span>{getPrimaryCtaLabel(isSignedIn, 'hero')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* F. Closing Brand Moment & Footer */}
      <ClosingWordmark
        isSignedIn={isSignedIn}
        onEnterApp={onEnterApp}
        onJumpToFeatures={() => jumpToFeature(0)}
        onJumpToSection={jumpOutsideShowcase}
      />
    </div>
  );
}

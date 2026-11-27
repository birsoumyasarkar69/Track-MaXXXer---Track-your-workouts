import { useEffect, useRef, useState } from 'react';
import { getPrimaryCtaLabel } from '../utils/routing';
import { usePrefersReducedMotion } from './demos/useDemoPlayback';

interface ClosingWordmarkProps {
  isSignedIn: boolean;
  onEnterApp: () => void;
  onJumpToFeatures?: () => void;
  onJumpToSection?: (sectionId?: string) => void;
}

const WORDMARK_TEXT = 'TRACK MAXXXER';

export function ClosingWordmark({
  isSignedIn,
  onEnterApp,
  onJumpToFeatures,
  onJumpToSection,
}: ClosingWordmarkProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [revealed, setRevealed] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (reducedMotion) {
      setRevealed(true);
      return;
    }
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion]);

  return (
    <footer className="border-t border-white/[0.12] pt-14 pb-10 px-4 sm:px-6 max-w-6xl mx-auto">
      {/* Giant full-width closing wordmark with slightly larger XXX */}
      <div
        ref={containerRef}
        aria-label="Track MaXXXer"
        className="w-full overflow-hidden py-6 sm:py-10 text-center select-none"
      >
        <div className="font-wordmark uppercase font-black tracking-normal leading-[0.9] text-[clamp(2.6rem,10.8vw,10.8rem)] whitespace-nowrap flex items-baseline justify-center">
          {WORDMARK_TEXT.split('').map((char, idx) => {
            const isSpace = char === ' ';
            // Indices 8, 9, 10 in "TRACK MAXXXER" are the three X's
            const isTripleX = idx >= 8 && idx <= 10;
            const visible = revealed || reducedMotion;
            return (
              <span
                key={`${idx}-${char}`}
                style={{
                  transitionDelay: reducedMotion ? '0ms' : `${idx * 35}ms`,
                  transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
                }}
                className={`inline-block transition-[transform,opacity] duration-500 ${
                  visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
                } ${
                  isTripleX
                    ? 'text-[1.15em] leading-[0.85] text-[#A0A0A8]'
                    : 'text-white'
                } ${isSpace ? 'w-[0.22em]' : ''}`}
              >
                {isSpace ? '\u00A0' : char}
              </span>
            );
          })}
        </div>
      </div>

      {/* Quiet minimal footer row */}
      <div className="mt-8 pt-6 border-t border-white/[0.12] flex flex-wrap items-center justify-between gap-4 text-xs text-[#A0A0A8]">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-white">Track MaXXXer</span>
          <span aria-hidden="true" className="text-[#6E6E77]">·</span>
          <span>Fast gym logging without the bloat</span>
        </div>

        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => {
              if (onJumpToSection) {
                onJumpToSection();
              } else {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Back to top
          </button>
          <button
            type="button"
            onClick={() => {
              if (onJumpToFeatures) {
                onJumpToFeatures();
              } else {
                document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth' });
              }
            }}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Showcase
          </button>
          <button
            type="button"
            onClick={() => {
              if (onJumpToSection) {
                onJumpToSection('faq');
              } else {
                document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' });
              }
            }}
            className="hover:text-white transition-colors cursor-pointer"
          >
            FAQ
          </button>
          <button
            type="button"
            onClick={onEnterApp}
            className="font-semibold text-white hover:text-[#D0D0D8] transition-colors cursor-pointer"
          >
            {getPrimaryCtaLabel(isSignedIn, 'nav')}
          </button>
        </div>
      </div>

      <div className="mt-3 flex justify-end">
        <span className="text-[11px] text-[#6E6E77] select-none">Made by Birsoumya</span>
      </div>
    </footer>
  );
}

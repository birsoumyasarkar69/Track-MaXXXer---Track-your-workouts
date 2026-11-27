import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getPrimaryCtaLabel } from '../utils/routing';

interface LandingNavProps {
  isSignedIn: boolean;
  onEnterApp: () => void;
  onJumpToFeatures?: () => void;
  onJumpToSection?: (sectionId?: string) => void;
}

export function LandingNav({
  isSignedIn,
  onEnterApp,
  onJumpToFeatures,
  onJumpToSection,
}: LandingNavProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToSection = (id: string) => {
    if (id === 'showcase' && onJumpToFeatures) {
      onJumpToFeatures();
      return;
    }
    if (onJumpToSection) {
      onJumpToSection(id);
      return;
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
        scrolled
          ? 'bg-[#121215]/85 backdrop-blur-md border-b border-white/[0.14]'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line wordmark matching hero font */}
        <button
          type="button"
          onClick={() => {
            if (onJumpToSection) {
              onJumpToSection();
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          className="text-lg sm:text-xl font-wordmark uppercase tracking-[0.02em] text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/70 rounded-md"
        >
          Track Ma<span className="text-[#A0A0A8]">XXX</span>er
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Landing navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A0A0A8]">
          <button
            type="button"
            onClick={() => scrollToSection('showcase')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/70 rounded-sm"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('benefits')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/70 rounded-sm"
          >
            Why Track MaXXXer
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('faq')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/70 rounded-sm"
          >
            FAQ
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onEnterApp}
            className="min-h-[40px] px-4 py-2 btn-primary-pill text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70"
          >
            <span>{getPrimaryCtaLabel(isSignedIn, 'nav')}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}

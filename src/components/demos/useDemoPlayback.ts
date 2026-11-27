import { useEffect, useState } from 'react';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/**
 * Advances a repeating timeline through [0 .. totalTicks - 1] every `tickMs` milliseconds.
 * Automatically pauses when `!active` (e.g. off-screen or inactive tab) and freezes on
 * `staticTick` when the user prefers reduced motion.
 */
export function useDemoTimeline({
  active,
  totalTicks,
  tickMs = 250,
  staticTick,
}: {
  active: boolean;
  totalTicks: number;
  tickMs?: number;
  staticTick: number;
}): { tick: number; reducedMotion: boolean } {
  const reducedMotion = usePrefersReducedMotion();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!active || reducedMotion) return;
    const id = window.setInterval(() => {
      setTick((prev) => (prev + 1) % totalTicks);
    }, tickMs);
    return () => window.clearInterval(id);
  }, [active, reducedMotion, totalTicks, tickMs]);

  return {
    tick: reducedMotion ? staticTick : tick,
    reducedMotion,
  };
}

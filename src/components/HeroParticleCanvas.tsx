import { useEffect, useRef } from 'react';
import {
  FOREGROUND_DEPTH_THRESHOLD,
  type HeroParticle,
  type PointerState,
  REPULSION_RADIUS,
  getParticleOpacity,
  stepHeroParticles,
  syncParticleCount,
} from '../utils/heroParticles';
import { usePrefersReducedMotion } from './demos/useDemoPlayback';

interface HeroParticleCanvasProps {
  particleCount: number;
}

export function HeroParticleCanvas({ particleCount }: HeroParticleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<HeroParticle[]>([]);
  const countRef = useRef(particleCount);
  const sizeRef = useRef({ width: 0, height: 0 });
  const pointerRef = useRef<PointerState>({ x: 0, y: 0, active: false });
  const visibleRef = useRef(true);

  const reducedMotion = usePrefersReducedMotion();
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const drawFrame = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.clearRect(0, 0, width, height);
    const particles = particlesRef.current;

    // Pass 1: Background particles (no blur overhead)
    ctx.shadowBlur = 0;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.depth > FOREGROUND_DEPTH_THRESHOLD) continue;
      ctx.globalAlpha = getParticleOpacity(p);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pass 2: Foreground particles with soft outer glow
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.depth <= FOREGROUND_DEPTH_THRESHOLD) continue;
      ctx.globalAlpha = getParticleOpacity(p);
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 5 + p.depth * 7;
      ctx.shadowColor = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  };

  // Update particle count in real time without resetting existing particles
  useEffect(() => {
    countRef.current = particleCount;
    const canvas = canvasRef.current;
    const { width, height } = sizeRef.current;
    if (!canvas || width <= 0 || height <= 0) return;

    particlesRef.current = syncParticleCount(particlesRef.current, particleCount, width, height);
    if (reducedMotionRef.current) {
      const ctx = canvas.getContext('2d');
      if (ctx) drawFrame(ctx, width, height);
    }
  }, [particleCount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      const parent = canvas.parentElement;
      const rect = (parent ?? canvas).getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      const prevW = sizeRef.current.width;
      const prevH = sizeRef.current.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = { width, height };

      if (particlesRef.current.length === 0) {
        particlesRef.current = syncParticleCount([], countRef.current, width, height);
      } else if (prevW > 0 && prevH > 0 && (prevW !== width || prevH !== height)) {
        // Proportionally re-project particles on resize so distribution stays uniform
        const scaleX = width / prevW;
        const scaleY = height / prevH;
        for (const p of particlesRef.current) {
          p.x *= scaleX;
          p.y *= scaleY;
        }
      }

      if (reducedMotion) {
        drawFrame(ctx, width, height);
      }
    };

    resizeCanvas();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      resizeObserver = new ResizeObserver(resizeCanvas);
      resizeObserver.observe(canvas.parentElement);
    }
    window.addEventListener('resize', resizeCanvas);

    // Track visibility of the hero container to pause offscreen loops
    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined' && canvas.parentElement) {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            visibleRef.current = entry.isIntersecting;
          }
        },
        { threshold: 0.01 }
      );
      intersectionObserver.observe(canvas.parentElement);
    }

    // Track mouse & touch coordinates via window so hero foreground (z-10) never blocks pointer repulsion
    const updatePointerFromClient = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      const inside =
        localX >= -REPULSION_RADIUS &&
        localX <= rect.width + REPULSION_RADIUS &&
        localY >= -REPULSION_RADIUS &&
        localY <= rect.height + REPULSION_RADIUS;
      pointerRef.current = inside ? { x: localX, y: localY, active: true } : { x: 0, y: 0, active: false };
    };

    const onMouseMove = (e: MouseEvent) => {
      updatePointerFromClient(e.clientX, e.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        updatePointerFromClient(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const clearPointer = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mouseleave', clearPointer);
    window.addEventListener('touchstart', onTouchMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', clearPointer);
    window.addEventListener('touchcancel', clearPointer);

    // Reduced-motion mode: static starfield only (no continuous rAF loop)
    if (reducedMotion) {
      drawFrame(ctx, sizeRef.current.width, sizeRef.current.height);
      return () => {
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
        window.removeEventListener('resize', resizeCanvas);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseleave', clearPointer);
        window.removeEventListener('touchstart', onTouchMove);
        window.removeEventListener('touchmove', onTouchMove);
        window.removeEventListener('touchend', clearPointer);
        window.removeEventListener('touchcancel', clearPointer);
      };
    }

    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const elapsedMs = now - lastTime;
      lastTime = now;

      if (visibleRef.current && document.visibilityState !== 'hidden') {
        const { width, height } = sizeRef.current;
        if (width > 0 && height > 0) {
          const dtScale = elapsedMs / 16.6667;
          stepHeroParticles(particlesRef.current, width, height, pointerRef.current, dtScale);
          drawFrame(ctx, width, height);
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseleave', clearPointer);
      window.removeEventListener('touchstart', onTouchMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', clearPointer);
      window.removeEventListener('touchcancel', clearPointer);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-0"
    />
  );
}

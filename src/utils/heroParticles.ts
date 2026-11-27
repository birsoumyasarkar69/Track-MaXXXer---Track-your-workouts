export const DEFAULT_PARTICLE_COUNT = 140;
export const HERO_PARTICLE_COUNT = 300;
export const MIN_PARTICLE_COUNT = 40;
export const MAX_PARTICLE_COUNT = 1000;
export const DRIFT_SPEED = 1.0;
export const CRUISING_MULTIPLIER = 0.6;
export const VISCOUS_DAMPING = 0.97;
export const VELOCITY_EASING = 0.03;
export const REPULSION_RADIUS = 100;
export const FOREGROUND_DEPTH_THRESHOLD = 0.55;

export const PARTICLE_COLORS = ['#ffffff', '#f8fafc', '#e2e8f0'] as const;

export interface HeroParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  depth: number;
  color: string;
  baseAlpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  angle: number;
  angularVel: number;
  wavePhase: number;
  waveFreq: number;
}

export interface PointerState {
  x: number;
  y: number;
  active: boolean;
}

export function clampParticleCount(count: number): number {
  if (!Number.isFinite(count)) return DEFAULT_PARTICLE_COUNT;
  return Math.max(MIN_PARTICLE_COUNT, Math.min(MAX_PARTICLE_COUNT, Math.round(count)));
}

export function createHeroParticle(
  width: number,
  height: number,
  rng: () => number = Math.random
): HeroParticle {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const depth = 0.2 + rng() * 0.8; // [0.2, 1.0]
  const normalizedDepth = (depth - 0.2) / 0.8; // [0.0, 1.0]

  // Radius stays strictly in [0.6px, 2.1px], scaling subtly with 3D depth
  const radius = Math.min(
    2.1,
    Math.max(0.6, 0.6 + (0.25 * rng() + 0.75 * normalizedDepth) * 1.5)
  );

  // Foreground particles (depth > 0.55) carry higher opacity; background appears fainter
  const baseAlpha =
    depth > FOREGROUND_DEPTH_THRESHOLD
      ? 0.55 + normalizedDepth * 0.35
      : 0.18 + normalizedDepth * 0.32;

  const angle = rng() * Math.PI * 2;
  const cruisingSpeed = DRIFT_SPEED * CRUISING_MULTIPLIER * (0.35 + depth * 0.75);
  const color = PARTICLE_COLORS[Math.floor(rng() * PARTICLE_COLORS.length)] ?? '#ffffff';

  return {
    x: rng() * safeW,
    y: rng() * safeH,
    vx: Math.cos(angle) * cruisingSpeed * 0.5,
    vy: Math.sin(angle) * cruisingSpeed * 0.5,
    radius,
    depth,
    color,
    baseAlpha,
    twinklePhase: rng() * Math.PI * 2,
    twinkleSpeed: 0.008 + rng() * 0.014,
    angle,
    angularVel: (rng() - 0.5) * 0.006,
    wavePhase: rng() * Math.PI * 2,
    waveFreq: 0.006 + rng() * 0.01,
  };
}

export function syncParticleCount(
  particles: HeroParticle[],
  targetCount: number,
  width: number,
  height: number,
  rng: () => number = Math.random
): HeroParticle[] {
  const clamped = clampParticleCount(targetCount);
  if (particles.length === clamped) return particles;
  if (particles.length > clamped) {
    return particles.slice(0, clamped);
  }
  const next = particles.slice();
  while (next.length < clamped) {
    next.push(createHeroParticle(width, height, rng));
  }
  return next;
}

export function getParticleOpacity(particle: HeroParticle): number {
  // Subtle, slow opacity breathing/twinkling around baseAlpha
  const twinkle = 0.76 + 0.24 * Math.sin(particle.twinklePhase);
  return Math.max(0.08, Math.min(1, particle.baseAlpha * twinkle));
}

export function stepHeroParticles(
  particles: HeroParticle[],
  width: number,
  height: number,
  pointer: PointerState,
  dtScale = 1,
  driftSpeed = DRIFT_SPEED
): void {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const dt = Math.max(0.25, Math.min(2.0, dtScale));
  const damping = Math.pow(VISCOUS_DAMPING, dt);
  const wrapMargin = 6;
  const radiusSq = REPULSION_RADIUS * REPULSION_RADIUS;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];

    // 1. Continuous low-frequency harmonic steering waves (sin/cos angular velocity)
    p.wavePhase += p.waveFreq * dt;
    const harmonicTargetVel =
      Math.sin(p.wavePhase) * 0.011 + Math.cos(p.wavePhase * 0.67) * 0.007;
    p.angularVel += (harmonicTargetVel - p.angularVel) * 0.04 * dt;
    p.angle += p.angularVel * dt;

    // 2. Smooth velocity easing toward depth-scaled cruising velocity
    const cruise = driftSpeed * CRUISING_MULTIPLIER * (0.35 + p.depth * 0.75);
    const targetVx = Math.cos(p.angle) * cruise;
    const targetVy = Math.sin(p.angle) * cruise;

    p.vx += (targetVx - p.vx) * VELOCITY_EASING * dt;
    p.vy += (targetVy - p.vy) * VELOCITY_EASING * dt;

    // 3. Smooth fluid cursor/touch repulsion within 150px radius
    if (pointer.active) {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const distSq = dx * dx + dy * dy;

      if (distSq < radiusSq) {
        if (distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / REPULSION_RADIUS;
          const push = falloff * falloff * (0.65 + p.depth * 0.85) * dt;
          p.vx += (dx / dist) * push;
          p.vy += (dy / dist) * push;
        } else {
          p.vx += Math.cos(p.angle) * 0.5 * dt;
          p.vy += Math.sin(p.angle) * 0.5 * dt;
        }
      }
    }

    // 4. High viscous damping
    p.vx *= damping;
    p.vy *= damping;

    // 5. Advance position and wrap seamlessly across hero bounds
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (p.x < -wrapMargin) p.x = safeW + wrapMargin;
    else if (p.x > safeW + wrapMargin) p.x = -wrapMargin;

    if (p.y < -wrapMargin) p.y = safeH + wrapMargin;
    else if (p.y > safeH + wrapMargin) p.y = -wrapMargin;

    // 6. Slow opacity twinkle phase progression
    p.twinklePhase += p.twinkleSpeed * dt;
  }
}

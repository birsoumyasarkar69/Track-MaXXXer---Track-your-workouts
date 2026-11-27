/**
 * Computes the vertical scroll offset (window.scrollY) that centers an element
 * squarely across the horizontal equator (50vh) of the display.
 */
export function computeCenteredScrollY(
  elementTopInDocument: number,
  elementHeight: number,
  viewportHeight: number,
  maxScrollY: number
): number {
  const ideal = elementTopInDocument + elementHeight / 2 - viewportHeight / 2;
  return Math.max(0, Math.min(maxScrollY, Math.round(ideal)));
}

export type ShowcaseWheelTarget =
  | { kind: 'hero'; targetY: 0; featureIndex: 0 }
  | { kind: 'feature'; targetY: number; featureIndex: number }
  | { kind: 'benefits'; targetY: number; featureIndex: number };

/**
 * Strict one-step-per-scroll state machine across Hero <-> Feature 1 <-> Feature 2 <-> Feature 3 <-> Benefits ("Why Track MaXXXer"):
 * - Hero (above Feature 1): Down -> Feature 1; Up -> null (natural top scroll).
 * - Feature 1 (index 0): Down -> Feature 2; Up -> Hero (y = 0).
 * - Feature 2 (index 1): Down -> Feature 3; Up -> Feature 1.
 * - Feature 3 (index 2): Down -> Benefits ("Why Track MaXXXer"); Up -> Feature 2.
 * - Benefits top band: Down -> null (natural free scroll through Benefits/FAQ/Footer); Up -> Feature 3.
 * - Below Benefits top band: null (natural free scroll).
 */
export function getSequentialShowcaseWheelAction(
  currentY: number,
  stepTargets: readonly number[],
  benefitsTargetY: number,
  currentActiveIndex: number,
  direction: 1 | -1,
  bandPaddingPx = 90
): ShowcaseWheelTarget | null {
  if (stepTargets.length === 0) return null;

  const firstTargetY = stepTargets[0];
  const lastTargetY = stepTargets[stepTargets.length - 1];
  const lastIndex = stepTargets.length - 1;

  // 1. Hero region (above Feature 1)
  if (currentY < firstTargetY - bandPaddingPx) {
    if (direction === 1) {
      return { kind: 'feature', featureIndex: 0, targetY: firstTargetY };
    }
    return null;
  }

  // 2. Below Showcase (Benefits / FAQ / Footer)
  if (currentY > lastTargetY + bandPaddingPx) {
    // When positioned at the top of Why Track MaXXXer and scrolling up, snap cleanly back to Feature 3
    if (direction === -1 && currentY <= benefitsTargetY + bandPaddingPx + 30) {
      return { kind: 'feature', featureIndex: lastIndex, targetY: lastTargetY };
    }
    return null;
  }

  // 3. Inside Showcase steps: determine current step strictly (preferring currentActiveIndex clamped to valid steps)
  const clampedActive = Math.max(0, Math.min(lastIndex, currentActiveIndex));

  if (direction === 1) {
    if (clampedActive >= lastIndex) {
      return { kind: 'benefits', featureIndex: lastIndex, targetY: benefitsTargetY };
    }
    const nextIdx = clampedActive + 1;
    return { kind: 'feature', featureIndex: nextIdx, targetY: stepTargets[nextIdx] };
  }

  // direction === -1
  if (clampedActive <= 0) {
    return { kind: 'hero', featureIndex: 0, targetY: 0 };
  }
  const prevIdx = clampedActive - 1;
  return { kind: 'feature', featureIndex: prevIdx, targetY: stepTargets[prevIdx] };
}



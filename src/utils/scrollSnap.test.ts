import assert from 'node:assert/strict';
import test from 'node:test';
import { computeCenteredScrollY, getSequentialShowcaseWheelAction } from './scrollSnap';

test('computeCenteredScrollY aligns element midpoint to viewport equator', () => {
  // Element top=1000, height=400 => midpoint=1200. Viewport=900 => ideal scroll=1200-450=750
  assert.equal(computeCenteredScrollY(1000, 400, 900, 5000), 750);
  // Clamps to [0, maxScrollY]
  assert.equal(computeCenteredScrollY(50, 200, 900, 5000), 0);
  assert.equal(computeCenteredScrollY(4900, 400, 900, 4500), 4500);
});

test('getSequentialShowcaseWheelAction steps Hero <-> 1 <-> 2 <-> 3 <-> Why Track MaXXXer without skips', () => {
  const stepTargets = [900, 1650, 2400];
  const benefitsY = 3200;

  // Hero -> Feature 1 on scroll down; Hero scroll up stays free (null)
  assert.deepEqual(getSequentialShowcaseWheelAction(0, stepTargets, benefitsY, 0, 1), {
    kind: 'feature',
    featureIndex: 0,
    targetY: 900,
  });
  assert.equal(getSequentialShowcaseWheelAction(0, stepTargets, benefitsY, 0, -1), null);

  // Down: 1 -> 2 -> 3 -> Why Track MaXXXer
  assert.deepEqual(getSequentialShowcaseWheelAction(900, stepTargets, benefitsY, 0, 1), {
    kind: 'feature',
    featureIndex: 1,
    targetY: 1650,
  });
  assert.deepEqual(getSequentialShowcaseWheelAction(1650, stepTargets, benefitsY, 1, 1), {
    kind: 'feature',
    featureIndex: 2,
    targetY: 2400,
  });
  assert.deepEqual(getSequentialShowcaseWheelAction(2400, stepTargets, benefitsY, 2, 1), {
    kind: 'benefits',
    featureIndex: 2,
    targetY: 3200,
  });

  // At Why Track MaXXXer: scroll down releases naturally (null); scroll up snaps back to Feature 3
  assert.equal(getSequentialShowcaseWheelAction(3200, stepTargets, benefitsY, 2, 1), null);
  assert.deepEqual(getSequentialShowcaseWheelAction(3200, stepTargets, benefitsY, 2, -1), {
    kind: 'feature',
    featureIndex: 2,
    targetY: 2400,
  });

  // Up: 3 -> 2 -> 1 -> Hero
  assert.deepEqual(getSequentialShowcaseWheelAction(2400, stepTargets, benefitsY, 2, -1), {
    kind: 'feature',
    featureIndex: 1,
    targetY: 1650,
  });
  assert.deepEqual(getSequentialShowcaseWheelAction(1650, stepTargets, benefitsY, 1, -1), {
    kind: 'feature',
    featureIndex: 0,
    targetY: 900,
  });
  assert.deepEqual(getSequentialShowcaseWheelAction(900, stepTargets, benefitsY, 0, -1), {
    kind: 'hero',
    featureIndex: 0,
    targetY: 0,
  });

  // Farther down (FAQ / Footer): natural scroll in both directions
  assert.equal(getSequentialShowcaseWheelAction(4100, stepTargets, benefitsY, 2, 1), null);
  assert.equal(getSequentialShowcaseWheelAction(4100, stepTargets, benefitsY, 2, -1), null);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import type { PersonalRecord } from '../types';
import {
  evaluateSetAgainstTarget,
  getTargets,
  getTopSet,
  isSetMissingCompulsoryData,
  summarizeSetEvaluations,
} from './progressiveOverload';

test('getTopSet picks heaviest weight and breaks ties with most reps', () => {
  assert.equal(getTopSet(null), null);
  assert.equal(getTopSet([]), null);
  assert.deepEqual(
    getTopSet([
      { reps: 12, weight: 50 },
      { reps: 8, weight: 60 },
      { reps: 10, weight: 60 },
      { reps: 15, weight: 40 },
    ]),
    { reps: 10, weight: 60 }
  );
  assert.deepEqual(
    getTopSet([{ reps: 18 }, { reps: 25 }, { reps: 21 }]),
    { reps: 25 }
  );
});

test('a) last 3 sets of 60kg x 12 (weighted range 8-12) -> 62.5kg x 8 for each set', () => {
  const targets = getTargets(
    [
      { reps: 12, weight: 60 },
      { reps: 12, weight: 60 },
      { reps: 12, weight: 60 },
    ],
    { equipment: 'Barbell' }
  );

  assert.deepEqual(targets, [
    { reps: 8, weight: 62.5 },
    { reps: 8, weight: 62.5 },
    { reps: 8, weight: 62.5 },
  ]);
});

test('b) last 60kg x 9, 9, 8 -> 60x10, 60x10, 60x9', () => {
  const targets = getTargets(
    [
      { reps: 9, weight: 60 },
      { reps: 9, weight: 60 },
      { reps: 8, weight: 60 },
    ],
    { equipment: 'Barbell' }
  );

  assert.deepEqual(targets, [
    { reps: 10, weight: 60 },
    { reps: 10, weight: 60 },
    { reps: 9, weight: 60 },
  ]);
});

test('c) push-up last 25, 25 at bodyweight, RPE 10 -> 25, 25 (consolidate)', () => {
  const targets = getTargets(
    [
      { reps: 25, intensity: 10 },
      { reps: 25, intensity: 10 },
    ],
    { equipment: 'Bodyweight' }
  );

  assert.deepEqual(targets, [
    { reps: 25, consolidate: true },
    { reps: 25, consolidate: true },
  ]);
});

test('d) no history -> returns null', () => {
  assert.equal(getTargets(null, { equipment: 'Barbell' }), null);
  assert.equal(getTargets([], { equipment: 'Bodyweight' }), null);
});

test('e) logging set 2 at target weight with fewer reps triggers Weight target hit only on set 2 and keeps reps muted', () => {
  const targets = getTargets(
    [
      { reps: 12, weight: 60 },
      { reps: 12, weight: 60 },
      { reps: 12, weight: 60 },
    ],
    { equipment: 'Barbell' }
  );
  assert.ok(targets);

  const pr: PersonalRecord = {
    maxWeight: 60,
    bestWeightReps: 12,
    maxSetVolume: 720,
    bestReps: 12,
    bestRepsWeight: 60,
    achievedAt: '2026-11-01',
  };

  const set1Eval = evaluateSetAgainstTarget(
    { reps: 7, weight: 60 },
    targets[0],
    pr,
    'kg',
    false
  );
  const set2Eval = evaluateSetAgainstTarget(
    { reps: 6, weight: 62.5 },
    targets[1],
    pr,
    'kg',
    false
  );
  const set3Eval = evaluateSetAgainstTarget(
    { reps: 7, weight: 60 },
    targets[2],
    pr,
    'kg',
    false
  );

  assert.equal(set1Eval.weightHit, false);
  assert.equal(set1Eval.repsHit, false);
  assert.equal(set2Eval.weightHit, true);
  assert.equal(set2Eval.repsHit, false);
  assert.equal(set2Eval.newWeightPr, true);
  assert.equal(set3Eval.weightHit, false);

  const summary = summarizeSetEvaluations([set1Eval, set2Eval, set3Eval]);
  assert.deepEqual(summary, { setsHitCount: 0, totalSets: 3, newPrCount: 1 });
});

test('bodyweight at top of range (30 reps) suggests +1 kg added weight and reuses last set for extra sets', () => {
  const targets = getTargets(
    [
      { reps: 24 },
      { reps: 30 },
    ],
    { equipment: 'Bodyweight', targetCount: 3 }
  );

  assert.deepEqual(targets, [
    { reps: 25 },
    { reps: 10, weight: 1, suggestAddedWeight: true },
    { reps: 10, weight: 1, suggestAddedWeight: true },
  ]);
});

test('never suggests lower than last time when last reps were below bottom of range', () => {
  const targets = getTargets([{ reps: 5, weight: 80 }], { equipment: 'Barbell' });
  assert.deepEqual(targets, [{ reps: 6, weight: 80 }]);
});

test('isSetMissingCompulsoryData detects unfilled weight on weighted exercises and expanded empty added weight on bodyweight', () => {
  assert.equal(isSetMissingCompulsoryData({ reps: 10 }, false, false), true);
  assert.equal(isSetMissingCompulsoryData({ reps: 10, weight: 0 }, false, false), true);
  assert.equal(isSetMissingCompulsoryData({ reps: 10, weight: 60 }, false, false), false);
  assert.equal(isSetMissingCompulsoryData({ reps: 10 }, true, false), false);
  assert.equal(isSetMissingCompulsoryData({ reps: 10 }, true, true), true);
  assert.equal(isSetMissingCompulsoryData({ reps: 10, weight: 5 }, true, true), false);
});

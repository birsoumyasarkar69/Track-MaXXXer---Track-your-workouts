import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeElapsedSeconds,
  computeRemainingSeconds,
  formatClockSeconds,
  formatWorkoutDuration,
  isDraftEmpty,
  syncDraftWithCurrentDateTime,
} from './timers';

test('formatClockSeconds formats MM:SS and H:MM:SS accurately', () => {
  assert.equal(formatClockSeconds(0), '00:00');
  assert.equal(formatClockSeconds(9), '00:09');
  assert.equal(formatClockSeconds(90), '01:30');
  assert.equal(formatClockSeconds(3599), '59:59');
  assert.equal(formatClockSeconds(3600), '1:00:00');
  assert.equal(formatClockSeconds(3665), '1:01:05');
});

test('formatWorkoutDuration renders human-readable durations', () => {
  assert.equal(formatWorkoutDuration(12), '12s');
  assert.equal(formatWorkoutDuration(60), '1m');
  assert.equal(formatWorkoutDuration(155), '2m 35s');
  assert.equal(formatWorkoutDuration(3600), '1h 00m');
  assert.equal(formatWorkoutDuration(3905), '1h 05m 05s');
});

test('stopwatch and countdown helpers compute wall-clock seconds', () => {
  assert.equal(computeElapsedSeconds(0, 10_000, 15_400), 5);
  assert.equal(computeElapsedSeconds(12_000, null, 99_000), 12);
  assert.equal(computeElapsedSeconds(12_000, 20_000, 23_500), 15);

  assert.equal(computeRemainingSeconds(null, 90, 1000), 90);
  assert.equal(computeRemainingSeconds(50_000, 90, 20_000), 30);
  assert.equal(computeRemainingSeconds(50_000, 90, 52_000), 0);
});

test('syncDraftWithCurrentDateTime updates non-manual drafts in real time and preserves reference if unchanged', () => {
  const initial = {
    date: '2026-11-24',
    time: '08:00 AM',
    exercises: [],
    note: '',
  };
  const now = new Date('2026-11-25T14:35:00');
  const updated = syncDraftWithCurrentDateTime(initial, now, false);
  assert.equal(updated.date, '2026-11-25');
  assert.equal(updated.time, '02:35 PM');

  // Same minute returns exact same reference
  const sameMinute = syncDraftWithCurrentDateTime(updated, new Date('2026-11-25T14:35:45'), false);
  assert.equal(sameMinute, updated);

  // Manual override preserves user backdated date/time
  const manual = syncDraftWithCurrentDateTime(initial, now, true);
  assert.equal(manual, initial);
  assert.equal(manual.date, '2026-11-24');

  assert.equal(isDraftEmpty(initial), true);
  assert.equal(isDraftEmpty({ ...initial, note: 'heavy' }), false);
});

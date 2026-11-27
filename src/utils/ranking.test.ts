import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_EXERCISES } from '../data/exercises';
import { ALL_MUSCLES } from '../types';
import {
  compareWorkoutsDesc,
  createEmptyStats,
  formatSetSummary,
  formatSetWeightText,
  formatTimeAMPM,
  fuzzyMatchExercise,
  parseTimeAMPMToMinutes,
  rankExercises,
  suggestScheduleFromHistory,
  updateStatsForWorkout,
  workoutsToCsv,
} from './ranking';

const exerciseMap = new Map(SEED_EXERCISES.map((e) => [e.id, e]));

test('seed data has exactly 200 unique exercises with valid ranks and muscles', () => {
  assert.equal(SEED_EXERCISES.length, 200);
  const ids = new Set(SEED_EXERCISES.map((e) => e.id));
  const ranks = new Set(SEED_EXERCISES.map((e) => e.popularityRank));
  assert.equal(ids.size, 200);
  assert.equal(ranks.size, 200);
  for (let i = 1; i <= 200; i++) {
    assert.ok(ranks.has(i), `Missing popularity rank ${i}`);
  }
  const validMuscles = new Set(ALL_MUSCLES);
  for (const ex of SEED_EXERCISES) {
    assert.ok(validMuscles.has(ex.primaryMuscle), `Invalid muscle ${ex.primaryMuscle}`);
  }
});

test('new user sees pure popularity order (1..200) and Popular tag', () => {
  const stats = createEmptyStats();
  const ranked = rankExercises(SEED_EXERCISES, stats, null, new Date('2026-11-23T10:00:00'));
  assert.equal(ranked.length, 200);
  for (let i = 0; i < ranked.length; i++) {
    assert.equal(ranked[i].popularityRank, i + 1);
    assert.equal(ranked[i].reasonTag, 'Popular');
  }
});

test('frequent exercise rises significantly after uploads', () => {
  let stats = createEmptyStats();
  const targetId = 'cable-pull-through'; // popularityRank 192 (very low prior)
  // Log 15 workouts across recent dates (including Tuesdays) so personal weight dominates prior
  for (let i = 0; i < 15; i++) {
    const day = String(8 + i).padStart(2, '0');
    stats = updateStatsForWorkout(
      stats,
      [{ exerciseId: targetId, sets: [{ reps: 12, weight: 40 }] }],
      `2026-11-${day}`,
      exerciseMap
    ).nextStats;
  }

  // Check on Tuesday 2026-11-24
  const ranked = rankExercises(SEED_EXERCISES, stats, null, new Date('2026-11-24T10:00:00'));
  const idx = ranked.findIndex((e) => e.id === targetId);
  assert.ok(idx < 5, `Expected frequent exercise in top 5, got index ${idx}`);
});

test('weekday habit boosts exercise on that weekday and not other weekdays', () => {
  let stats = createEmptyStats();
  // Train pistol-squat (rank 189) exclusively on Mondays for 3 weeks
  const mondays = ['2026-11-02', '2026-11-09', '2026-11-16'];
  for (const d of mondays) {
    stats = updateStatsForWorkout(
      stats,
      [{ exerciseId: 'pistol-squat', sets: [{ reps: 8 }] }],
      d,
      exerciseMap
    ).nextStats;
  }
  // Train face-pull (rank 24) on Thursdays so Thursday has its own rival habit
  const thursdays = ['2026-11-05', '2026-11-12', '2026-11-19'];
  for (const d of thursdays) {
    stats = updateStatsForWorkout(
      stats,
      [{ exerciseId: 'face-pull', sets: [{ reps: 15, weight: 20 }] }],
      d,
      exerciseMap
    ).nextStats;
  }

  const onMonday = rankExercises(SEED_EXERCISES, stats, null, new Date('2026-11-23T10:00:00')); // Monday
  const onThursday = rankExercises(SEED_EXERCISES, stats, null, new Date('2026-11-26T10:00:00')); // Thursday

  const pistolMon = onMonday.find((e) => e.id === 'pistol-squat')!;
  const pistolThu = onThursday.find((e) => e.id === 'pistol-squat')!;
  const monRank = onMonday.findIndex((e) => e.id === 'pistol-squat');
  const thuRank = onThursday.findIndex((e) => e.id === 'pistol-squat');

  assert.ok(pistolMon.score > pistolThu.score);
  assert.ok(monRank < thuRank, `Expected better rank on Monday (${monRank}) than Thursday (${thuRank})`);
  assert.equal(pistolMon.reasonTag, 'Your Monday favorite');
});

test('schedule boosts scheduled muscles and marks isScheduledToday', () => {
  let stats = createEmptyStats();
  // Add 10 workouts so lambda < 1 and personal/schedule weight applies strongly
  for (let i = 0; i < 10; i++) {
    stats = updateStatsForWorkout(
      stats,
      [{ exerciseId: 'barbell-bench-press', sets: [{ reps: 5, weight: 100 }] }],
      '2026-11-01',
      exerciseMap
    ).nextStats;
  }

  // Schedule calves for Wednesday (day 3)
  const schedule = {
    3: { isRestDay: false, muscles: ['calves' as const] },
  };
  const wednesday = new Date('2026-11-25T10:00:00'); // Wednesday
  const ranked = rankExercises(SEED_EXERCISES, stats, schedule, wednesday);

  const calfItem = ranked.find((e) => e.id === 'standing-calf-raise')!;
  const chestItem = ranked.find((e) => e.id === 'incline-dumbbell-press')!;
  assert.equal(calfItem.isScheduledToday, true);
  assert.equal(chestItem.isScheduledToday, false);
  assert.ok(calfItem.score > chestItem.score);
});

test('21-day half-life decay lowers older habits compared to recent habits', () => {
  let stats = createEmptyStats();
  // Old habit: barbell-bench-press (rank 1) logged 5 times 63 days ago (Monday 2026-09-21 -> 3 half-lives = 0.625)
  for (let i = 0; i < 5; i++) {
    stats = updateStatsForWorkout(
      stats,
      [{ exerciseId: 'barbell-bench-press', sets: [{ reps: 8, weight: 80 }] }],
      '2026-09-21',
      exerciseMap
    ).nextStats;
  }
  // Recent habit: seated-cable-row (rank 9) logged 2 times yesterday (Saturday 2026-11-21 -> ~1.93)
  for (let i = 0; i < 2; i++) {
    stats = updateStatsForWorkout(
      stats,
      [{ exerciseId: 'seated-cable-row', sets: [{ reps: 10, weight: 60 }] }],
      '2026-11-21',
      exerciseMap
    ).nextStats;
  }

  // Evaluate on Tuesday 2026-11-24 (neither Monday nor Saturday, so weekday/muscle don't bias)
  const ranked = rankExercises(SEED_EXERCISES, stats, null, new Date('2026-11-24T10:00:00'));
  const rowIdx = ranked.findIndex((e) => e.id === 'seated-cable-row');
  const benchIdx = ranked.findIndex((e) => e.id === 'barbell-bench-press');
  assert.ok(rowIdx < benchIdx, `Expected recent habit (${rowIdx}) to beat decayed old habit (${benchIdx})`);
});

test('PR detection, schedule suggestion, fuzzy match, and CSV export work accurately', () => {
  let stats = createEmptyStats();
  const r1 = updateStatsForWorkout(
    stats,
    [{ exerciseId: 'barbell-bench-press', sets: [{ reps: 5, weight: 80 }] }],
    '2026-11-18', // Wednesday
    exerciseMap
  );
  stats = r1.nextStats;
  assert.equal(r1.newPrs.length, 0); // baseline set

  const r2 = updateStatsForWorkout(
    stats,
    [{ exerciseId: 'barbell-bench-press', sets: [{ reps: 5, weight: 85 }] }],
    '2026-11-25', // Wednesday
    exerciseMap
  );
  stats = r2.nextStats;
  assert.equal(r2.newPrs.length, 1);
  assert.equal(r2.newPrs[0].type, 'weight');
  assert.equal(r2.newPrs[0].value, 85);

  const suggested = suggestScheduleFromHistory(stats);
  assert.ok(suggested.suggestions.some((s) => s.weekday === 3 && s.muscles.includes('chest')));

  assert.equal(fuzzyMatchExercise('bench', exerciseMap.get('barbell-bench-press')!), true);
  assert.equal(fuzzyMatchExercise('bbpress', exerciseMap.get('barbell-bench-press')!), true);
  assert.equal(fuzzyMatchExercise('squat', exerciseMap.get('barbell-bench-press')!), false);

  const csv = workoutsToCsv(
    [
      {
        id: 'w1',
        userId: 'u1',
        date: '2026-11-22',
        exercises: [{ exerciseId: 'barbell-bench-press', sets: [{ reps: 5, weight: 85, intensity: 8 }] }],
        note: 'Felt strong, fast bar speed',
        uploadedAt: '2026-11-22T10:00:00Z',
        expireAt: '2027-01-21T10:00:00Z',
      },
    ],
    exerciseMap,
    'kg'
  );
  assert.ok(csv.includes('weight_kg'));
  assert.ok(csv.includes('"Felt strong, fast bar speed"'));
  assert.ok(csv.includes('Barbell Bench Press'));
});

test('AM/PM time helpers format, parse, and sort same-day workouts accurately', () => {
  assert.equal(formatTimeAMPM(new Date('2026-11-22T00:05:00')), '12:05 AM');
  assert.equal(formatTimeAMPM(new Date('2026-11-22T12:30:00')), '12:30 PM');
  assert.equal(formatTimeAMPM(new Date('2026-11-22T18:09:00')), '06:09 PM');

  assert.equal(parseTimeAMPMToMinutes('12:00 AM'), 0);
  assert.equal(parseTimeAMPMToMinutes('07:30 AM'), 450);
  assert.equal(parseTimeAMPMToMinutes('12:15 PM'), 735);
  assert.equal(parseTimeAMPMToMinutes('08:45 PM'), 1245);

  const morning = {
    id: 'w-am',
    userId: 'u1',
    date: '2026-11-22',
    time: '07:30 AM',
    exercises: [],
    note: '',
    uploadedAt: '2026-11-22T15:30:00Z',
    expireAt: '2027-01-21T15:30:00Z',
  };
  const evening = {
    id: 'w-pm',
    userId: 'u1',
    date: '2026-11-22',
    time: '06:45 PM',
    exercises: [],
    note: '',
    uploadedAt: '2026-11-22T15:00:00Z',
    expireAt: '2027-01-21T15:00:00Z',
  };

  const sorted = [morning, evening].sort(compareWorkoutsDesc);
  assert.equal(sorted[0].id, 'w-pm');
  assert.equal(sorted[1].id, 'w-am');
});

test('bodyweight formatting displays Bodyweight instead of 0 and supports optional added weight', () => {
  assert.equal(formatSetWeightText(undefined, 'kg', 'Bodyweight'), 'Bodyweight');
  assert.equal(formatSetWeightText(0, 'kg', 'Bodyweight'), 'Bodyweight');
  assert.equal(formatSetWeightText(15, 'kg', 'Bodyweight'), 'Bodyweight + 15 kg');
  assert.equal(formatSetSummary({ reps: 12 }, 'kg', 'Bodyweight'), '12 reps · Bodyweight');
  assert.equal(
    formatSetSummary({ reps: 10, weight: 0, intensity: 8 }, 'lb', 'Bodyweight'),
    '10 reps · Bodyweight · RPE 8'
  );
  assert.equal(
    formatSetSummary({ reps: 8, weight: 25 }, 'lb', 'Bodyweight'),
    '8 reps · Bodyweight + 25 lb'
  );
  // Non-bodyweight unchanged
  assert.equal(formatSetSummary({ reps: 5, weight: 100 }, 'kg', 'Barbell'), '5 reps × 100 kg');

  const bwCsv = workoutsToCsv(
    [
      {
        id: 'w-bw',
        userId: 'u1',
        date: '2026-11-22',
        time: '08:15 AM',
        exercises: [{ exerciseId: 'pull-up', sets: [{ reps: 10 }] }],
        note: '',
        uploadedAt: '2026-11-22T08:15:00Z',
        expireAt: '2027-01-21T08:15:00Z',
      },
    ],
    exerciseMap,
    'kg'
  );
  assert.ok(bwCsv.includes('08:15 AM'));
  assert.ok(bwCsv.includes(',Bodyweight,'));
});

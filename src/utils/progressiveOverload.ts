import type { PersonalRecord, WorkoutSet } from '../types';

export const PROGRESSIVE_OVERLOAD_CONFIG = {
  repRange: {
    weighted: { min: 8, max: 12 },
    bodyweight: { min: 10, max: 30 },
  },
  weightStep: {
    barbellMachineCable: 2.5,
    dumbbellIsolationBodyweight: 1,
  },
} as const;

export interface ExerciseTargetConfig {
  equipment?: string;
  name?: string;
  primaryMuscle?: string;
  isBodyweight?: boolean;
  repRange?: { min: number; max: number };
  weightStep?: number;
  targetCount?: number;
}

export interface SetTarget {
  reps: number;
  weight?: number;
  suggestAddedWeight?: boolean;
  consolidate?: boolean;
}

export interface SetEvaluation {
  weightApplicable: boolean;
  weightHit: boolean;
  repsHit: boolean;
  targetWeightLabel: string | null;
  targetRepsLabel: string;
  newWeightPr: boolean;
  newRepPr: boolean;
  fullTargetHit: boolean;
}

function roundWeight(value: number): number {
  return Math.round(value * 100) / 100;
}

function isBodyweightConfig(config: ExerciseTargetConfig): boolean {
  if (typeof config.isBodyweight === 'boolean') {
    return config.isBodyweight;
  }
  return (config.equipment ?? '').trim().toLowerCase() === 'bodyweight';
}

function resolveWeightStep(config: ExerciseTargetConfig): number {
  if (typeof config.weightStep === 'number' && config.weightStep > 0) {
    return config.weightStep;
  }
  const equipment = (config.equipment ?? '').trim().toLowerCase();
  const muscle = (config.primaryMuscle ?? '').trim().toLowerCase();
  const name = (config.name ?? '').trim().toLowerCase();

  if (equipment === 'bodyweight' || equipment === 'dumbbell') {
    return PROGRESSIVE_OVERLOAD_CONFIG.weightStep.dumbbellIsolationBodyweight;
  }

  const isIsolationName = /\b(curl|extension|raise|fly|flye|pushdown|kickback|shrug)\b/.test(
    name
  );
  const isSmallIsolationMuscle =
    muscle === 'biceps' || muscle === 'triceps' || muscle === 'forearms' || muscle === 'calves';

  if (equipment !== 'barbell' && (isIsolationName || isSmallIsolationMuscle)) {
    return PROGRESSIVE_OVERLOAD_CONFIG.weightStep.dumbbellIsolationBodyweight;
  }

  if (equipment === 'barbell' || equipment === 'machine' || equipment === 'cable') {
    return PROGRESSIVE_OVERLOAD_CONFIG.weightStep.barbellMachineCable;
  }

  return PROGRESSIVE_OVERLOAD_CONFIG.weightStep.dumbbellIsolationBodyweight;
}

function resolveRepRange(config: ExerciseTargetConfig, isBodyweight: boolean): {
  min: number;
  max: number;
} {
  if (config.repRange) {
    return config.repRange;
  }
  return isBodyweight
    ? PROGRESSIVE_OVERLOAD_CONFIG.repRange.bodyweight
    : PROGRESSIVE_OVERLOAD_CONFIG.repRange.weighted;
}

export function getTopSet(sets: WorkoutSet[] | null | undefined): WorkoutSet | null {
  if (!sets || sets.length === 0) {
    return null;
  }

  let best = sets[0];
  let bestWeight = typeof best.weight === 'number' && best.weight > 0 ? best.weight : 0;

  for (let i = 1; i < sets.length; i++) {
    const candidate = sets[i];
    const candidateWeight =
      typeof candidate.weight === 'number' && candidate.weight > 0 ? candidate.weight : 0;
    if (
      candidateWeight > bestWeight ||
      (candidateWeight === bestWeight && candidate.reps > best.reps)
    ) {
      best = candidate;
      bestWeight = candidateWeight;
    }
  }

  return best;
}

export function getTargets(
  lastSets: WorkoutSet[] | null | undefined,
  exerciseConfig: ExerciseTargetConfig = {}
): SetTarget[] | null {
  if (!lastSets || lastSets.length === 0) {
    return null;
  }

  const isBodyweight = isBodyweightConfig(exerciseConfig);
  const repRange = resolveRepRange(exerciseConfig, isBodyweight);
  const weightStep = resolveWeightStep(exerciseConfig);
  const count = Math.max(lastSets.length, exerciseConfig.targetCount ?? lastSets.length);

  const targets: SetTarget[] = [];

  for (let i = 0; i < count; i++) {
    const source = lastSets[Math.min(i, lastSets.length - 1)];
    const lastReps = Math.max(1, Math.round(source.reps));
    const hasAddedOrLoadedWeight = typeof source.weight === 'number' && source.weight > 0;
    const lastWeight = hasAddedOrLoadedWeight ? source.weight! : undefined;

    // RPE 10 -> consolidate at same weight and reps
    if (source.intensity === 10) {
      targets.push({
        reps: lastReps,
        ...(lastWeight !== undefined ? { weight: lastWeight } : {}),
        consolidate: true,
      });
      continue;
    }

    // Bodyweight with no added weight: reps-only until top of range, then +1 kg added weight
    if (isBodyweight && lastWeight === undefined) {
      if (lastReps >= repRange.max) {
        targets.push({
          reps: repRange.min,
          weight: PROGRESSIVE_OVERLOAD_CONFIG.weightStep.dumbbellIsolationBodyweight,
          suggestAddedWeight: true,
        });
      } else {
        targets.push({
          reps: lastReps + 1,
        });
      }
      continue;
    }

    // Weighted (or bodyweight with existing added weight)
    if (lastWeight !== undefined && lastReps >= repRange.max) {
      const nextWeight = roundWeight(lastWeight + weightStep);
      const nextReps = nextWeight > lastWeight ? repRange.min : Math.max(repRange.min, lastReps);
      targets.push({
        reps: nextReps,
        weight: nextWeight,
      });
      continue;
    }

    // Otherwise stay at same weight (if any) and add +1 rep (never lower than last time)
    targets.push({
      reps: lastReps + 1,
      ...(lastWeight !== undefined ? { weight: lastWeight } : {}),
    });
  }

  return targets;
}

export function evaluateSetAgainstTarget(
  currentSet: WorkoutSet,
  target: SetTarget | undefined,
  personalRecord: PersonalRecord | undefined,
  unit: 'kg' | 'lb',
  isBodyweight: boolean
): SetEvaluation {
  const currentWeight = typeof currentSet.weight === 'number' && currentSet.weight > 0
    ? currentSet.weight
    : 0;
  const currentReps = Math.max(0, Math.round(currentSet.reps || 0));

  const targetWeight = target && typeof target.weight === 'number' && target.weight > 0
    ? target.weight
    : 0;
  const weightApplicable = targetWeight > 0;
  const weightHit = weightApplicable && currentWeight >= targetWeight;
  const repsHit = target ? currentReps >= target.reps : false;

  const targetWeightLabel = weightApplicable
    ? isBodyweight
      ? `Target: BW + ${targetWeight} ${unit}`
      : `Target: ${targetWeight} ${unit}`
    : null;
  const targetRepsLabel = target ? `Target: ${target.reps} reps` : '';

  const newWeightPr = Boolean(
    personalRecord && currentWeight > 0 && currentWeight > personalRecord.maxWeight
  );
  const newRepPr = Boolean(
    personalRecord && personalRecord.bestReps > 0 && currentReps > personalRecord.bestReps
  );

  const fullTargetHit = Boolean(target && repsHit && (!weightApplicable || weightHit));

  return {
    weightApplicable,
    weightHit,
    repsHit,
    targetWeightLabel,
    targetRepsLabel,
    newWeightPr,
    newRepPr,
    fullTargetHit,
  };
}

export function summarizeSetEvaluations(evaluations: SetEvaluation[]): {
  setsHitCount: number;
  totalSets: number;
  newPrCount: number;
} {
  const totalSets = evaluations.length;
  const setsHitCount = evaluations.filter((e) => e.fullTargetHit).length;
  const hasWeightPr = evaluations.some((e) => e.newWeightPr);
  const hasRepPr = evaluations.some((e) => e.newRepPr);
  const newPrCount = (hasWeightPr ? 1 : 0) + (hasRepPr ? 1 : 0);

  return { setsHitCount, totalSets, newPrCount };
}

export function isSetMissingCompulsoryData(
  set: WorkoutSet,
  isBodyweight: boolean,
  isAddedWeightExpanded: boolean
): boolean {
  if (!Number.isFinite(set.reps) || set.reps < 1) {
    return true;
  }
  if (isBodyweight) {
    if (
      isAddedWeightExpanded &&
      (typeof set.weight !== 'number' || Number.isNaN(set.weight) || set.weight <= 0)
    ) {
      return true;
    }
    return false;
  }
  return typeof set.weight !== 'number' || Number.isNaN(set.weight) || set.weight <= 0;
}

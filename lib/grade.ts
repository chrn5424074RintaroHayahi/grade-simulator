export type EvaluationItem = {
  id: string;
  name: string;
  weight: string;
  earned: string;
};

export type GradeThresholds = {
  C: string;
  B: string;
  A: string;
  S: string;
};

function toNumber(value: string) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export function round1(value: number) {
  return Math.round(value * 10) / 10;
}

export function calculate(items: EvaluationItem[], thresholds: GradeThresholds, predictedRate: string) {
    const configuredWeight = items.reduce(
      (sum, item) => sum + toNumber(item.weight),
      0,
    );

    const completedItems = items.filter((item) => item.earned.trim() !== "");

    const completedWeight = completedItems.reduce(
      (sum, item) => sum + toNumber(item.weight),
      0,
    );

    const currentScore = completedItems.reduce(
      (sum, item) => sum + toNumber(item.earned),
      0,
    );

    const remainingWeight = Math.max(configuredWeight - completedWeight, 0);
    const predictedRemaining =
      remainingWeight * (toNumber(predictedRate) / 100);
    const predictedFinal = currentScore + predictedRemaining;

    const thresholdValues = {
      C: toNumber(thresholds.C),
      B: toNumber(thresholds.B),
      A: toNumber(thresholds.A),
      S: toNumber(thresholds.S),
    };

    const grade =
      predictedFinal >= thresholdValues.S
        ? "S"
        : predictedFinal >= thresholdValues.A
          ? "A"
          : predictedFinal >= thresholdValues.B
            ? "B"
            : predictedFinal >= thresholdValues.C
              ? "C"
              : "単位取得基準未満";

    const needs = {
      C: Math.max(thresholdValues.C - currentScore, 0),
      B: Math.max(thresholdValues.B - currentScore, 0),
      A: Math.max(thresholdValues.A - currentScore, 0),
      S: Math.max(thresholdValues.S - currentScore, 0),
    };

    const invalidEarned = items.some((item) => {
      if (item.earned.trim() === "") return false;
      return (
        !Number.isFinite(Number(item.earned)) || toNumber(item.earned) < 0 ||
        toNumber(item.earned) > toNumber(item.weight)
      );
    });

    const invalidWeight =
      Math.abs(configuredWeight - 100) > 0.000001 ||
      items.some((item) => item.weight.trim() === "" || !Number.isFinite(Number(item.weight)) || toNumber(item.weight) < 0);

    const invalidThresholds = Object.values(thresholds).some((value) => value.trim() === "" || !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 100) || !(
      thresholdValues.C <= thresholdValues.B &&
      thresholdValues.B <= thresholdValues.A &&
      thresholdValues.A <= thresholdValues.S
    );

    const invalidRate = predictedRate.trim() === "" || !Number.isFinite(Number(predictedRate)) || Number(predictedRate) < 0 || Number(predictedRate) > 100;

    return {
      invalidRate,
      configuredWeight,
      currentScore,
      remainingWeight,
      predictedFinal,
      grade,
      needs,
      invalidEarned,
      invalidWeight,
      invalidThresholds,
    };
}

export function isInvalid(result: ReturnType<typeof calculate>) {
  return result.invalidEarned || result.invalidWeight || result.invalidThresholds || result.invalidRate;
}

export type RequirementStatus = "pending" | "met" | "unmet";
export type Requirement = { id: string; name: string; status: RequirementStatus };

export function isRequirement(value: unknown): value is Requirement {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Partial<Requirement>;
  return typeof item.id === "string" && typeof item.name === "string" &&
    (item.status === "pending" || item.status === "met" || item.status === "unmet");
}

export function summarizeRequirements(requirements: Requirement[]) {
  const invalid = requirements.some((item) => !item.name.trim());
  const unmet = requirements.filter((item) => item.status === "unmet").length;
  const pending = requirements.filter((item) => item.status === "pending").length;
  const met = requirements.filter((item) => item.status === "met").length;
  const status = invalid ? "invalid" : requirements.length === 0 ? "unregistered" :
    unmet > 0 ? "unmet" : pending > 0 ? "pending" : "met";
  return { invalid, unmet, pending, met, status };
}

export function assessCredit(result: ReturnType<typeof calculate>, requirements: Requirement[]) {
  const conditions = summarizeRequirements(requirements);
  if (isInvalid(result) || conditions.invalid) return "入力内容を確認してください";
  if (result.needs.C > result.remainingWeight + 0.000001) return "残りの配点では得点基準に到達できません";
  if (conditions.status === "unmet") return "必須条件が未達成です（得点だけでは判定できません）";
  if (conditions.status === "pending") return "必須条件の達成状況を確認してください";
  if (conditions.status === "unregistered") return "必須条件未登録：シラバスを確認してください";
  if (result.needs.C === 0) return "得点基準と登録済みの必須条件を達成";
  if (result.grade !== "単位取得基準未満") return "登録条件達成・予想得点は基準以上";
  return "登録条件達成・予想得点は基準未満";
}

/** Required percentage of the remaining available points, not a pass probability. */
export function targetProgress(result: ReturnType<typeof calculate>, grade: keyof GradeThresholds) {
  const needed = result.needs[grade];
  if (isInvalid(result)) return { status: "invalid" as const, rate: null };
  if (needed <= 0.000001) return { status: "achieved" as const, rate: 0 };
  if (result.remainingWeight <= 0 || needed > result.remainingWeight + 0.000001) {
    return { status: "impossible" as const, rate: null };
  }
  const rate = Math.min(100, Math.ceil((needed / result.remainingWeight) * 1000 - 1e-9) / 10);
  return { status: "reachable" as const, rate };
}

export function targetRateLabel(result: ReturnType<typeof calculate>, grade: keyof GradeThresholds) {
  const progress = targetProgress(result, grade);
  if (progress.status === "invalid") return "入力を確認";
  if (progress.status === "achieved") return "得点基準達成";
  if (progress.status === "impossible") return "残りの配点では到達不可";
  return "残りの " + progress.rate + "% 以上";
}

/** Triage for review, not a prediction of study time or success. */
export function reviewPriority(result: ReturnType<typeof calculate>, requirements: Requirement[]) {
  const condition = summarizeRequirements(requirements);
  const target = targetProgress(result, "C");
  if (target.status === "invalid" || condition.invalid) return { order: 0, label: "入力を確認", rate: 0 };
  if (target.status === "impossible") return { order: 1, label: "得点基準に到達不可・確認優先", rate: 0 };
  if (condition.status === "unmet") return { order: 2, label: "未達成条件あり・確認優先", rate: target.rate ?? 0 };
  if (condition.status === "pending" || condition.status === "unregistered") return { order: 3, label: "条件の確認が必要", rate: target.rate ?? 0 };
  if (target.status === "reachable") return { order: 4, label: "残りの得点を確保", rate: target.rate ?? 0 };
  return { order: 5, label: "登録条件・得点基準達成", rate: 0 };
}

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../lib/grade.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
const { calculate, assessCredit, summarizeRequirements, isRequirement } = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));

const thresholds = { C: "60", B: "70", A: "80", S: "90" };
const item = (weight, earned) => ({ id: weight, name: "評価", weight, earned });
const req = (status, name = "出席10回以上") => ({ id: status, name, status });
const score = (current = "42", rate = "70") => calculate([item("60", current), item("40", "")], thresholds, rate);
const achieved = calculate([item("80", "65"), item("20", "")], thresholds, "0");
const cases = [
  ["42点・残り40点の予測", () => { const r = score(); assert.equal(r.needs.C, 18); assert.equal(r.predictedFinal, 70); assert.equal(r.grade, "B"); }],
  ["45点・残り50点の予測", () => { const r = calculate([item("20", "18"), item("30", "27"), item("50", "")], thresholds, "70"); assert.equal(r.predictedFinal, 80); assert.equal(r.grade, "A"); }],
  ["基準到達済み", () => assert.equal(achieved.needs.C, 0)],
  ["獲得点超過", () => assert.equal(score("61").invalidEarned, true)],
  ["配点不足", () => assert.equal(calculate([item("90", "")], thresholds, "70").invalidWeight, true)],
  ["基準逆転", () => assert.equal(calculate([item("100", "")], {...thresholds, B:"50"}, "70").invalidThresholds, true)],
  ["0点は確定済み", () => { const r = score("0"); assert.equal(r.remainingWeight, 40); assert.match(assessCredit(r, [req("met")]), /到達できません/); }],
  ["条件未登録", () => assert.match(assessCredit(achieved, []), /未登録/)],
  ["得点基準達成でも条件未達成", () => assert.match(assessCredit(achieved, [req("unmet")]), /未達成/)],
  ["条件未確認", () => assert.match(assessCredit(achieved, [req("pending")]), /確認してください/)],
  ["得点基準と条件達成", () => assert.equal(assessCredit(achieved, [req("met")]), "得点基準と登録済みの必須条件を達成")],
  ["条件達成・予想得点以上", () => assert.equal(assessCredit(score(), [req("met")]), "登録条件達成・予想得点は基準以上")],
  ["条件達成・予想得点未満", () => assert.equal(assessCredit(score("42","0"), [req("met")]), "登録条件達成・予想得点は基準未満")],
  ["条件名空欄", () => assert.equal(summarizeRequirements([req("met"," ")]).invalid, true)],
  ["複数条件の未達成を優先", () => assert.equal(summarizeRequirements([req("met"),req("pending"),req("unmet")]).status, "unmet")],
  ["不正な保存済み状態", () => assert.equal(isRequirement(req("other")), false)]
];
for (const [name, run] of cases) test(name, run);

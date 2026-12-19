"use client";

import { useEffect, useMemo, useState } from "react";

import { calculate, round1, isInvalid, isRequirement, summarizeRequirements, assessCredit, targetRateLabel, reviewPriority, type EvaluationItem, type GradeThresholds, type Requirement, type RequirementStatus } from "../lib/grade";

type SavedData = {
  subject: string;
  syllabusUrl: string;
  items: EvaluationItem[];
  thresholds: GradeThresholds;
  predictedRate: string;
  requirements?: Requirement[];
};

type Course = SavedData & { id: string };
const storageKey = "gradeSimulatorV3";

const initialItems: EvaluationItem[] = [
  { id: "quiz", name: "小テスト", weight: "20", earned: "" },
  { id: "report", name: "レポート", weight: "30", earned: "" },
  { id: "exam", name: "期末試験", weight: "50", earned: "" },
];

const defaultThresholds: GradeThresholds = {
  C: "60",
  B: "70",
  A: "80",
  S: "90",
};

function isSavedData(value: unknown): value is SavedData {
  if (typeof value !== "object" || value === null) return false;
  const data = value as Partial<SavedData>;
  return typeof data.subject === "string" && typeof data.syllabusUrl === "string" &&
    typeof data.predictedRate === "string" && data.predictedRate.trim() !== "" &&
    Number.isFinite(Number(data.predictedRate)) && Number(data.predictedRate) >= 0 && Number(data.predictedRate) <= 100 &&
    (data.requirements === undefined || (Array.isArray(data.requirements) && data.requirements.every(isRequirement))) &&
    Array.isArray(data.items) && data.items.every((item) => item && ["id", "name", "weight", "earned"].every((key) => typeof item[key as keyof EvaluationItem] === "string")) &&
    !!data.thresholds && (["C", "B", "A", "S"] as const).every((grade) => typeof data.thresholds?.[grade] === "string");
}

function isCourse(value: unknown): value is Course {
  return isSavedData(value) && typeof (value as Course).id === "string";
}

export default function Home() {
  const [subject, setSubject] = useState("");
  const [syllabusUrl, setSyllabusUrl] = useState("");
  const [items, setItems] = useState<EvaluationItem[]>(initialItems);
  const [thresholds, setThresholds] =
    useState<GradeThresholds>(defaultThresholds);
  const [predictedRate, setPredictedRate] = useState("70");
  const [savedMessage, setSavedMessage] = useState("");
  const [requirements, setRequirements] = useState<Requirement[]>([]);

  const [courses, setCourses] = useState<Course[]>([]);
  const [sortByPriority, setSortByPriority] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = localStorage.getItem(storageKey);
        const legacy = stored === null ? localStorage.getItem("gradeSimulatorV2") : null;
        let loaded: Course[] = [];
        let selected: string | null = null;
        if (stored !== null) {
          const data = JSON.parse(stored) as { courses?: unknown; activeId?: unknown };
          if (!data || !Array.isArray(data.courses) || !data.courses.every(isCourse)) throw new Error("invalid storage");
          loaded = data.courses;
          selected = typeof data.activeId === "string" ? data.activeId : null;
        } else if (legacy !== null) {
          const data: unknown = JSON.parse(legacy);
          if (!isSavedData(data)) throw new Error("invalid legacy");
          const course = { ...data, id: crypto.randomUUID() };
          loaded = [course];
          selected = course.id;
        }
        setCourses(loaded);
        const current = loaded.find((course) => course.id === selected) ?? loaded[0];
        if (current) {
          setActiveId(current.id);
          setSubject(current.subject);
          setSyllabusUrl(current.syllabusUrl);
          setItems(current.items);
          setThresholds(current.thresholds);
          setPredictedRate(current.predictedRate);
          setRequirements(current.requirements ?? []);
        }
      } catch {
        setStorageError("保存データを読み込めませんでした。上書き防止のため保存を停止しています。");
      } finally {
        setReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const result = useMemo(() => calculate(items, thresholds, predictedRate), [items, thresholds, predictedRate]);

  const courseSummaries = useMemo(() => {
    const summaries = courses.map((course) => {
      const score = calculate(course.items, course.thresholds, course.predictedRate);
      const conditions = summarizeRequirements(course.requirements ?? []);
      return { course, score, conditions, priority: reviewPriority(score, course.requirements ?? []) };
    });
    return sortByPriority
      ? summaries.sort((a, b) => a.priority.order - b.priority.order || b.priority.rate - a.priority.rate)
      : summaries;
  }, [courses, sortByPriority]);

  const updateItem = (
    id: string,
    field: "name" | "weight" | "earned",
    value: string,
  ) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
  };

  const addItem = () => {
    setItems((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        name: "",
        weight: "",
        earned: "",
      },
    ]);
  };

  const removeItem = (id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  };

  const conditionSummary = summarizeRequirements(requirements);
  const draft: SavedData = { subject, syllabusUrl, items, thresholds, predictedRate, requirements };
  const hasError = isInvalid(result) || conditionSummary.invalid;

  const addRequirement = () => setRequirements((current) => [...current, { id: crypto.randomUUID(), name: "", status: "pending" }]);
  const updateRequirement = (id: string, changes: Partial<Pick<Requirement, "name" | "status">>) => {
    setRequirements((current) => current.map((item) => item.id === id ? { ...item, ...changes } : item));
  };
  const removeRequirement = (id: string) => setRequirements((current) => current.filter((item) => item.id !== id));
  const activeCourse = courses.find((course) => course.id === activeId);
  const dirty = activeCourse
    ? JSON.stringify(draft) !== JSON.stringify({
        subject: activeCourse.subject, syllabusUrl: activeCourse.syllabusUrl, items: activeCourse.items,
        thresholds: activeCourse.thresholds, predictedRate: activeCourse.predictedRate, requirements: activeCourse.requirements ?? [],
      })
    : subject !== "" || syllabusUrl !== "" || JSON.stringify(items) !== JSON.stringify(initialItems) ||
      JSON.stringify(thresholds) !== JSON.stringify(defaultThresholds) || predictedRate !== "70" || requirements.length > 0;

  const persist = (next: Course[], selected: string | null) => {
    if (!ready || storageError) return false;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ courses: next, activeId: selected }));
      setCourses(next);
      return true;
    } catch {
      setSavedMessage("保存できませんでした。ブラウザの保存設定を確認してください。");
      return false;
    }
  };

  const openCourse = (course?: Course) => {
    setActiveId(course?.id ?? null);
    setSubject(course?.subject ?? "");
    setSyllabusUrl(course?.syllabusUrl ?? "");
    setItems(course?.items ?? initialItems);
    setThresholds(course?.thresholds ?? defaultThresholds);
    setPredictedRate(course?.predictedRate ?? "70");
    setRequirements(course?.requirements ?? []);
    setSavedMessage("");
  };

  const selectCourse = (course?: Course) => {
    if (!ready || (course && course.id === activeId)) return;
    if (dirty && !window.confirm("未保存の変更を破棄して切り替えますか？")) return;
    openCourse(course);
  };

  const saveData = () => {
    if (!ready || storageError || hasError || !subject.trim()) return;
    const id = activeId ?? crypto.randomUUID();
    const course: Course = { ...draft, subject: subject.trim(), id };
    const next = activeCourse ? courses.map((entry) => entry.id === id ? course : entry) : [...courses, course];
    if (persist(next, id)) {
      setActiveId(id);
      setSubject(course.subject);
      setSavedMessage("入力内容を保存しました。");
    }
  };

  const deleteCourse = (course: Course) => {
    if (!window.confirm(course.subject + "を削除しますか？")) return;
    if (course.id === activeId && dirty && !window.confirm("未保存の変更も破棄しますか？")) return;
    const next = courses.filter((entry) => entry.id !== course.id);
    const selected = course.id === activeId ? next[0] : activeCourse;
    if (persist(next, selected?.id ?? null) && course.id === activeId) openCourse(selected);
  };

  return (
    <main className="min-h-screen bg-zinc-100 px-4 py-8 text-zinc-900">
      <div className="mx-auto max-w-4xl space-y-6">
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold text-zinc-500">
            単位・評定シミュレーター
          </p>
          <h1 className="mt-1 text-3xl font-bold">あと何点？</h1>
          <p className="mt-2 text-zinc-600">
            シラバスの評価配分と現在の得点から、目標評定までの必要点と最終評定の見込みを確認します。
          </p>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">履修科目一覧</h2>
              <p className="mt-1 text-sm text-zinc-500">保存済みの科目の必要得点率と必須条件を比較できます。未保存の変更は一覧に反映されません。</p>
            </div>
            <button type="button" disabled={!ready} onClick={() => selectCourse()} className="rounded-lg bg-zinc-900 px-4 py-2 font-semibold text-white disabled:opacity-50">新しい科目</button>
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={sortByPriority} onChange={(e) => setSortByPriority(e.target.checked)} />確認優先順で表示</label>
          <p className="mt-2 text-xs text-zinc-600">入力不備・得点基準に到達不可・条件未達成・条件未確認・残りの得点確保・基準達成の順に表示します。同じ区分内では必要得点率の高い順です。学習時間や単位取得確率の予測ではありません。</p>
          {storageError && <p role="alert" className="mt-3 text-red-700">{storageError}</p>}
          {!ready ? <p className="mt-4">読み込み中...</p> : courses.length === 0 ? (
            <p className="mt-4 text-zinc-500">まだ保存された科目がありません。下の入力欄から登録してください。</p>
          ) : (
            <div className="mt-4 space-y-3">
              {courseSummaries.map(({ course, score: summary, conditions, priority }) => {
                const invalid = isInvalid(summary) || conditions.invalid;
                return (
                  <div key={course.id} className={"rounded-xl border p-4 " + (activeId === course.id ? "border-zinc-900" : "border-zinc-200")}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button type="button" onClick={() => selectCourse(course)} className="min-w-0 break-all text-left font-bold underline underline-offset-4">{course.subject}{activeId === course.id ? "（編集中）" : ""}</button>
                      <button type="button" disabled={!!storageError} onClick={() => deleteCourse(course)} className="text-sm text-red-700 disabled:opacity-50">削除</button>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-zinc-700">{priority.label}</p>
                    <div className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                      <p>現在得点：<strong>{invalid ? "-" : round1(summary.currentScore) + "点"}</strong></p>
                      <p>得点基準まで：<strong>{invalid ? "要確認" : "あと" + round1(summary.needs.C) + "点"}</strong></p>
                      <p>単位の得点基準に必要な得点率：<strong>{invalid ? "要確認" : targetRateLabel(summary, "C")}</strong></p>
                      <p>得点のみの予想評定：<strong>{invalid ? "要確認" : summary.grade}</strong> {!invalid && <span>（残りの{course.predictedRate}%取得）</span>}</p>
                    </div>
                    <p className="mt-3 rounded-lg bg-zinc-100 p-3 text-sm font-medium">単位取得の見通し：{assessCredit(summary, course.requirements ?? [])}</p>
                    <p className="mt-2 text-sm text-zinc-600">必須条件：達成 {conditions.met}件 ／ 未確認・予定 {conditions.pending}件 ／ 未達成 {conditions.unmet}件{conditions.status === "unregistered" ? "（未登録）" : ""}</p>
                    {conditions.unmet > 0 && <p className="mt-2 text-sm text-red-700">未達成の必須条件があります。</p>}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">科目情報</h2>
          <p className="mt-1 text-sm text-zinc-500">{activeId ? "保存済み科目を編集中" : "新規登録"}{dirty ? "・未保存の変更があります" : ""}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="mb-1 block font-medium">科目名</span>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="例：オブジェクト指向プログラミング"
                className="w-full rounded-lg border border-zinc-300 p-3"
              />
            </label>

            <label className="block">
              <span className="mb-1 block font-medium">シラバスURL</span>
              <input
                type="url"
                value={syllabusUrl}
                onChange={(e) => setSyllabusUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-zinc-300 p-3"
              />
            </label>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">評価項目</h2>
              <p className="mt-1 text-sm text-zinc-500">
                獲得点は配点に換算した点数を入力してください。未採点は空欄、確定した0点は0を入力します。
              </p>
            </div>
            <button
              type="button"
              onClick={addItem}
              className="rounded-lg bg-zinc-900 px-4 py-2 font-semibold text-white"
            >
              評価項目を追加
            </button>
          </div>

          <div className="mt-5 space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="grid gap-3 rounded-xl border border-zinc-200 p-4 md:grid-cols-[2fr_1fr_1fr_auto]"
              >
                <label>
                  <span className="mb-1 block text-sm font-medium">項目名</span>
                  <input
                    value={item.name}
                    onChange={(e) =>
                      updateItem(item.id, "name", e.target.value)
                    }
                    placeholder="例：小テスト"
                    className="w-full rounded-lg border border-zinc-300 p-2.5"
                  />
                </label>

                <label>
                  <span className="mb-1 block text-sm font-medium">配点</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={item.weight}
                    onChange={(e) =>
                      updateItem(item.id, "weight", e.target.value)
                    }
                    className="w-full rounded-lg border border-zinc-300 p-2.5"
                  />
                </label>

                <label>
                  <span className="mb-1 block text-sm font-medium">
                    獲得点
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={item.earned}
                    onChange={(e) =>
                      updateItem(item.id, "earned", e.target.value)
                    }
                    placeholder="未採点は空欄"
                    className="w-full rounded-lg border border-zinc-300 p-2.5"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  className="self-end rounded-lg border border-zinc-300 px-3 py-2.5 text-sm"
                >
                  削除
                </button>
              </div>
            ))}
          </div>

          <p className="mt-4 text-sm text-zinc-600">
            登録済み配点合計：
            <strong>{round1(result.configuredWeight)}点</strong>
          </p>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold">評定基準</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {(["C", "B", "A", "S"] as const).map((grade) => (
              <label key={grade}>
                <span className="mb-1 block text-sm font-medium">
                  {grade}評価以上
                </span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={thresholds[grade]}
                  onChange={(e) =>
                    setThresholds((current) => ({
                      ...current,
                      [grade]: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-zinc-300 p-2.5"
                />
              </label>
            ))}
          </div>

          <label className="mt-5 block">
            <span className="mb-1 block font-medium">
              未採点部分で取れると予想する得点率
            </span>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={predictedRate}
                onChange={(e) => setPredictedRate(e.target.value)}
                className="w-full"
              />
              <strong className="w-16 text-right">{predictedRate}%</strong>
            </div>
          </label>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">単位取得の必須条件</h2>
              <p className="mt-1 text-sm text-zinc-500">シラバスを確認し、得点以外の条件を登録してください。達成状況は自分で更新します。</p>
            </div>
            <button type="button" onClick={addRequirement} className="rounded-lg bg-zinc-900 px-4 py-2 font-semibold text-white">条件を追加</button>
          </div>
          {requirements.length === 0 && <p className="mt-4 text-sm text-zinc-600">必須条件は未登録です。条件がない場合もシラバスを確認してください。</p>}
          <div className="mt-4 space-y-3">
            {requirements.map((item) => (
              <div key={item.id} className="grid gap-3 rounded-xl border border-zinc-200 p-4 md:grid-cols-[2fr_1fr_auto]">
                <label>
                  <span className="mb-1 block text-sm font-medium">必須条件</span>
                  <input value={item.name} onChange={(e) => updateRequirement(item.id, { name: e.target.value })} placeholder="例：出席10回以上、期末試験を受験" className="w-full rounded-lg border border-zinc-300 p-2.5" />
                </label>
                <label>
                  <span className="mb-1 block text-sm font-medium">達成状況</span>
                  <select value={item.status} onChange={(e) => updateRequirement(item.id, { status: e.target.value as RequirementStatus })} className="w-full rounded-lg border border-zinc-300 bg-white p-2.5">
                    <option value="pending">未確認・予定</option>
                    <option value="met">達成済み</option>
                    <option value="unmet">未達成</option>
                  </select>
                </label>
                <button type="button" onClick={() => removeRequirement(item.id)} className="self-end rounded-lg border border-zinc-300 px-3 py-2.5 text-sm">削除</button>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm">達成済み {conditionSummary.met}件 ／ 未確認・予定 {conditionSummary.pending}件 ／ 未達成 {conditionSummary.unmet}件</p>
        </section>

        {hasError && (
          <section className="rounded-2xl border border-red-300 bg-red-50 p-5 text-red-800">
            <h2 className="font-bold">入力内容を確認してください</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {conditionSummary.invalid && <li>必須条件の内容を入力してください。</li>}
              {result.invalidRate && <li>予想得点率は0〜100%で設定してください。</li>}
              {result.invalidWeight && (
                <li>配点を入力し、0以上かつ合計100点にしてください。</li>
              )}
              {result.invalidEarned && (
                <li>獲得点は0以上かつ、その評価項目の配点以下にしてください。</li>
              )}
              {result.invalidThresholds && (
                <li>評定基準は0〜100点で、C ≦ B ≦ A ≦ S の順にしてください。</li>
              )}
            </ul>
          </section>
        )}

        <section className="rounded-2xl bg-zinc-900 p-6 text-white shadow-sm">
          <p className="text-sm text-zinc-300">
            {subject || "科目"}の現在の見通し
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-white/10 p-4">
              <p className="text-sm text-zinc-300">現在の獲得点</p>
              <p className="mt-1 text-3xl font-bold">
                {isInvalid(result) ? "—" : round1(result.currentScore) + "点"}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-4">
              <p className="text-sm text-zinc-300">未採点の配点</p>
              <p className="mt-1 text-3xl font-bold">
                {isInvalid(result) ? "—" : round1(result.remainingWeight) + "点"}
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-4">
              <p className="text-sm text-zinc-300">予想最終得点</p>
              <p className="mt-1 text-3xl font-bold">
                {hasError ? "—" : round1(result.predictedFinal) + "点"}
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-xl bg-white p-5 text-zinc-900">
            <p className="text-sm text-zinc-500">得点のみの予想評定</p>
            <p className="mt-1 text-3xl font-bold">
              {hasError ? "入力エラー" : result.grade}
            </p>
          </div>

          <div className="mt-4 rounded-xl bg-white/10 p-4">
            <p className="text-sm text-zinc-300">必須条件を含む単位取得の見通し</p>
            <p className="mt-1 font-bold">{assessCredit(result, requirements)}</p>
            {conditionSummary.unmet > 0 && <p className="mt-2 text-sm text-red-200">未達成の必須条件があります。得点基準に達しても単位取得は保証されません。</p>}
            <p className="mt-2 text-sm text-zinc-300">登録した条件と得点に基づく参考情報です。実際の単位認定は大学の規定・シラバスに従います。</p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            {(["C", "B", "A", "S"] as const).map((grade) => (
              <div key={grade} className="rounded-xl bg-white/10 p-4">
                <p className="text-sm text-zinc-300">{grade}まで</p>
                <p className="mt-1 text-xl font-bold">
                  {hasError
                    ? "-"
                    : "あと" + round1(result.needs[grade]) + "点"}
                </p>
                <p className="mt-2 text-sm text-zinc-200">{hasError ? "入力を確認" : targetRateLabel(result, grade)}</p>
              </div>
            ))}
          </div>

          <p className="mt-4 text-sm text-zinc-300">
            必要得点率は「必要な残り点 ÷ 未採点の配点 × 100」で計算します（小数第1位に切り上げ）。単位取得確率ではありません。予想評定は利用者が設定した得点率に基づくシミュレーションです。
          </p>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <button
            type="button"
            onClick={saveData}
            disabled={!ready || !!storageError || hasError || !subject.trim()}
            className="w-full rounded-lg bg-black p-3 font-bold text-white disabled:opacity-50"
          >
            入力内容を保存
          </button>
          {savedMessage && (!dirty || savedMessage.startsWith("保存できません")) && (
            <p className={"mt-3 text-center text-sm font-medium " + (savedMessage.startsWith("保存できません") ? "text-red-700" : "text-green-700")} role="status">
              {savedMessage}
            </p>
          )}
          <p className="mt-2 text-center text-sm text-zinc-500">
            科目名と有効な評価配分を入力して保存してください。このブラウザのlocalStorageに保存します。
          </p>
        </section>
      </div>
    </main>
  );
}

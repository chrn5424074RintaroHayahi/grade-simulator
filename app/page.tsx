"use client";

import { useEffect, useMemo, useState } from "react";

type EvaluationItem = {
  id: string;
  name: string;
  weight: string;
  earned: string;
};

type GradeThresholds = {
  C: string;
  B: string;
  A: string;
  S: string;
};

type SavedData = {
  subject: string;
  syllabusUrl: string;
  items: EvaluationItem[];
  thresholds: GradeThresholds;
  predictedRate: string;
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

function toNumber(value: string) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

function calculate(items: EvaluationItem[], thresholds: GradeThresholds, predictedRate: string) {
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

    return {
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

function isInvalid(result: ReturnType<typeof calculate>) {
  return result.invalidEarned || result.invalidWeight || result.invalidThresholds;
}

function isSavedData(value: unknown): value is SavedData {
  if (typeof value !== "object" || value === null) return false;
  const data = value as Partial<SavedData>;
  return typeof data.subject === "string" && typeof data.syllabusUrl === "string" &&
    typeof data.predictedRate === "string" && data.predictedRate.trim() !== "" &&
    Number.isFinite(Number(data.predictedRate)) && Number(data.predictedRate) >= 0 && Number(data.predictedRate) <= 100 &&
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

  const [courses, setCourses] = useState<Course[]>([]);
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

  const draft: SavedData = { subject, syllabusUrl, items, thresholds, predictedRate };
  const hasError = isInvalid(result);
  const activeCourse = courses.find((course) => course.id === activeId);
  const dirty = activeCourse
    ? JSON.stringify(draft) !== JSON.stringify({
        subject: activeCourse.subject, syllabusUrl: activeCourse.syllabusUrl, items: activeCourse.items,
        thresholds: activeCourse.thresholds, predictedRate: activeCourse.predictedRate,
      })
    : subject !== "" || syllabusUrl !== "" || JSON.stringify(items) !== JSON.stringify(initialItems) ||
      JSON.stringify(thresholds) !== JSON.stringify(defaultThresholds) || predictedRate !== "70";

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
              <p className="mt-1 text-sm text-zinc-500">保存済みの科目を比較できます。未保存の変更は一覧に反映されません。</p>
            </div>
            <button type="button" disabled={!ready} onClick={() => selectCourse()} className="rounded-lg bg-zinc-900 px-4 py-2 font-semibold text-white disabled:opacity-50">新しい科目</button>
          </div>
          {storageError && <p role="alert" className="mt-3 text-red-700">{storageError}</p>}
          {!ready ? <p className="mt-4">読み込み中...</p> : courses.length === 0 ? (
            <p className="mt-4 text-zinc-500">まだ保存された科目がありません。下の入力欄から登録してください。</p>
          ) : (
            <div className="mt-4 space-y-3">
              {courses.map((course) => {
                const summary = calculate(course.items, course.thresholds, course.predictedRate);
                const invalid = isInvalid(summary);
                return (
                  <div key={course.id} className={"rounded-xl border p-4 " + (activeId === course.id ? "border-zinc-900" : "border-zinc-200")}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button type="button" onClick={() => selectCourse(course)} className="text-left font-bold underline underline-offset-4">{course.subject}{activeId === course.id ? "（編集中）" : ""}</button>
                      <button type="button" disabled={!!storageError} onClick={() => deleteCourse(course)} className="text-sm text-red-700 disabled:opacity-50">削除</button>
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
                      <p>現在得点：<strong>{invalid ? "-" : round1(summary.currentScore) + "点"}</strong></p>
                      <p>単位まで：<strong>{invalid ? "要確認" : "あと" + round1(summary.needs.C) + "点"}</strong></p>
                      <p>予想評定：<strong>{invalid ? "要確認" : summary.grade}</strong> {!invalid && <span>（残りの{course.predictedRate}%取得）</span>}</p>
                    </div>
                    {!invalid && summary.needs.C > summary.remainingWeight + 0.000001 && <p className="mt-2 text-sm text-red-700">残りの配点では単位取得基準に到達できません。</p>}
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
                未採点の項目は「獲得点」を空欄にしてください。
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

        {hasError && (
          <section className="rounded-2xl border border-red-300 bg-red-50 p-5 text-red-800">
            <h2 className="font-bold">入力内容を確認してください</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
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
                {round1(result.currentScore)}点
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-4">
              <p className="text-sm text-zinc-300">未採点の配点</p>
              <p className="mt-1 text-3xl font-bold">
                {round1(result.remainingWeight)}点
              </p>
            </div>
            <div className="rounded-xl bg-white/10 p-4">
              <p className="text-sm text-zinc-300">予想最終得点</p>
              <p className="mt-1 text-3xl font-bold">
                {hasError ? "-" : round1(result.predictedFinal)}点
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-xl bg-white p-5 text-zinc-900">
            <p className="text-sm text-zinc-500">予想評定</p>
            <p className="mt-1 text-3xl font-bold">
              {hasError ? "入力エラー" : result.grade}
            </p>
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
              </div>
            ))}
          </div>

          <p className="mt-4 text-sm text-zinc-300">
            予想評定は、現在の確定得点と「未採点部分で取れると予想する得点率」から計算したシミュレーションです。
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

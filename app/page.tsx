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

export default function Home() {
  const [subject, setSubject] = useState("");
  const [syllabusUrl, setSyllabusUrl] = useState("");
  const [items, setItems] = useState<EvaluationItem[]>(initialItems);
  const [thresholds, setThresholds] =
    useState<GradeThresholds>(defaultThresholds);
  const [predictedRate, setPredictedRate] = useState("70");
  const [savedMessage, setSavedMessage] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("gradeSimulatorV2");
    if (!saved) return;

    try {
      const data = JSON.parse(saved) as SavedData;
      setSubject(data.subject ?? "");
      setSyllabusUrl(data.syllabusUrl ?? "");
      setItems(data.items?.length ? data.items : initialItems);
      setThresholds(data.thresholds ?? defaultThresholds);
      setPredictedRate(data.predictedRate ?? "70");
    } catch {
      localStorage.removeItem("gradeSimulatorV2");
    }
  }, []);

  const result = useMemo(() => {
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
        toNumber(item.earned) < 0 ||
        toNumber(item.earned) > toNumber(item.weight)
      );
    });

    const invalidWeight =
      configuredWeight <= 0 ||
      configuredWeight > 100 ||
      items.some((item) => toNumber(item.weight) < 0);

    const invalidThresholds = !(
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
  }, [items, predictedRate, thresholds]);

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

  const saveData = () => {
    const data: SavedData = {
      subject,
      syllabusUrl,
      items,
      thresholds,
      predictedRate,
    };

    localStorage.setItem("gradeSimulatorV2", JSON.stringify(data));
    setSavedMessage("入力内容を保存しました。");
  };

  const hasError =
    result.invalidEarned || result.invalidWeight || result.invalidThresholds;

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
          <h2 className="text-xl font-bold">科目情報</h2>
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
                <li>配点は0以上で、登録済み配点合計は100点以下にしてください。</li>
              )}
              {result.invalidEarned && (
                <li>獲得点は0以上かつ、その評価項目の配点以下にしてください。</li>
              )}
              {result.invalidThresholds && (
                <li>評定基準は C ≦ B ≦ A ≦ S の順にしてください。</li>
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
            className="w-full rounded-lg bg-black p-3 font-bold text-white"
          >
            入力内容を保存
          </button>
          {savedMessage && (
            <p className="mt-3 text-center text-sm font-medium text-green-700">
              {savedMessage}
            </p>
          )}
          <p className="mt-2 text-center text-sm text-zinc-500">
            現在はこのブラウザのlocalStorageに保存します。
          </p>
        </section>
      </div>
    </main>
  );
}

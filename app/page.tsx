"use client";

import { useEffect, useState } from "react";

type GradeData = {
  subject: string;
  currentScore: number;
  passingScore: number;
  remainingScore: number;
};

export default function Home() {
  const [subject, setSubject] = useState("");
  const [currentScore, setCurrentScore] = useState("");
  const [passingScore, setPassingScore] = useState("60");
  const [remainingScore, setRemainingScore] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("gradeData");

    if (saved) {
      const data: GradeData = JSON.parse(saved);
      setSubject(data.subject);
      setCurrentScore(String(data.currentScore));
      setPassingScore(String(data.passingScore));
      setRemainingScore(String(data.remainingScore));
    }
  }, []);

  const current = Number(currentScore) || 0;
  const passing = Number(passingScore) || 0;
  const remaining = Number(remainingScore) || 0;

  const neededScore = Math.max(passing - current, 0);
  const neededRate =
    remaining > 0 ? Math.ceil((neededScore / remaining) * 1000) / 10 : 0;
  const canPass = neededScore <= remaining;

  const saveData = () => {
    const data: GradeData = {
      subject,
      currentScore: current,
      passingScore: passing,
      remainingScore: remaining,
    };

    localStorage.setItem("gradeData", JSON.stringify(data));
    alert("保存しました");
  };

  return (
    <main className="min-h-screen bg-zinc-100 px-4 py-10 text-zinc-900">
      <div className="mx-auto max-w-xl rounded-2xl bg-white p-6 shadow">
        <h1 className="mb-2 text-3xl font-bold">あと何点？</h1>
        <p className="mb-8 text-zinc-600">
          単位取得までに必要な点数を計算します。
        </p>

        <div className="space-y-5">
          <div>
            <label className="mb-1 block font-medium">科目名</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="例：オブジェクト指向プログラミング"
              className="w-full rounded-lg border border-zinc-300 p-3"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium">現在の獲得点</label>
            <input
              type="number"
              min="0"
              value={currentScore}
              onChange={(e) => setCurrentScore(e.target.value)}
              placeholder="例：42"
              className="w-full rounded-lg border border-zinc-300 p-3"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium">単位取得基準</label>
            <input
              type="number"
              min="0"
              value={passingScore}
              onChange={(e) => setPassingScore(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 p-3"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium">残りの配点</label>
            <input
              type="number"
              min="0"
              value={remainingScore}
              onChange={(e) => setRemainingScore(e.target.value)}
              placeholder="例：40"
              className="w-full rounded-lg border border-zinc-300 p-3"
            />
          </div>
        </div>

        <section className="mt-8 rounded-xl bg-zinc-100 p-5">
          <h2 className="mb-4 text-xl font-bold">
            {subject || "科目"}の計算結果
          </h2>

          {neededScore === 0 ? (
            <p className="text-lg font-bold">
              現在の得点で単位取得基準に到達しています。
            </p>
          ) : canPass ? (
            <>
              <p className="text-lg">
                単位取得まであと
                <span className="mx-1 text-3xl font-bold">{neededScore}</span>
                点
              </p>
              <p className="mt-3">
                残り{remaining}点中、<strong>{neededRate}%</strong>
                以上の得点が必要です。
              </p>
            </>
          ) : (
            <p className="font-bold">
              現在の入力条件では、残りの評価だけでは単位取得基準に到達できません。
            </p>
          )}
        </section>

        <button
          type="button"
          onClick={saveData}
          className="mt-6 w-full rounded-lg bg-black p-3 font-bold text-white"
        >
          入力内容を保存
        </button>

        <p className="mt-3 text-center text-sm text-zinc-500">
          保存した内容はこのブラウザに保持されます。
        </p>
      </div>
    </main>
  );
}

"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  Sex,
  UserInput,
  diffHistory,
  matchRecords,
  meta,
  municipalities,
} from "../lib/tokyo-data";
import { VaccineCard } from "./components/VaccineCard";

const DEFAULT_INPUT: UserInput = {
  municipality: "千代田区",
  age: 40,
  sex: "unspecified",
  pregnant: false,
  bmtRevaccination: false,
  longTermCare: false,
  outsideWard: false,
  travel: false,
};

export default function HomePage() {
  const [input, setInput] = useState<UserInput>(DEFAULT_INPUT);
  const [submitted, setSubmitted] = useState(false);

  const results = useMemo(() => (submitted ? matchRecords(input) : []), [submitted, input]);

  const visibleResults = results.filter((r) => r.displayStatus !== "unavailable");
  const unavailableResults = results.filter((r) => r.displayStatus === "unavailable");

  function update<K extends keyof UserInput>(key: K, value: UserInput[K]) {
    setInput((prev) => ({ ...prev, [key]: value }));
    setSubmitted(false);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <main className="container">
      <section className="hero">
        <h1>東京23区ワクチンナビ</h1>
        <p>
          居住区と状況を入力すると、対象になりうるワクチン助成と公式情報をまとめて表示します。
          助成内容は年度や個別条件で変わるため、最終確認は各区公式情報で行ってください。
        </p>
      </section>

      <section className="card">
        <h2>1. あなたの状況を入力</h2>
        <form className="form form-grid" onSubmit={onSubmit}>
          <label>
            居住区
            <select
              value={input.municipality}
              onChange={(e) => update("municipality", e.target.value)}
            >
              {municipalities.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>

          <label>
            年齢
            <input
              type="number"
              min={0}
              max={120}
              value={input.age}
              onChange={(e) => update("age", Number(e.target.value))}
            />
          </label>

          <label>
            性別（HPV助成の判定に使用）
            <select value={input.sex} onChange={(e) => update("sex", e.target.value as Sex)}>
              <option value="unspecified">回答しない</option>
              <option value="female">女性</option>
              <option value="male">男性</option>
            </select>
          </label>

          <fieldset className="fieldset full">
            <legend>該当する状況（複数選択可）</legend>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={input.pregnant}
                onChange={(e) => update("pregnant", e.target.checked)}
              />
              妊娠中（RSウイルス母子免疫の対象判定）
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={input.bmtRevaccination}
                onChange={(e) => update("bmtRevaccination", e.target.checked)}
              />
              骨髄移植・造血幹細胞移植後で再接種が必要
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={input.longTermCare}
                onChange={(e) => update("longTermCare", e.target.checked)}
              />
              長期療養により定期接種の機会を逸失した
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={input.outsideWard}
                onChange={(e) => update("outsideWard", e.target.checked)}
              />
              23区外で接種予定（里帰り・他区での接種等）
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={input.travel}
                onChange={(e) => update("travel", e.target.checked)}
              />
              海外渡航予定がある
            </label>
          </fieldset>

          <button type="submit" className="full">
            候補を表示
          </button>
        </form>
      </section>

      {submitted && (
        <section className="card">
          <h2>
            2. {input.municipality} の助成候補（{visibleResults.length} 件）
          </h2>

          {visibleResults.length === 0 ? (
            <p className="muted">
              入力された条件で対象となるワクチン助成候補が見つかりませんでした。年齢・性別・状況の条件を見直すか、自治体公式情報をご確認ください。
            </p>
          ) : (
            <ul className="vaccine-list">
              {visibleResults.map((r) => (
                <VaccineCard key={`${r.municipality}-${r.vaccine}`} record={r} />
              ))}
            </ul>
          )}

          {unavailableResults.length > 0 && (
            <details className="unavailable-section">
              <summary>
                {input.municipality} で原則助成なしと案内されている項目（{unavailableResults.length} 件）
              </summary>
              <ul className="vaccine-list">
                {unavailableResults.map((r) => (
                  <VaccineCard key={`u-${r.municipality}-${r.vaccine}`} record={r} />
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      <section className="card meta-card">
        <h2>データについて</h2>
        <ul className="data-meta">
          <li>
            データソース: <code>{meta.sourceFile}</code>
          </li>
          <li>収載: 23区 × 16ワクチンカテゴリ（{meta.totalRows} 行）</li>
          <li>生成: {meta.generatedAt}</li>
        </ul>
        {diffHistory.length > 0 && (
          <details className="diff-history">
            <summary>最新の更新履歴（区別差分の反映）</summary>
            <ul>
              {diffHistory.map((d, i) => (
                <li key={i}>
                  <strong>{d.updatedOn}</strong> — {d.subject}: {d.change}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="notice">
        <p>
          ⚠️ 本サイトは公開情報をもとに作成した参考情報です。年度途中の制度変更・個別条件・最新の助成額は必ず各区の公式情報および医療機関で確認してください。データ品質バッジが「年度更新待ち」「要精査」のものは特に最新情報の確認をおすすめします。
        </p>
      </section>
    </main>
  );
}

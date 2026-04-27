"use client";

import { useMemo, useState } from "react";
import {
  STATUS_ORDER,
  VaccineRecord,
  qualityLabel,
  recordsByVaccine,
  recommendationBody,
  statusLabel,
} from "../../lib/tokyo-data";

type SortKey = "code" | "status" | "name";

const SORT_LABEL: Record<SortKey, string> = {
  code: "区コード順",
  status: "推奨ステータス順",
  name: "区名順",
};

export function WardComparisonTable({ vaccine }: { vaccine: string }) {
  const [sortKey, setSortKey] = useState<SortKey>("code");

  const rows = useMemo(() => {
    const data = recordsByVaccine(vaccine);
    const sorted = [...data].sort((a, b) => {
      switch (sortKey) {
        case "status": {
          const s = STATUS_ORDER[a.displayStatus] - STATUS_ORDER[b.displayStatus];
          if (s !== 0) return s;
          return a.municipalityCode.localeCompare(b.municipalityCode);
        }
        case "name":
          return a.municipality.localeCompare(b.municipality, "ja");
        default:
          return a.municipalityCode.localeCompare(b.municipalityCode);
      }
    });
    return sorted;
  }, [vaccine, sortKey]);

  if (rows.length === 0) {
    return <p className="muted">該当データがありません。</p>;
  }

  return (
    <>
      <div className="table-toolbar">
        <span className="muted">{rows.length} 区を比較中</span>
        <label className="sort-control">
          並び替え
          <select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)}>
            {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORT_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* デスクトップ: テーブル */}
      <div className="compare-table-wrap">
        <table className="compare-table">
          <thead>
            <tr>
              <th scope="col" className="col-ward">区</th>
              <th scope="col">推奨</th>
              <th scope="col">品質</th>
              <th scope="col">対象 / 概要</th>
              <th scope="col">費用 / 助成額</th>
              <th scope="col">接種期間</th>
              <th scope="col">接種可能施設</th>
              <th scope="col">利用方法</th>
              <th scope="col">公式</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <CompareRow key={r.municipalityCode} record={r} />
            ))}
          </tbody>
        </table>
      </div>

      {/* モバイル: 縦スタック */}
      <ul className="compare-stack">
        {rows.map((r) => (
          <CompareStackItem key={`s-${r.municipalityCode}`} record={r} />
        ))}
      </ul>
    </>
  );
}

function CompareRow({ record }: { record: VaccineRecord }) {
  return (
    <tr>
      <th scope="row" className="col-ward">{record.municipality}</th>
      <td>
        <span className={`badge badge-status badge-${record.displayStatus}`}>
          {statusLabel(record.displayStatus)}
        </span>
      </td>
      <td>
        <span className={`badge badge-quality badge-q-${record.qualityTier}`}>
          {qualityLabel(record.qualityTier)}
        </span>
      </td>
      <td className="cell-narrow">{recommendationBody(record.recommendation) || record.eligibility || "—"}</td>
      <td className="cell-narrow">{record.cost || "—"}</td>
      <td className="cell-narrow">{record.period || "—"}</td>
      <td className="cell-narrow">{record.facilities || "—"}</td>
      <td className="cell-narrow">{record.howTo || "—"}</td>
      <td>
        {record.officialUrl ? (
          <a href={record.officialUrl} target="_blank" rel="noreferrer">
            公式
          </a>
        ) : (
          "—"
        )}
      </td>
    </tr>
  );
}

function CompareStackItem({ record }: { record: VaccineRecord }) {
  return (
    <li className="compare-stack-item">
      <details>
        <summary>
          <span className="stack-summary-name">{record.municipality}</span>
          <span className="stack-summary-badges">
            <span className={`badge badge-status badge-${record.displayStatus}`}>
              {statusLabel(record.displayStatus)}
            </span>
            <span className={`badge badge-quality badge-q-${record.qualityTier}`}>
              {qualityLabel(record.qualityTier)}
            </span>
          </span>
        </summary>
        <div className="stack-body">
          <Row label="概要" value={recommendationBody(record.recommendation)} />
          <Row label="対象" value={record.eligibility} />
          <Row label="費用 / 助成額" value={record.cost} />
          <Row label="接種期間" value={record.period} />
          <Row label="接種可能施設" value={record.facilities} />
          <Row label="利用方法" value={record.howTo} />
          <Row label="事前申請 / 予診票" value={record.preApplication} />
          <Row label="償還払い / 区外接種" value={record.outsideWard} />
          {record.officialUrl && (
            <div className="stack-link">
              <a href={record.officialUrl} target="_blank" rel="noreferrer">
                公式ページ
              </a>
              {record.lastChecked && (
                <small className="last-checked">最終確認: {record.lastChecked}</small>
              )}
            </div>
          )}
        </div>
      </details>
    </li>
  );
}

function Row({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div className="meta-row">
      <span className="meta-label">{label}</span>
      <span className="meta-value">{value}</span>
    </div>
  );
}

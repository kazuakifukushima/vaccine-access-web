import {
  STATUS_ORDER,
  municipalities,
  recordsByMunicipality,
} from "../../lib/tokyo-data";
import { VaccineCard } from "../components/VaccineCard";
import { TokyoMap } from "./TokyoMap";

export const metadata = {
  title: "区から探す | 東京23区ワクチンナビ",
  description: "東京23区のマップから区を選び、その区の助成情報を一覧で確認できます",
};

type SearchParams = Promise<{ ward?: string }>;

export default async function ByWardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const raw = params.ward ?? null;
  const selected = raw && municipalities.includes(raw) ? raw : null;

  const records = selected
    ? [...recordsByMunicipality(selected)].sort(
        (a, b) =>
          STATUS_ORDER[a.displayStatus] - STATUS_ORDER[b.displayStatus],
      )
    : [];

  return (
    <main className="container">
      <section className="hero">
        <h1>区から探す</h1>
        <p>
          マップから区を選ぶと、その区のワクチン助成情報を全カテゴリ一覧で表示します。
          細い区はキーボード Tab で移動・Enter で選択するか、下の一覧から選んでください。
        </p>
      </section>

      <section className="card map-card">
        <h2>1. 区をクリック</h2>
        <TokyoMap selected={selected} />
      </section>

      {selected && (
        <section className="card">
          <h2>
            2. {selected} のワクチン助成（{records.length} カテゴリ）
          </h2>
          {records.length === 0 ? (
            <p className="muted">該当する助成データが見つかりません。</p>
          ) : (
            <ul className="vaccine-list">
              {records.map((r) => (
                <VaccineCard key={`${r.municipalityCode}-${r.vaccine}`} record={r} />
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="notice">
        <p>
          ⚠️ 表示内容は公開情報をもとにした参考情報です。年度途中の変更・個別条件は必ず各区公式情報で確認してください。
        </p>
      </section>
    </main>
  );
}

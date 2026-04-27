import { vaccineCategories } from "../../lib/tokyo-data";
import { VaccineSelect } from "./VaccineSelect";
import { WardComparisonTable } from "./WardComparisonTable";

export const metadata = {
  title: "ワクチンから探す | 東京23区ワクチンナビ",
  description: "ワクチンを選択して23区を比較表で確認できます",
};

type SearchParams = Promise<{ v?: string }>;

export default async function ByVaccinePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const raw = params.v ?? null;
  const selected = raw && vaccineCategories.includes(raw) ? raw : null;

  return (
    <main className="container">
      <section className="hero">
        <h1>ワクチンから探す</h1>
        <p>
          ワクチンカテゴリを選ぶと、東京23区の助成内容を一覧で比較できます。
          臨床現場で「この区はどう？」を素早く確認するためのモードです。
        </p>
      </section>

      <section className="card">
        <h2>1. ワクチンを選択</h2>
        <VaccineSelect selected={selected} />
      </section>

      {selected && (
        <section className="card">
          <h2>2. {selected} の23区比較</h2>
          <WardComparisonTable vaccine={selected} />
        </section>
      )}

      <section className="notice">
        <p>
          ⚠️ 表中の「公式」リンクから各区の最新情報を必ず確認してください。年度切替時や個別条件で内容が変わります。
        </p>
      </section>
    </main>
  );
}

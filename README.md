# vaccine-access-web

東京23区のワクチン助成情報を、3つのモードでまとめて確認できるサイトです。

| ルート | モード | 用途 |
|---|---|---|
| `/` | 条件で探す | 居住区・年齢・性別・状況からあなた向けの助成候補を表示 |
| `/by-ward` | 区から探す | 23区マップから区をクリック → その区の全16カテゴリを一覧 |
| `/by-vaccine` | ワクチンから探す | ワクチンを選択 → 23区を比較表で確認 |

## 特徴

- 23区 × 16ワクチンカテゴリ（小児定期、HPV女性定期、男性HPV、おたふく、小児インフル、帯状疱疹、骨髄移植後再接種、長期療養特例 など）を網羅
- 推奨ステータスバッジ（全額助成 / 助成あり / 一部助成 / 限定的 / 原則助成なし）と、データ品質バッジ（一次確認済 / 年度更新待ち / 部分確認 / 要精査）を全モードで表示
- マップは GeoJSON をビルド時にSVGパスへ変換するため、ランタイム地図ライブラリ不要・SSR対応・タイル外部通信なし
- 比較表はデスクトップではsticky固定列、モバイルでは縦スタック展開（`<details>`カード）に自動切替

## 起動

```bash
npm install
npm run dev
```

`http://localhost:3010` でアクセス。

## データ更新フロー

### ワクチン助成データ（Excel → JSON）

```bash
# 1. 新しいxlsxを data/source/ に置く（命名: tokyo_vaccine_recommendation_site_data_23ku_complete_*.xlsx）
# 2. JSON再生成
python3 scripts/build-tokyo-data.py
# → lib/data/tokyo-vaccine-data.json が更新される
```

### 23区マップ（GeoJSON → SVGパス）

通常は再実行不要。区境界が更新された場合のみ:

```bash
# 1. 最新GeoJSONを取得（dataofjapan/land, CC0）
curl -sL -o data/source/tokyo.geojson \
  https://raw.githubusercontent.com/dataofjapan/land/master/tokyo.geojson
# 2. SVGパスJSONを再生成
python3 scripts/build-tokyo-map.py
# → lib/data/tokyo-23ku-paths.json が更新される
```

簡略化レベルは `scripts/build-tokyo-map.py` の `SIMPLIFY_EPSILON_PX` で調整可能（デフォルト 0.6、ファイルサイズ約40KB）。

## ファイル構成

```
app/
  layout.tsx                    サイトメタ + Nav 配置
  page.tsx                      / 条件検索モード
  globals.css                   全モード共通スタイル
  components/
    Nav.tsx                     共通ナビゲーション
    VaccineCard.tsx             助成カード（/ と /by-ward で共用）
  by-ward/
    page.tsx                    区マップ＋区別カード一覧
    TokyoMap.tsx                Inline SVG マップ（クリック・キーボード対応）
  by-vaccine/
    page.tsx                    ワクチン選択＋23区比較表
    VaccineSelect.tsx           ?v= URLパラメータ更新
    WardComparisonTable.tsx     テーブル＋モバイル縦スタック
lib/
  tokyo-data.ts                 型・データアクセス・マッチャー
  data/
    tokyo-vaccine-data.json     生成済み助成データ（コミット）
    tokyo-23ku-paths.json       生成済み23区SVGパス（コミット, ~40KB）
data/
  source/
    tokyo_vaccine_recommendation_site_data_23ku_complete_*.xlsx
    tokyo.geojson               GeoJSON（更新時のみ差し替え）
scripts/
  build-tokyo-data.py           xlsx → 助成JSON
  build-tokyo-map.py            GeoJSON → SVGパスJSON（純Python実装、外部依存はopenpyxlのみ）
```

## マッチングロジック

`lib/tokyo-data.ts` の `matchers` で各ワクチンの想定対象を保守的に判定。
区固有の細かい年齢上限・条件は判定しきれないため、結果カードでは公式URLへの誘導を必ず表示します。

カスタム条件を追加したい場合は `matchers` を編集してください。

## 既知の制約

| バッジ | 意味 | UI色 |
|---|---|---|
| 一次確認済 | 公式情報で確認 | 緑 |
| 部分確認 | 制度確認済・詳細要照会 | 青グレー |
| 年度更新待ち | 年度切替後の公式公表待ち | 黄 |
| 要精査 | 公式ページで助成確認できず・要追加調査 | 赤 |

「年度更新待ち」「要精査」のカードは公開前に元Excel `更新確認リスト` シートと区公式ページで再確認推奨。

## データ出典

- ワクチン助成データ: 各区公式ページ・公式PDFを集約（最終確認日は各カードに記載）
- 23区マップ境界: [dataofjapan/land](https://github.com/dataofjapan/land) tokyo.geojson (Public Domain / CC0)

## 注意

- 接種可能な医療機関の個別リストは元データに含まれないため、各カードの「公式」「施設一覧」リンクから区公式ページへ遷移します
- 助成額・接種期間は年度途中で変わることがあります。最終確認は必ず各区公式情報・医療機関で行ってください

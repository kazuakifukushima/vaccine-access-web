/**
 * 東京23区ワクチン助成データのアクセス層。
 *
 * - データソース: data/source/tokyo_vaccine_recommendation_site_data_23ku_complete_*.xlsx
 * - 生成済みJSON: lib/data/tokyo-vaccine-data.json (scripts/build-tokyo-data.py で再生成)
 */

import rawData from "./data/tokyo-vaccine-data.json";

// -----------------------------------------------------------------------------
// 型定義
// -----------------------------------------------------------------------------

export type DisplayStatus = "free" | "available" | "partial" | "limited" | "unavailable" | "unknown";
export type QualityTier = "verified" | "pending" | "partial" | "review" | "unknown";

export interface VaccineRecord {
  municipality: string;
  municipalityCode: string;
  targetGroup: string;
  vaccine: string;
  regime: string;
  recommendation: string | null;
  subsidyStatus: string | null;
  eligibility: string | null;
  cost: string | null;
  period: string | null;
  facilities: string | null;
  howTo: string | null;
  preApplication: string | null;
  outsideWard: string | null;
  officialUrl: string | null;
  facilityUrl: string | null;
  lastChecked: string | null;
  dataQuality: string | null;
  siteMemo: string | null;
  searchKeywords: string | null;
  displayStatus: DisplayStatus;
  qualityTier: QualityTier;
}

export interface DiffHistoryEntry {
  updatedOn: string | null;
  subject: string | null;
  change: string | null;
  evidence: string | null;
  appliedTo: string | null;
  note: string | null;
}

interface SourceData {
  meta: {
    sourceFile: string;
    generatedAt: string;
    totalRows: number;
  };
  rows: VaccineRecord[];
  diffHistory: DiffHistoryEntry[];
  summaries: Record<string, Record<string, unknown>[]>;
}

const data = rawData as SourceData;

// -----------------------------------------------------------------------------
// 公開データ
// -----------------------------------------------------------------------------

export const meta = data.meta;
export const allRecords: VaccineRecord[] = data.rows;
export const diffHistory: DiffHistoryEntry[] = data.diffHistory;
export const summaries = data.summaries;

export const municipalities: string[] = Array.from(
  new Set(allRecords.map((r) => r.municipality)),
).sort((a, b) => a.localeCompare(b, "ja"));

export const vaccineCategories: string[] = Array.from(
  new Set(allRecords.map((r) => r.vaccine)),
);

// -----------------------------------------------------------------------------
// ユーザー入力モデル
// -----------------------------------------------------------------------------

export type Sex = "female" | "male" | "unspecified";

export interface UserInput {
  municipality: string;
  age: number;
  sex: Sex;
  pregnant: boolean;
  bmtRevaccination: boolean;   // 骨髄移植・造血幹細胞移植後の再接種
  longTermCare: boolean;       // 長期療養特例（定期接種の機会逸失）
  outsideWard: boolean;        // 23区外接種・里帰り接種
  travel: boolean;             // 渡航予定
}

// -----------------------------------------------------------------------------
// 表示順 (displayStatus → ソートキー)
// -----------------------------------------------------------------------------

export const STATUS_ORDER: Record<DisplayStatus, number> = {
  free: 0,
  available: 1,
  partial: 2,
  limited: 3,
  unknown: 4,
  unavailable: 5,
};

// -----------------------------------------------------------------------------
// データアクセスヘルパ
// -----------------------------------------------------------------------------

export function recordsByMunicipality(name: string): VaccineRecord[] {
  return allRecords.filter((r) => r.municipality === name);
}

export function recordsByVaccine(vaccine: string): VaccineRecord[] {
  return allRecords.filter((r) => r.vaccine === vaccine);
}

// -----------------------------------------------------------------------------
// マッチング: ワクチンカテゴリ → ユーザー条件評価
// -----------------------------------------------------------------------------

type Matcher = (input: UserInput) => boolean;

const ALWAYS = () => true;

/**
 * 各ワクチンの想定対象を保守的に定義。年齢上限はガイドライン/区案内の
 * 概ねの上限。詳細は区によって異なるためカード上で公式URLへ誘導する。
 */
const matchers: Record<string, Matcher> = {
  "小児定期接種": (i) => i.age <= 18,
  "小児インフルエンザ": (i) => i.age >= 0 && i.age <= 18,
  "おたふくかぜ": (i) => i.age >= 1 && i.age <= 12,
  "HPV（女性定期）": (i) => (i.sex === "female" || i.sex === "unspecified") && i.age >= 9 && i.age <= 26,
  "男性HPV": (i) => (i.sex === "male" || i.sex === "unspecified") && i.age >= 9 && i.age <= 26,
  "RSウイルス（母子免疫）": (i) => i.pregnant,
  "骨髄移植等後の再接種": (i) => i.bmtRevaccination,
  "長期療養特例（定期接種の機会逸失）": (i) => i.longTermCare,
  "23区外接種・里帰り接種（定期接種）": (i) => i.outsideWard || i.age <= 18,
  "小児新型コロナワクチン": (i) => i.age >= 0 && i.age <= 17,
  "小児任意追加接種（DPT/IPV/A型肝炎/髄膜炎菌等）": (i) => i.age <= 18 || i.travel,
  "高齢者インフルエンザ": (i) => i.age >= 60,
  "新型コロナワクチン": (i) => i.age >= 60,
  "高齢者肺炎球菌": (i) => i.age >= 60,
  "帯状疱疹": (i) => i.age >= 50,
  "風しん/MR": ALWAYS,
};

/**
 * ユーザー入力に対して該当する助成レコードを返す。
 */
export function matchRecords(input: UserInput): VaccineRecord[] {
  return allRecords
    .filter((r) => r.municipality === input.municipality)
    .filter((r) => {
      const m = matchers[r.vaccine];
      // 既知のマッチャーがなければ無条件で通す（保守的）
      return m ? m(input) : true;
    })
    .sort((a, b) => STATUS_ORDER[a.displayStatus] - STATUS_ORDER[b.displayStatus]);
}

// -----------------------------------------------------------------------------
// ステータスのUI表現
// -----------------------------------------------------------------------------

export function statusLabel(s: DisplayStatus): string {
  switch (s) {
    case "free":
      return "全額助成";
    case "available":
      return "助成あり";
    case "partial":
      return "一部助成";
    case "limited":
      return "限定的";
    case "unavailable":
      return "原則助成なし";
    default:
      return "要確認";
  }
}

export function qualityLabel(t: QualityTier): string {
  switch (t) {
    case "verified":
      return "一次確認済";
    case "pending":
      return "年度更新待ち";
    case "review":
      return "要精査";
    case "partial":
      return "部分確認";
    default:
      return "未確認";
  }
}

/**
 * 推奨表示（"○｜あり（…）" 形式）の本文部分だけ取り出す。
 */
export function recommendationBody(rec: string | null | undefined): string {
  if (!rec) return "";
  const idx = rec.indexOf("｜");
  return idx === -1 ? rec : rec.slice(idx + 1).trim();
}

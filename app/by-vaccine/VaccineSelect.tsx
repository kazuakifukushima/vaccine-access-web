"use client";

import { useRouter } from "next/navigation";
import { vaccineCategories } from "../../lib/tokyo-data";

export function VaccineSelect({ selected }: { selected: string | null }) {
  const router = useRouter();

  function onChange(v: string) {
    if (v) {
      router.replace(`/by-vaccine?v=${encodeURIComponent(v)}`, { scroll: false });
    } else {
      router.replace("/by-vaccine", { scroll: false });
    }
  }

  return (
    <label className="vaccine-select-label">
      ワクチンカテゴリ
      <select
        value={selected ?? ""}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">— 選択してください —</option>
        {vaccineCategories.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}

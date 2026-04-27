"use client";

import { useRouter } from "next/navigation";
import { KeyboardEvent } from "react";
import mapData from "../../lib/data/tokyo-23ku-paths.json";

type WardPath = {
  name: string;
  code: string;
  d: string;
  centroid: number[];
};

type MapData = {
  viewBox: string;
  width: number;
  height: number;
  wards: WardPath[];
};

const data = mapData as unknown as MapData;

// 細い区のラベルは centroid をオフセットして可読性を上げる
const LABEL_OFFSET: Record<string, [number, number]> = {
  千代田区: [0, -8],
  中央区: [0, 0],
  港区: [0, 4],
};

export function TokyoMap({ selected }: { selected: string | null }) {
  const router = useRouter();

  function navigate(name: string) {
    router.replace(`/by-ward?ward=${encodeURIComponent(name)}`, { scroll: false });
  }

  function onKeyDown(e: KeyboardEvent<SVGPathElement>, name: string) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      navigate(name);
    }
  }

  return (
    <div className="tokyo-map-wrap">
      <svg
        className="tokyo-map"
        viewBox={data.viewBox}
        role="img"
        aria-label="東京23区マップ。各区をクリックまたは Tab/Enter で選択できます。"
      >
        <g className="tokyo-map-paths">
          {data.wards.map((w) => {
            const isSelected = selected === w.name;
            return (
              <path
                key={w.code}
                d={w.d}
                className={isSelected ? "ward-path ward-selected" : "ward-path"}
                tabIndex={0}
                role="button"
                aria-label={w.name}
                aria-current={isSelected ? "true" : undefined}
                onClick={() => navigate(w.name)}
                onKeyDown={(e) => onKeyDown(e, w.name)}
              >
                <title>{w.name}</title>
              </path>
            );
          })}
        </g>
        <g className="tokyo-map-labels" aria-hidden="true">
          {data.wards.map((w) => {
            const [ox, oy] = LABEL_OFFSET[w.name] ?? [0, 0];
            return (
              <text
                key={`l-${w.code}`}
                x={w.centroid[0] + ox}
                y={w.centroid[1] + oy}
                className={selected === w.name ? "ward-label ward-label-selected" : "ward-label"}
              >
                {w.name.replace(/区$/, "")}
              </text>
            );
          })}
        </g>
      </svg>

      {/* タップ困難な小さい区へのフォールバック */}
      <div className="map-fallback">
        <label>
          一覧から選択
          <select
            value={selected ?? ""}
            onChange={(e) => {
              if (e.target.value) navigate(e.target.value);
            }}
          >
            <option value="">— 区を選択 —</option>
            {data.wards.map((w) => (
              <option key={w.code} value={w.name}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="map-attribution">
        Map data © <a href="https://github.com/dataofjapan/land" target="_blank" rel="noreferrer">dataofjapan/land</a> (CC0)
      </p>
    </div>
  );
}

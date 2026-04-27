#!/usr/bin/env python3
"""
GeoJSON(東京23区) → SVGパス JSON 変換スクリプト

入力: data/source/tokyo.geojson  (dataofjapan/land 由来, CC0)
出力: lib/data/tokyo-23ku-paths.json  ({ viewBox, wards: [{ name, code, d, centroid }] })

23区(都区部)のみを抽出、Douglas–Peucker で簡略化、SVG viewBox 0-1000 にスケーリングする。
ランタイムでマップライブラリを使わずに済むため、Inline SVG として直接レンダ可能。
"""

from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
SRC = REPO_ROOT / "data" / "source" / "tokyo.geojson"
OUT = REPO_ROOT / "lib" / "data" / "tokyo-23ku-paths.json"

VIEWBOX_SIZE = 1000.0  # SVG viewBox の長辺 (px)
SIMPLIFY_EPSILON_PX = 0.6  # SVG 座標系での簡略化閾値 (px)
COORD_PRECISION = 1  # SVG 出力の小数点以下桁数


def perpendicular_distance(p, a, b) -> float:
    """点 p から線分 a-b への垂線距離"""
    ax, ay = a
    bx, by = b
    px, py = p
    if ax == bx and ay == by:
        return ((px - ax) ** 2 + (py - ay) ** 2) ** 0.5
    num = abs((bx - ax) * (ay - py) - (ax - px) * (by - ay))
    den = ((bx - ax) ** 2 + (by - ay) ** 2) ** 0.5
    return num / den


def rdp(points: list[tuple[float, float]], epsilon: float) -> list[tuple[float, float]]:
    """Ramer-Douglas-Peucker 簡略化"""
    if len(points) < 3:
        return list(points)
    dmax = 0.0
    index = 0
    end = len(points) - 1
    for i in range(1, end):
        d = perpendicular_distance(points[i], points[0], points[end])
        if d > dmax:
            index = i
            dmax = d
    if dmax > epsilon:
        left = rdp(points[: index + 1], epsilon)
        right = rdp(points[index:], epsilon)
        return left[:-1] + right
    return [points[0], points[end]]


def iter_polygons(geometry):
    """Polygon / MultiPolygon を [(rings)] のフラットリストに展開"""
    t = geometry["type"]
    if t == "Polygon":
        yield geometry["coordinates"]
    elif t == "MultiPolygon":
        for poly in geometry["coordinates"]:
            yield poly
    else:
        raise ValueError(f"unsupported geometry: {t}")


def compute_bbox(features) -> tuple[float, float, float, float]:
    """全フィーチャの (minLng, minLat, maxLng, maxLat) を返す"""
    min_lng = min_lat = float("inf")
    max_lng = max_lat = float("-inf")
    for f in features:
        for poly in iter_polygons(f["geometry"]):
            for ring in poly:
                for lng, lat in ring:
                    if lng < min_lng: min_lng = lng
                    if lat < min_lat: min_lat = lat
                    if lng > max_lng: max_lng = lng
                    if lat > max_lat: max_lat = lat
    return min_lng, min_lat, max_lng, max_lat


def make_projector(bbox, viewbox_size: float):
    """lng/lat → SVG xy への線形射影。長辺を viewbox_size に揃え、短辺は実比率を維持。"""
    min_lng, min_lat, max_lng, max_lat = bbox
    lng_span = max_lng - min_lng
    # 経度補正: 中央緯度の cos を掛けて (Web Mercator の簡略版)
    import math
    mid_lat_rad = math.radians((min_lat + max_lat) / 2)
    lng_span_eff = lng_span * math.cos(mid_lat_rad)
    lat_span = max_lat - min_lat
    if lng_span_eff >= lat_span:
        scale = viewbox_size / lng_span_eff
        width = viewbox_size
        height = lat_span * scale
    else:
        scale = viewbox_size / lat_span
        width = lng_span_eff * scale
        height = viewbox_size

    def project(lng: float, lat: float) -> tuple[float, float]:
        x = (lng - min_lng) * math.cos(mid_lat_rad) * scale
        y = height - (lat - min_lat) * scale  # SVG は y が下向きなので反転
        return x, y

    return project, width, height


def ring_to_path(ring_xy, precision: int) -> str:
    if not ring_xy:
        return ""
    fmt = lambda v: f"{round(v, precision):g}"
    parts = [f"M{fmt(ring_xy[0][0])},{fmt(ring_xy[0][1])}"]
    for x, y in ring_xy[1:]:
        parts.append(f"L{fmt(x)},{fmt(y)}")
    parts.append("Z")
    return "".join(parts)


def polygon_centroid(ring_xy) -> tuple[float, float]:
    """ポリゴン重心 (Shoelace 公式)。退化形の場合は単純平均にフォールバック。"""
    n = len(ring_xy)
    if n < 3:
        if not ring_xy:
            return 0.0, 0.0
        return sum(p[0] for p in ring_xy) / n, sum(p[1] for p in ring_xy) / n
    a = 0.0
    cx = 0.0
    cy = 0.0
    for i in range(n - 1):
        x0, y0 = ring_xy[i]
        x1, y1 = ring_xy[i + 1]
        cross = x0 * y1 - x1 * y0
        a += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross
    a *= 0.5
    if a == 0:
        return sum(p[0] for p in ring_xy) / n, sum(p[1] for p in ring_xy) / n
    return cx / (6 * a), cy / (6 * a)


def main():
    if not SRC.exists():
        raise SystemExit(f"GeoJSON が見つかりません: {SRC}")
    data = json.loads(SRC.read_text(encoding="utf-8"))

    # 23区 (都区部) のみ
    features = [
        f for f in data["features"]
        if f.get("properties", {}).get("area_ja") == "都区部"
    ]
    if len(features) != 23:
        print(f"[WARN] 23区のはずが {len(features)} 件抽出されました")

    bbox = compute_bbox(features)
    project, width, height = make_projector(bbox, VIEWBOX_SIZE)

    wards = []
    for f in features:
        props = f["properties"]
        name = props["ward_ja"]
        code = str(props["code"])

        # 各 Polygon を SVG path にする (MultiPolygon の場合は連結)
        path_parts: list[str] = []
        largest_ring_xy = None
        largest_area = -1.0
        for poly in iter_polygons(f["geometry"]):
            for ring_idx, ring in enumerate(poly):
                xy = [project(lng, lat) for lng, lat in ring]
                xy = rdp(xy, SIMPLIFY_EPSILON_PX)
                if len(xy) < 3:
                    continue
                path_parts.append(ring_to_path(xy, COORD_PRECISION))
                if ring_idx == 0:
                    # 最大の outer ring を centroid 算出に使う
                    area = abs(sum(
                        xy[i][0] * xy[i + 1][1] - xy[i + 1][0] * xy[i][1]
                        for i in range(len(xy) - 1)
                    )) / 2
                    if area > largest_area:
                        largest_area = area
                        largest_ring_xy = xy

        d = " ".join(path_parts)
        cx, cy = polygon_centroid(largest_ring_xy or [])
        wards.append({
            "name": name,
            "code": code,
            "d": d,
            "centroid": [round(cx, 1), round(cy, 1)],
        })

    # 名前順 (ja-locale 完全相当ではないが視認性向上のため)
    wards.sort(key=lambda w: w["code"])

    payload = {
        "meta": {
            "source": "dataofjapan/land tokyo.geojson (CC0)",
            "generatedAt": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "simplifyEpsilonPx": SIMPLIFY_EPSILON_PX,
            "wardCount": len(wards),
        },
        "viewBox": f"0 0 {round(width, 1)} {round(height, 1)}",
        "width": round(width, 1),
        "height": round(height, 1),
        "wards": wards,
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size = OUT.stat().st_size
    print(f"Wrote: {OUT}  ({size:,} bytes)")
    print(f"  wards: {len(wards)}, viewBox: {payload['viewBox']}")


if __name__ == "__main__":
    main()

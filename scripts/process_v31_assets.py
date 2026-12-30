#!/usr/bin/env python3
"""
v3.1 Asset Preprocessing Pipeline:
Slices 6 official weapons (3x2) and 8 full-body character skins (4x2) using
Border-Seeded Flood Fill + 1px feathering (NEVER global white replacement!).
Automatically scans rows 68%..92% in each skin cell to strip the bottom nameplate.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
from process_assets import remove_bg_with_feather  # noqa: E402

RAW_DIR = ROOT / "raw_asset" if (ROOT / "raw_asset").exists() else ROOT / "raw_assets"
WEAPONS_OUT = ROOT / "public" / "assets" / "weapons"
SKINS_OUT = ROOT / "public" / "assets" / "skins"
PREVIEW_OUT = ROOT / "scripts" / "_preview_v31.png"

WEAPON_NAMES = [
    "luminous_hymn",
    "radiant_bbq_skewer",
    "oceans_gift",
    "lethean_elegy",
    "stringmaster",
    "augment",
]

SKIN_NAMES = [
    "phoebe_default",
    "phoebe_sacred_praise",
    "phoebe_starry_concerto",
    "phoebe_woodland_afternoon",
    "phrolova_default",
    "phrolova_white_symphony",
    "phrolova_night_shadow",
    "phrolova_crimson_ivory",
]


def find_sheet(candidates: list[str]) -> Path:
    for stem in candidates:
        for ext in (".png.jpeg", ".png", ".jpg", ".jpeg", ".webp"):
            p = RAW_DIR / f"{stem}{ext}"
            if p.exists():
                return p
    raise FileNotFoundError(f"Could not find any of {candidates} in {RAW_DIR}")


def alpha_bbox(img: Image.Image, thresh: int = 16) -> tuple[int, int, int, int]:
    a = np.asarray(img.split()[-1])
    ys, xs = np.where(a > thresh)
    if len(xs) == 0:
        return (0, 0, img.width, img.height)
    return (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)


def fit_on_canvas(img: Image.Image, cw: int, ch: int, pad: int = 12, bottom_align: bool = False) -> Image.Image:
    cropped = img.crop(alpha_bbox(img))
    max_w = cw - pad * 2
    max_h = ch - pad * 2
    scale = min(max_w / max(1, cropped.width), max_h / max(1, cropped.height))
    nw = max(1, round(cropped.width * scale))
    nh = max(1, round(cropped.height * scale))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    ox = (cw - nw) // 2
    oy = ch - pad - nh if bottom_align else (ch - nh) // 2
    out.paste(resized, (ox, oy), resized)
    return out


def find_nameplate_cut_y(cell_rgb: np.ndarray) -> int:
    """
    Scan rows 68%..92% of a skin cell to locate the pure-white horizontal gap
    separating character shoes from the bottom nameplate label box.
    """
    h, w, _ = cell_rgb.shape
    y0 = int(h * 0.68)
    y1 = int(h * 0.92)
    band = cell_rgb[y0:y1, :, :].astype(np.float32)
    # Fraction of nearly pure-white pixels on each row
    dist_white = np.abs(255.0 - band).max(axis=2)
    white_frac = (dist_white < 18.0).mean(axis=1)
    # Look for contiguous white-row gaps (>= 3 rows) where >98.5% of row is white
    is_white = white_frac >= 0.988
    best_start = -1
    best_len = 0
    cur_start = -1
    cur_len = 0
    for idx, flag in enumerate(is_white):
        if flag:
            if cur_start < 0:
                cur_start = idx
                cur_len = 1
            else:
                cur_len += 1
        else:
            if cur_len > best_len:
                best_start, best_len = cur_start, cur_len
            cur_start, cur_len = -1, 0
    if cur_len > best_len:
        best_start, best_len = cur_start, cur_len

    if best_start >= 0 and best_len >= 3:
        # Cut right inside the middle of the widest clean white horizontal gap!
        return y0 + best_start + best_len // 2
    # Fallback: safest row with highest white fraction
    return y0 + int(np.argmax(white_frac))


def build_weapons() -> list[tuple[str, Image.Image]]:
    sheet_path = find_sheet(["weapons_sheet"])
    print(f"[weapons] Reading {sheet_path}")
    sheet = Image.open(sheet_path).convert("RGB")
    cols, rows = 3, 2
    cw = sheet.width / cols
    ch = sheet.height / rows
    WEAPONS_OUT.mkdir(parents=True, exist_ok=True)

    results: list[tuple[str, Image.Image]] = []
    for idx, name in enumerate(WEAPON_NAMES):
        c = idx % cols
        r = idx // cols
        x0 = round(c * cw)
        y0 = round(r * ch)
        x1 = round((c + 1) * cw)
        y1 = round((r + 1) * ch)
        panel = sheet.crop((x0, y0, x1, y1))
        extra_seeds: list[tuple[int, int]] | None = None
        if name == "stringmaster":
            # Auto-seed every exterior-white pocket sealed inside the thin crimson puppet threads
            prgb = np.asarray(panel).astype(np.float32)
            p_bg = np.zeros(prgb.shape[:2], dtype=bool)
            # Sample coarse grid for pure neutral background white inside the thread cage
            extra_seeds = []
            for sy in range(250, 650, 22):
                for sx in range(180, 660, 22):
                    px = prgb[sy, sx]
                    if px.min() >= 248 and (px.max() - px.min()) <= 6:
                        # Avoid the tiny bright center highlight inside the magenta crystal
                        if not (380 <= sx <= 452 and 390 <= sy <= 480):
                            extra_seeds.append((sx, sy))
            _ = p_bg
        rgba = remove_bg_with_feather(panel, tol=28.0, max_chroma=20.0, extra_seeds=extra_seeds, soft_band_tol=72.0)
        final = fit_on_canvas(rgba, 256, 256, pad=12, bottom_align=False)
        out_path = WEAPONS_OUT / f"{name}.png"
        final.save(out_path)
        opaque = int((np.asarray(final.split()[-1]) > 128).sum())
        print(f"  -> {out_path.name:28s} size={final.size} opaque_px={opaque}")
        results.append((name, final))
    return results


def build_skins() -> list[tuple[str, Image.Image]]:
    sheet_path = find_sheet(["skins_sheet", "Gemini_Generated_Image_12c413406f39c091"])
    print(f"[skins] Reading {sheet_path}")
    sheet = Image.open(sheet_path).convert("RGB")
    cols, rows = 4, 2
    cw = sheet.width / cols
    ch = sheet.height / rows
    SKINS_OUT.mkdir(parents=True, exist_ok=True)

    results: list[tuple[str, Image.Image]] = []
    for idx, name in enumerate(SKIN_NAMES):
        c = idx % cols
        r = idx // cols
        x0 = round(c * cw)
        y0 = round(r * ch)
        x1 = round((c + 1) * cw)
        y1 = round((r + 1) * ch)
        panel = sheet.crop((x0, y0, x1, y1))
        cut_y = find_nameplate_cut_y(np.asarray(panel))
        trimmed = panel.crop((0, 0, panel.width, cut_y))
        rgba = remove_bg_with_feather(trimmed, tol=28.0, max_chroma=20.0, soft_band_tol=72.0)
        final = fit_on_canvas(rgba, 320, 420, pad=10, bottom_align=True)
        out_path = SKINS_OUT / f"{name}.png"
        final.save(out_path)
        opaque = int((np.asarray(final.split()[-1]) > 128).sum())
        print(f"  -> {out_path.name:30s} cut_y={cut_y}/{panel.height} ({cut_y/panel.height:.2%}) opaque_px={opaque}")
        results.append((name, final))
    return results


def draw_checker(canvas: Image.Image, x: int, y: int, w: int, h: int, c1: tuple[int, int, int], c2: tuple[int, int, int]) -> None:
    d = ImageDraw.Draw(canvas)
    sz = 16
    for yy in range(y, y + h, sz):
        for xx in range(x, x + w, sz):
            col = c1 if ((xx - x) // sz + (yy - y) // sz) % 2 == 0 else c2
            d.rectangle([xx, yy, min(xx + sz, x + w), min(yy + sz, y + h)], fill=col)


def build_preview(weapons: list[tuple[str, Image.Image]], skins: list[tuple[str, Image.Image]]) -> None:
    pw = 4 * 260 + 60
    ph = 2 * 220 + 2 * 300 + 80
    prev = Image.new("RGB", (pw, ph), (28, 22, 34))
    draw = ImageDraw.Draw(prev)

    # Weapons (2 rows x 3 cols)
    for idx, (name, im) in enumerate(weapons):
        col = idx % 3
        row = idx // 3
        tx = 30 + col * 340
        ty = 20 + row * 215
        draw_checker(prev, tx, ty, 200, 190, (44, 72, 48), (58, 92, 62))
        thumb = im.resize((180, 180), Image.Resampling.LANCZOS)
        prev.paste(thumb, (tx + 10, ty + 5), thumb)
        draw.text((tx + 8, ty + 194), name, fill=(255, 244, 180))

    # Skins (2 rows x 4 cols)
    for idx, (name, im) in enumerate(skins):
        col = idx % 4
        row = idx // 4
        tx = 20 + col * 260
        ty = 460 + row * 300
        bg1, bg2 = ((56, 36, 48), (74, 48, 64)) if row == 1 else ((42, 74, 48), (54, 92, 60))
        draw_checker(prev, tx, ty, 220, 275, bg1, bg2)
        thumb = im.resize((205, 268), Image.Resampling.LANCZOS)
        prev.paste(thumb, (tx + 7, ty + 4), thumb)
        draw.text((tx + 6, ty + 278), name, fill=(255, 244, 180))

    prev.save(PREVIEW_OUT)
    print(f"[preview] Saved {PREVIEW_OUT}")


if __name__ == "__main__":
    w_res = build_weapons()
    s_res = build_skins()
    build_preview(w_res, s_res)

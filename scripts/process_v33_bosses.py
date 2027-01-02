#!/usr/bin/env python3
"""
v3.3 Milestone 4 Boss Asset Preprocessing Pipeline (Lorelei / Crownless / Jué):
- Slices `v33_bosses_portraits` (3x1) ->
    public/assets/portraits/{boss_lorelei,boss_crownless,boss_jue}.png
    public/assets/echoes/{lorelei,crownless,jue}.png
- Slices `v33_bosses_actions` (4x3) for Lorelei (row 0) & Crownless (row 1),
  and prioritizes the standalone pure-white 2x2 sheet `boss_jue_actions`
  (TL=idle, TR=attack, BL=broken, BR=phase2) for `boss_jue`!
  (If `boss_jue_actions` is absent, falls back to row 2 of `v33_bosses_actions`
  and auto-applies Radial Soft-Edge Alpha Mask to non-white cells such as
  storm-background phase2.)

CRITICAL: Uses Border-Seeded Flood Fill + 1px anti-alias feathering (NEVER
global white color keying!) so Lorelei's white veil/bubbles and Jué's white
jade dragon scales remain 100% opaque and crisp.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
from process_assets import remove_bg_with_feather  # noqa: E402


def locate_sheet(stem: str, required: bool = True) -> Path | None:
    dirs = [
        ROOT / "raw_assets" / "v33_bosses",
        ROOT / "raw_asset" / "v33_bosses",
        ROOT / "raw_assets",
        ROOT / "raw_asset",
    ]
    for d in dirs:
        for ext in (".jpeg", ".jpg", ".png", ".webp", ".png.jpeg"):
            p = d / f"{stem}{ext}"
            if p.exists():
                return p
    if required:
        raise FileNotFoundError(f"Missing v3.3 boss sheet for {stem}")
    return None


def find_vertical_seams(img: Image.Image, cols: int) -> list[int]:
    """Find cleanest near-white vertical cut positions around expected 1/cols boundaries."""
    arr = np.asarray(img, dtype=np.float32)
    h, w, _ = arr.shape
    # Ink energy per column: how far from white each pixel is
    dist = np.max(255.0 - arr, axis=2)
    col_energy = (dist > 28.0).sum(axis=0)
    seams = [0]
    for k in range(1, cols):
        ideal = round(w * k / cols)
        lo = max(seams[-1] + 20, ideal - round(w * 0.065))
        hi = min(w - 20, ideal + round(w * 0.065))
        window = col_energy[lo:hi]
        # Prefer lowest ink count; tie-break closest to ideal center
        min_val = int(window.min())
        cand = np.where(window <= min_val + 2)[0] + lo
        best = int(cand[np.argmin(np.abs(cand - ideal))])
        seams.append(best)
    seams.append(w)
    return seams


def is_non_white_background(cell: Image.Image) -> bool:
    """Detect whether cell border is non-white (e.g., dark thunderstorm bg)."""
    arr = np.asarray(cell, dtype=np.float32)
    border = np.concatenate([arr[0, :, :], arr[-1, :, :], arr[:, 0, :], arr[:, -1, :]], axis=0)
    mean_lum = float(border.mean())
    white_ratio = float(((border[:, 0] > 230) & (border[:, 1] > 230) & (border[:, 2] > 230)).mean())
    return mean_lum < 210.0 or white_ratio < 0.45


def apply_radial_soft_mask(cell: Image.Image) -> Image.Image:
    """Apply smooth radial feathered alpha mask for dark-bg boss aura frames."""
    rgba = np.asarray(cell.convert("RGBA")).copy()
    h, w, _ = rgba.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (xx - w * 0.5) / max(1.0, w * 0.47)
    ny = (yy - h * 0.5) / max(1.0, h * 0.47)
    r = np.sqrt(nx * nx + ny * ny)
    # Smoothstep fade from r=0.62 (opaque) to r=1.0 (transparent)
    t = np.clip((r - 0.62) / (1.0 - 0.62), 0.0, 1.0)
    mask = 1.0 - (t * t * (3.0 - 2.0 * t))
    rgba[:, :, 3] = np.clip(np.round(mask * 255.0), 0, 255).astype(np.uint8)
    return Image.fromarray(rgba, mode="RGBA")


def strip_stray_edge_specks(img: Image.Image) -> Image.Image:
    arr = np.asarray(img).copy()
    alpha = arr[:, :, 3]
    h, w = alpha.shape
    if h > 6 and w > 6:
        for idx in (0, 1):
            arr[idx, alpha[idx, :] < 32, 3] = 0
            arr[h - 1 - idx, alpha[h - 1 - idx, :] < 32, 3] = 0
            arr[alpha[:, idx] < 32, idx, 3] = 0
            arr[alpha[:, w - 1 - idx] < 32, w - 1 - idx, 3] = 0
    return Image.fromarray(arr, mode="RGBA")


def tight_crop_pad(img: Image.Image, max_dim: int, pad: int = 8, alpha_thresh: int = 18) -> Image.Image:
    a = np.asarray(img.split()[-1])
    ys, xs = np.where(a > alpha_thresh)
    if len(xs) == 0:
        return Image.new("RGBA", (max_dim, max_dim), (0, 0, 0, 0))
    x0, y0 = int(xs.min()), int(ys.min())
    x1, y1 = int(xs.max()) + 1, int(ys.max()) + 1
    cropped = img.crop((x0, y0, x1, y1))
    inner_max = max(16, max_dim - pad * 2)
    scale = min(1.0, inner_max / max(1, max(cropped.width, cropped.height)))
    nw = max(1, round(cropped.width * scale))
    nh = max(1, round(cropped.height * scale))
    if scale < 1.0:
        cropped = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (nw + pad * 2, nh + pad * 2), (0, 0, 0, 0))
    out.paste(cropped, (pad, pad), cropped)
    return out


def process_cell(
    cell: Image.Image,
    out_path: Path,
    max_dim: int,
    tol: float = 26.0,
    max_chroma: float = 22.0,
    echo_copy_path: Path | None = None,
) -> Image.Image:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if is_non_white_background(cell):
        mode_tag = "radial-soft"
        rgba = apply_radial_soft_mask(cell)
    else:
        mode_tag = "flood-fill "
        rgba = remove_bg_with_feather(cell, tol=tol, max_chroma=max_chroma, soft_band_tol=68.0)
        rgba = strip_stray_edge_specks(rgba)
    final = tight_crop_pad(rgba, max_dim=max_dim, pad=8)
    final.save(out_path, optimize=True)
    if echo_copy_path is not None:
        echo_copy_path.parent.mkdir(parents=True, exist_ok=True)
        echo_img = tight_crop_pad(rgba, max_dim=280, pad=8)
        echo_img.save(echo_copy_path, optimize=True)
    opaque = int((np.asarray(final.split()[-1]) > 128).sum())
    pct = opaque / max(1, final.width * final.height) * 100
    rel = out_path.relative_to(ROOT)
    print(f"  [{mode_tag}] {str(rel):52s} {final.width:3d}x{final.height:3d}  opaque={opaque:6d} ({pct:4.1f}%)")
    return final


def draw_checker(canvas: Image.Image, x: int, y: int, w: int, h: int) -> None:
    d = ImageDraw.Draw(canvas)
    sz = 12
    for yy in range(y, y + h, sz):
        for xx in range(x, x + w, sz):
            col = (52, 74, 86) if ((xx - x) // sz + (yy - y) // sz) % 2 == 0 else (38, 56, 66)
            d.rectangle([xx, yy, min(xx + sz, x + w), min(yy + sz, y + h)], fill=col)


def main() -> None:
    preview_rows: list[tuple[str, list[tuple[str, Image.Image]]]] = []
    total = 0

    # 1. Boss Portraits (3x1 -> public/assets/portraits/ + public/assets/echoes/)
    p_path = locate_sheet("v33_bosses_portraits")
    assert p_path is not None
    p_sheet = Image.open(p_path).convert("RGB")
    p_seams = find_vertical_seams(p_sheet, 3)
    print(f"[portraits] {p_sheet.width}x{p_sheet.height}, seams={p_seams}")
    boss_meta = [
        ("boss_lorelei", "lorelei"),
        ("boss_crownless", "crownless"),
        ("boss_jue", "jue"),
    ]
    p_items: list[tuple[str, Image.Image]] = []
    for col, (portrait_stem, echo_stem) in enumerate(boss_meta):
        x0 = max(0, p_seams[col] + 2)
        x1 = min(p_sheet.width, p_seams[col + 1] - 2)
        cell = p_sheet.crop((x0, 2, x1, p_sheet.height - 2))
        out_path = ROOT / "public" / "assets" / "portraits" / f"{portrait_stem}.png"
        echo_path = ROOT / "public" / "assets" / "echoes" / f"{echo_stem}.png"
        img = process_cell(cell, out_path, max_dim=512, echo_copy_path=echo_path)
        p_items.append((portrait_stem, img))
        total += 2
    preview_rows.append(("portraits", p_items))

    # 2. Boss 4-Pose Action Sheets (Lorelei & Crownless from v33_bosses_actions 4x3)
    a_path = locate_sheet("v33_bosses_actions")
    assert a_path is not None
    a_sheet = Image.open(a_path).convert("RGB")
    print(f"[actions 4x3] {a_sheet.width}x{a_sheet.height}")
    poses = ["idle", "attack", "broken", "phase2"]
    row_h = a_sheet.height / 3.0

    for r_idx, boss_dir in enumerate(["boss_lorelei", "boss_crownless"]):
        y0 = max(0, round(r_idx * row_h) + 2)
        y1 = min(a_sheet.height, round((r_idx + 1) * row_h) - 2)
        row_strip = a_sheet.crop((0, y0, a_sheet.width, y1))
        seams = find_vertical_seams(row_strip, 4)
        print(f"  [{boss_dir}] row_y=({y0},{y1}), seams={seams}")
        items = []
        for col, pose in enumerate(poses):
            cx0 = max(0, seams[col] + 2)
            cx1 = min(row_strip.width, seams[col + 1] - 2)
            cell = row_strip.crop((cx0, 0, cx1, row_strip.height))
            out_path = ROOT / "public" / "assets" / "actions" / boss_dir / f"{pose}.png"
            img = process_cell(cell, out_path, max_dim=460)
            items.append((pose, img))
            total += 1
        preview_rows.append((boss_dir, items))

    # 3. Jué 4-Pose Actions: PRIORITIZE standalone pure-white 2x2 `boss_jue_actions`!
    jue_standalone = locate_sheet("boss_jue_actions", required=False)
    jue_items: list[tuple[str, Image.Image]] = []
    if jue_standalone is not None:
        j_sheet = Image.open(jue_standalone).convert("RGB")
        print(f"[boss_jue STANDALONE 2x2] {jue_standalone.name} {j_sheet.width}x{j_sheet.height}")
        # TL=idle, TR=attack, BL=broken, BR=phase2
        coords = [(0, 0, "idle"), (1, 0, "attack"), (0, 1, "broken"), (1, 1, "phase2")]
        hw = j_sheet.width // 2
        hh = j_sheet.height // 2
        for col, row, pose in coords:
            x0 = col * hw + 2
            y0 = row * hh + 2
            x1 = (j_sheet.width if col == 1 else hw) - 2
            y1 = (j_sheet.height if row == 1 else hh) - 2
            cell = j_sheet.crop((x0, y0, x1, y1))
            out_path = ROOT / "public" / "assets" / "actions" / "boss_jue" / f"{pose}.png"
            img = process_cell(cell, out_path, max_dim=460)
            jue_items.append((pose, img))
            total += 1
    else:
        print("[boss_jue FALLBACK from v33_bosses_actions row 2]")
        y0 = max(0, round(2 * row_h) + 2)
        y1 = a_sheet.height - 2
        row_strip = a_sheet.crop((0, y0, a_sheet.width, y1))
        cw = row_strip.width / 4.0
        for col, pose in enumerate(poses):
            cx0 = max(0, round(col * cw) + 2)
            cx1 = min(row_strip.width, round((col + 1) * cw) - 2)
            cell = row_strip.crop((cx0, 0, cx1, row_strip.height))
            out_path = ROOT / "public" / "assets" / "actions" / "boss_jue" / f"{pose}.png"
            img = process_cell(cell, out_path, max_dim=460)
            jue_items.append((pose, img))
            total += 1
    preview_rows.append(("boss_jue", jue_items))

    # Build visual verification contact sheet on dark teal checker
    cell_w, cell_h = 180, 180
    left_w = 170
    max_cols = 4
    pw = left_w + max_cols * (cell_w + 8) + 16
    ph = len(preview_rows) * (cell_h + 24) + 20
    prev = Image.new("RGB", (pw, ph), (20, 16, 28))
    draw = ImageDraw.Draw(prev)
    for r_idx, (row_label, items) in enumerate(preview_rows):
        y0 = 10 + r_idx * (cell_h + 24)
        draw.text((12, y0 + cell_h // 2 - 6), row_label, fill=(253, 224, 71))
        for c_idx, (lbl, im) in enumerate(items):
            x0 = left_w + c_idx * (cell_w + 8)
            draw_checker(prev, x0, y0, cell_w, cell_h)
            thumb = im.copy()
            thumb.thumbnail((cell_w - 8, cell_h - 8), Image.Resampling.LANCZOS)
            px = x0 + (cell_w - thumb.width) // 2
            py = y0 + (cell_h - thumb.height) // 2
            prev.paste(thumb, (px, py), thumb)
            draw.text((x0 + 4, y0 + cell_h + 3), lbl[:22], fill=(226, 232, 240))

    prev_path = ROOT / "scripts" / "_preview_v33_bosses.png"
    prev.save(prev_path, optimize=True)
    print(f"\nDone! Generated {total} transparent PNGs. Preview saved to {prev_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

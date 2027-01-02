#!/usr/bin/env python3
"""
v3.3 Character Asset Preprocessing Pipeline (Zani + Shorekeeper):
Slices 7 pure-white-background hand-painted sheets into 46 transparent PNGs:
1. v33_chars_portraits (4x2) -> public/assets/portraits/:
   Top: zani_default, zani_formal, zani_casual, zani_legendary
   Bot: shorekeeper_default, shorekeeper_formal, shorekeeper_casual, shorekeeper_legendary
2. v33_chars_emotes (4x2) -> public/assets/emotes/:
   Top: zani_coffee, zani_shield, zani_panic, zani_thumbsup
   Bot: shorekeeper_starry, shorekeeper_tea, shorekeeper_pout, shorekeeper_dizzy
3. zani_default_actions (3x2) -> public/assets/actions/zani_default/:
   idle, guard_parry, greatsword_slash, plunge_slam, dodge_counter, ultimate
4. shorekeeper_default_actions (3x2) -> public/assets/actions/shorekeeper_default/:
   idle, butterfly_glide, stellar_wave, intro_plunge, dodge_counter, ultimate
5. v33_skins_{formal|casual|legendary}_actions (each 3x2):
   Top -> public/assets/actions/zani_{formal|casual|legendary}/: idle, guard_parry, greatsword_slash
   Bot -> public/assets/actions/shorekeeper_{formal|casual|legendary}/: idle, butterfly_glide, stellar_wave

CRITICAL: Uses Border-Seeded Flood Fill + 1px anti-alias feathering (NEVER global
white color keying!) so Zani's white shirt/white-gold armor and Shorekeeper's white
veil/radiant wings remain 100% opaque and crisp.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
from process_assets import remove_bg_with_feather  # noqa: E402


def locate_sheet(stem: str) -> Path:
    dirs = [
        ROOT / "raw_assets" / "v33_chars",
        ROOT / "raw_asset" / "v33_chars",
        ROOT / "raw_assets",
        ROOT / "raw_asset",
    ]
    for d in dirs:
        for ext in (".jpeg", ".jpg", ".png", ".webp", ".png.jpeg"):
            p = d / f"{stem}{ext}"
            if p.exists():
                return p
    raise FileNotFoundError(f"Missing v3.3 character sheet for {stem}")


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


def slice_grid_cell(sheet: Image.Image, col: int, row: int, cols: int, rows: int, inset: int = 3) -> Image.Image:
    cw = sheet.width / cols
    ch = sheet.height / rows
    x0 = max(0, round(col * cw) + inset)
    y0 = max(0, round(row * ch) + inset)
    x1 = min(sheet.width, round((col + 1) * cw) - inset)
    y1 = min(sheet.height, round((row + 1) * ch) - inset)
    return sheet.crop((x0, y0, x1, y1))


def process_cell(
    cell: Image.Image,
    out_path: Path,
    max_dim: int,
    tol: float = 26.0,
    max_chroma: float = 20.0,
) -> Image.Image:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    rgba = remove_bg_with_feather(cell, tol=tol, max_chroma=max_chroma, soft_band_tol=68.0)
    rgba = strip_stray_edge_specks(rgba)
    final = tight_crop_pad(rgba, max_dim=max_dim, pad=8)
    final.save(out_path, optimize=True)
    opaque = int((np.asarray(final.split()[-1]) > 128).sum())
    pct = opaque / max(1, final.width * final.height) * 100
    rel = out_path.relative_to(ROOT)
    print(f"  {str(rel):58s} {final.width:3d}x{final.height:3d}  opaque={opaque:6d} ({pct:4.1f}%)")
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

    # 1. Portraits (4x2 -> public/assets/portraits/)
    p_sheet = Image.open(locate_sheet("v33_chars_portraits")).convert("RGB")
    print(f"[portraits] {p_sheet.width}x{p_sheet.height}")
    p_names = [
        ["zani_default", "zani_formal", "zani_casual", "zani_legendary"],
        ["shorekeeper_default", "shorekeeper_formal", "shorekeeper_casual", "shorekeeper_legendary"],
    ]
    for r, row_names in enumerate(p_names):
        items = []
        for c, name in enumerate(row_names):
            cell = slice_grid_cell(p_sheet, c, r, 4, 2)
            out_path = ROOT / "public" / "assets" / "portraits" / f"{name}.png"
            img = process_cell(cell, out_path, max_dim=440)
            items.append((name, img))
            total += 1
        preview_rows.append((f"portraits_r{r}", items))

    # 2. Emotes (4x2 -> public/assets/emotes/)
    e_sheet = Image.open(locate_sheet("v33_chars_emotes")).convert("RGB")
    print(f"[emotes] {e_sheet.width}x{e_sheet.height}")
    e_names = [
        ["zani_coffee", "zani_shield", "zani_panic", "zani_thumbsup"],
        ["shorekeeper_starry", "shorekeeper_tea", "shorekeeper_pout", "shorekeeper_dizzy"],
    ]
    for r, row_names in enumerate(e_names):
        items = []
        for c, name in enumerate(row_names):
            cell = slice_grid_cell(e_sheet, c, r, 4, 2)
            out_path = ROOT / "public" / "assets" / "emotes" / f"{name}.png"
            img = process_cell(cell, out_path, max_dim=280)
            items.append((name, img))
            total += 1
        preview_rows.append((f"emotes_r{r}", items))

    # 3. Default 6-frame action sheets (3x2)
    default_sheets = [
        ("zani_default", "zani_default_actions", ["idle", "guard_parry", "greatsword_slash", "plunge_slam", "dodge_counter", "ultimate"]),
        ("shorekeeper_default", "shorekeeper_default_actions", ["idle", "butterfly_glide", "stellar_wave", "intro_plunge", "dodge_counter", "ultimate"]),
    ]
    for skin_id, stem, poses in default_sheets:
        sh = Image.open(locate_sheet(stem)).convert("RGB")
        print(f"[{skin_id}] {sh.width}x{sh.height}")
        items = []
        for idx, pose in enumerate(poses):
            cell = slice_grid_cell(sh, idx % 3, idx // 3, 3, 2)
            out_path = ROOT / "public" / "assets" / "actions" / skin_id / f"{pose}.png"
            img = process_cell(cell, out_path, max_dim=384)
            items.append((pose, img))
            total += 1
        preview_rows.append((skin_id, items))

    # 4. Limited skin 3-frame action sheets (3x2: top row Zani, bottom row Shorekeeper)
    skin_tiers = ["formal", "casual", "legendary"]
    zani_skin_poses = ["idle", "guard_parry", "greatsword_slash"]
    sk_skin_poses = ["idle", "butterfly_glide", "stellar_wave"]
    for tier in skin_tiers:
        stem = f"v33_skins_{tier}_actions"
        sh = Image.open(locate_sheet(stem)).convert("RGB")
        print(f"[{stem}] {sh.width}x{sh.height}")
        z_items = []
        for c, pose in enumerate(zani_skin_poses):
            cell = slice_grid_cell(sh, c, 0, 3, 2)
            out_path = ROOT / "public" / "assets" / "actions" / f"zani_{tier}" / f"{pose}.png"
            img = process_cell(cell, out_path, max_dim=384)
            z_items.append((pose, img))
            total += 1
        preview_rows.append((f"zani_{tier}", z_items))

        sk_items = []
        for c, pose in enumerate(sk_skin_poses):
            cell = slice_grid_cell(sh, c, 1, 3, 2)
            out_path = ROOT / "public" / "assets" / "actions" / f"shorekeeper_{tier}" / f"{pose}.png"
            img = process_cell(cell, out_path, max_dim=384)
            sk_items.append((pose, img))
            total += 1
        preview_rows.append((f"shorekeeper_{tier}", sk_items))

    # Build visual verification contact sheet on dark teal checker
    cell_w, cell_h = 152, 152
    left_w = 190
    max_cols = 6
    pw = left_w + max_cols * (cell_w + 6) + 16
    ph = len(preview_rows) * (cell_h + 22) + 20
    prev = Image.new("RGB", (pw, ph), (24, 18, 30))
    draw = ImageDraw.Draw(prev)
    for r_idx, (row_label, items) in enumerate(preview_rows):
        y0 = 10 + r_idx * (cell_h + 22)
        draw.text((12, y0 + cell_h // 2 - 6), row_label, fill=(253, 224, 71))
        for c_idx, (lbl, im) in enumerate(items):
            x0 = left_w + c_idx * (cell_w + 6)
            draw_checker(prev, x0, y0, cell_w, cell_h)
            thumb = im.copy()
            thumb.thumbnail((cell_w - 8, cell_h - 8), Image.Resampling.LANCZOS)
            px = x0 + (cell_w - thumb.width) // 2
            py = y0 + (cell_h - thumb.height) // 2
            prev.paste(thumb, (px, py), thumb)
            draw.text((x0 + 4, y0 + cell_h + 3), lbl[:20], fill=(226, 232, 240))

    prev_path = ROOT / "scripts" / "_preview_v33_chars.png"
    prev.save(prev_path, optimize=True)
    print(f"\nDone! Generated {total} transparent PNGs. Preview saved to {prev_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

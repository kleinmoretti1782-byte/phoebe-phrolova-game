#!/usr/bin/env python3
"""
v3.2 Action Sheet Preprocessing Pipeline:
Slices 11 pure-white-background hand-painted action sheets into 60 transparent PNGs:
- 4 Phoebe skins (3x2): idle, glide, heavy_cast, shield, dash, ultimate
- 4 Phrolova skins (3x2): idle, pierce_dash, music_slash, ultimate, parry, dodge
- 3 Bosses (2x2): idle, attack, broken, phase2

CRITICAL: Uses Border-Seeded Flood Fill + 1px anti-alias feathering (NEVER global
white color keying!) so Phoebe's white robes/hat, Phrolova's white bridal veil,
and Sentry Construct's icy-white armor remain 100% opaque and crisp.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
from process_assets import remove_bg_with_feather  # noqa: E402

# Support raw_asset/, raw_assets/, or raw_assets/v32_actions/
def locate_sheet(stem: str) -> Path:
    dirs = [
        ROOT / "raw_assets" / "v32_actions",
        ROOT / "raw_asset" / "v32_actions",
        ROOT / "raw_assets",
        ROOT / "raw_asset",
    ]
    for d in dirs:
        for ext in (".jpeg", ".jpg", ".png", ".webp", ".png.jpeg"):
            p = d / f"{stem}{ext}"
            if p.exists():
                return p
    raise FileNotFoundError(f"Missing action sheet for {stem}")


OUT_ROOT = ROOT / "public" / "assets" / "actions"
PREVIEW_OUT = ROOT / "scripts" / "_preview_v32.png"

PHOEBE_POSES = ["idle", "glide", "heavy_cast", "shield", "dash", "ultimate"]
PHROLOVA_POSES = ["idle", "pierce_dash", "music_slash", "ultimate", "parry", "dodge"]
BOSS_POSES = ["idle", "attack", "broken", "phase2"]

SHEETS: list[tuple[str, str, int, int, list[str], int]] = [
    ("phoebe_default", "phoebe_default_actions", 3, 2, PHOEBE_POSES, 384),
    ("phoebe_sacred_praise", "phoebe_sacred_praise_actions", 3, 2, PHOEBE_POSES, 384),
    ("phoebe_starry_concerto", "phoebe_starry_concerto_actions", 3, 2, PHOEBE_POSES, 384),
    ("phoebe_woodland_afternoon", "phoebe_woodland_afternoon_actions", 3, 2, PHOEBE_POSES, 384),
    ("phrolova_default", "phrolova_default_actions", 3, 2, PHROLOVA_POSES, 384),
    ("phrolova_white_symphony", "phrolova_white_symphony_actions", 3, 2, PHROLOVA_POSES, 384),
    ("phrolova_night_shadow", "phrolova_night_shadow_actions", 3, 2, PHROLOVA_POSES, 384),
    ("phrolova_crimson_ivory", "phrolova_crimson_ivory_actions", 3, 2, PHROLOVA_POSES, 384),
    ("boss_hecate", "boss_hecate_actions", 2, 2, BOSS_POSES, 480),
    ("boss_dragon", "boss_dragon_actions", 2, 2, BOSS_POSES, 480),
    ("boss_sentry", "boss_sentry_actions", 2, 2, BOSS_POSES, 480),
]


def tight_crop_pad(img: Image.Image, max_dim: int, pad: int = 8, alpha_thresh: int = 18) -> Image.Image:
    a = np.asarray(img.split()[-1])
    ys, xs = np.where(a > alpha_thresh)
    if len(xs) == 0:
        return Image.new("RGBA", (max_dim, max_dim), (0, 0, 0, 0))
    x0, y0 = int(xs.min()), int(ys.min())
    x1, y1 = int(xs.max()) + 1, int(ys.max()) + 1
    cropped = img.crop((x0, y0, x1, y1))
    # Cap largest side so runtime memory & decode stay lean while staying sharp on 2x DPR
    inner_max = max(16, max_dim - pad * 2)
    scale = min(1.0, inner_max / max(1, max(cropped.width, cropped.height)))
    nw = max(1, round(cropped.width * scale))
    nh = max(1, round(cropped.height * scale))
    if scale < 1.0:
        cropped = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (nw + pad * 2, nh + pad * 2), (0, 0, 0, 0))
    out.paste(cropped, (pad, pad), cropped)
    return out


def strip_stray_edge_specks(img: Image.Image) -> Image.Image:
    """Zero out tiny detached dust pixels while keeping all real spell effects/weapons."""
    arr = np.asarray(img).copy()
    alpha = arr[:, :, 3]
    # Use small-component cleanup only via 4-way border zeroing if a JPEG edge seam leaked
    h, w = alpha.shape
    if h > 6 and w > 6:
        # Remove faint 1px JPEG split seam artifact at extreme borders if alpha < 28
        for idx in (0, 1):
            mask = alpha[idx, :] < 32
            arr[idx, mask, 3] = 0
            mask = alpha[h - 1 - idx, :] < 32
            arr[h - 1 - idx, mask, 3] = 0
            mask = alpha[:, idx] < 32
            arr[mask, idx, 3] = 0
            mask = alpha[:, w - 1 - idx] < 32
            arr[mask, w - 1 - idx, 3] = 0
    return Image.fromarray(arr, mode="RGBA")


def draw_checker(canvas: Image.Image, x: int, y: int, w: int, h: int, c1: tuple[int, int, int], c2: tuple[int, int, int]) -> None:
    d = ImageDraw.Draw(canvas)
    sz = 12
    for yy in range(y, y + h, sz):
        for xx in range(x, x + w, sz):
            col = c1 if ((xx - x) // sz + (yy - y) // sz) % 2 == 0 else c2
            d.rectangle([xx, yy, min(xx + sz, x + w), min(yy + sz, y + h)], fill=col)


def main() -> None:
    total = 0
    rows_for_preview: list[tuple[str, list[tuple[str, Image.Image]]]] = []

    for out_id, stem, cols, rows, poses, max_dim in SHEETS:
        sheet_path = locate_sheet(stem)
        sheet = Image.open(sheet_path).convert("RGB")
        print(f"[{out_id}] {sheet_path.name} ({sheet.width}x{sheet.height}) -> {cols}x{rows}")
        out_dir = OUT_ROOT / out_id
        out_dir.mkdir(parents=True, exist_ok=True)
        cw = sheet.width / cols
        ch = sheet.height / rows

        row_items: list[tuple[str, Image.Image]] = []
        for idx, pose in enumerate(poses):
            c = idx % cols
            r = idx // cols
            # Inset 2px off cell seam so neighbor stroke never bleeds in
            x0 = max(0, round(c * cw) + 2)
            y0 = max(0, round(r * ch) + 2)
            x1 = min(sheet.width, round((c + 1) * cw) - 2)
            y1 = min(sheet.height, round((r + 1) * ch) - 2)
            cell = sheet.crop((x0, y0, x1, y1))

            # Border-seeded flood fill + soft edge matting (preserves interior whites!)
            rgba = remove_bg_with_feather(cell, tol=28.0, max_chroma=22.0, soft_band_tol=72.0)
            rgba = strip_stray_edge_specks(rgba)
            final = tight_crop_pad(rgba, max_dim=max_dim, pad=8)

            out_path = out_dir / f"{pose}.png"
            final.save(out_path, optimize=True)
            opaque = int((np.asarray(final.split()[-1]) > 128).sum())
            area = final.width * final.height
            fill_pct = opaque / max(1, area) * 100
            print(f"  {pose:12s} {final.width:3d}x{final.height:3d}  opaque={opaque:6d} ({fill_pct:4.1f}%)")
            row_items.append((pose, final))
            total += 1

        rows_for_preview.append((out_id, row_items))

    # Build compact visual verification sheet (dark teal + green checkers to catch any white halo or hollow robe!)
    cell_w, cell_h = 152, 152
    left_label_w = 210
    max_cols = 6
    pw = left_label_w + max_cols * (cell_w + 6) + 16
    ph = len(rows_for_preview) * (cell_h + 22) + 20
    prev = Image.new("RGB", (pw, ph), (26, 20, 32))
    draw = ImageDraw.Draw(prev)

    for r_idx, (out_id, items) in enumerate(rows_for_preview):
        ry = 12 + r_idx * (cell_h + 22)
        draw.text((10, ry + 64), out_id, fill=(254, 240, 138))
        c1, c2 = ((46, 76, 52), (62, 98, 68)) if out_id.startswith("phoebe") else ((62, 38, 52), (82, 52, 70)) if out_id.startswith("phrolova") else ((38, 48, 72), (52, 66, 98))
        for c_idx, (pose, im) in enumerate(items):
            tx = left_label_w + c_idx * (cell_w + 6)
            draw_checker(prev, tx, ry, cell_w, cell_h, c1, c2)
            sc = min((cell_w - 8) / max(1, im.width), (cell_h - 8) / max(1, im.height))
            tw, th = max(1, round(im.width * sc)), max(1, round(im.height * sc))
            thumb = im.resize((tw, th), Image.Resampling.LANCZOS)
            prev.paste(thumb, (tx + (cell_w - tw) // 2, ry + (cell_h - th) // 2), thumb)
            draw.text((tx + 4, ry + cell_h + 2), pose, fill=(226, 232, 240))

    prev.save(PREVIEW_OUT)
    print(f"\nDONE! Sliced {total} transparent PNGs -> {OUT_ROOT}")
    print(f"Preview contact sheet -> {PREVIEW_OUT}")


if __name__ == "__main__":
    main()

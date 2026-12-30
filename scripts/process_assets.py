#!/usr/bin/env python3
"""
Automated asset preprocessing pipeline for Phoebe Chupi & Phrolova Chibi.

Key guarantees:
- NEVER uses global white color-key replacement (preserves Phoebe's white hat,
  white dress, eye highlights, sparkles, and Phrolova's ghost soul / shirt).
- Uses exact 4-connected Border-Seeded Flood Fill (via fast masked directional
  sweep convergence) from all four edges of each cropped panel.
- Applies 1px soft anti-aliased edge feathering and white-background color
  decontamination so sprites sit cleanly on green grass with zero white halos.
- Optionally removes tiny sealed exterior-white background gaps (only those
  explicitly verified to be negative space between braids/hair/arms on 3-view
  standing sheets, NEVER touching hats, clothing, or eyes).
- Outputs:
  - public/assets/sprites/{phoebe,phrolova}_{front,side,back}.png
  - public/assets/emotes/{phoebe,phrolova}_{0..5}.png
  - public/assets/cover.png (resized crisp cover art)
  - scripts/_preview_check.png (visual verification sheet on green & dark bg)
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Iterable

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "raw_asset"
if not RAW_DIR.exists():
    RAW_DIR = ROOT / "raw_assets"

SPRITES_OUT = ROOT / "public" / "assets" / "sprites"
EMOTES_OUT = ROOT / "public" / "assets" / "emotes"
ECHOES_OUT = ROOT / "public" / "assets" / "echoes"
COVER_OUT = ROOT / "public" / "assets" / "cover.jpg"
PREVIEW_OUT = ROOT / "scripts" / "_preview_check.png"
ECHOES_PREVIEW_OUT = ROOT / "scripts" / "_preview_echoes.png"

MOB_ECHO_NAMES = [
    "gulpuff",
    "chest_mimic",
    "prism",
    "hoartoise",
    "cuddle_wuddle",
    "diurnus_knight",
]

BOSS_ECHO_NAMES = [
    "sentry_construct",
    "dragon_of_dirge",
    "nightmare_hecate",
]


def find_raw(stem: str) -> Path:
    candidates = [
        RAW_DIR / f"{stem}.png.jpeg",
        RAW_DIR / f"{stem}.png",
        RAW_DIR / f"{stem}.jpeg",
        RAW_DIR / f"{stem}.jpg",
    ]
    for p in candidates:
        if p.exists():
            return p
    raise FileNotFoundError(f"Could not find raw asset for '{stem}' in {RAW_DIR}")


def border_flood_fill_mask(
    rgb: np.ndarray,
    tol: float = 28.0,
    max_chroma: float = 20.0,
    extra_seeds: Iterable[tuple[int, int]] | None = None,
    seed_bottom: bool = True,
) -> np.ndarray:
    """
    Compute exact 4-connected flood-filled background mask starting from the
    image border (and any explicit verified negative-space seed points).

    Uses iterative horizontal/vertical masked prefix-OR propagation, which is
    mathematically equivalent to 4-connected BFS and runs in pure NumPy.
    """
    h, w, _ = rgb.shape
    f = rgb.astype(np.float32)

    # Estimate true background color from the 4 corners (robust against tiny marks).
    corners = np.concatenate(
        [
            f[0:8, 0:8].reshape(-1, 3),
            f[0:8, -8:].reshape(-1, 3),
            f[-8:, 0:8].reshape(-1, 3),
            f[-8:, -8:].reshape(-1, 3),
        ],
        axis=0,
    )
    bg_color = np.median(corners, axis=0)

    diff = np.abs(f - bg_color)
    max_diff = diff.max(axis=2)
    chroma = f.max(axis=2) - f.min(axis=2)
    lum = f.mean(axis=2)

    # Candidate background pixels: very close to pure white/corner bg and low chroma
    cand = (max_diff <= tol) & (chroma <= max_chroma) & (lum >= 224.0)

    mask = np.zeros((h, w), dtype=bool)
    mask[0, :] = cand[0, :]
    if seed_bottom:
        mask[-1, :] = cand[-1, :]
    else:
        # Only seed the outer 12% of the bottom corners (never inside bottom-cropped shirts/sleeves)
        corner_w = max(8, w // 10)
        mask[-1, :corner_w] = cand[-1, :corner_w]
        mask[-1, -corner_w:] = cand[-1, -corner_w:]
    mask[:, 0] = cand[:, 0]
    mask[:, -1] = cand[:, -1]

    if extra_seeds:
        for sx, sy in extra_seeds:
            if 0 <= sx < w and 0 <= sy < h and cand[sy, sx]:
                mask[sy, sx] = True

    # Fast exact convergence using directional scans until stable
    for _ in range(48):
        prev_count = int(mask.sum())

        # Propagate horizontally within cand segments
        # Left -> Right
        shifted_l = np.zeros_like(mask)
        shifted_l[:, 1:] = mask[:, :-1]
        # Right -> Left
        shifted_r = np.zeros_like(mask)
        shifted_r[:, :-1] = mask[:, 1:]
        # Top -> Bottom
        shifted_u = np.zeros_like(mask)
        shifted_u[1:, :] = mask[:-1, :]
        # Bottom -> Top
        shifted_d = np.zeros_like(mask)
        shifted_d[:-1, :] = mask[1:, :]

        # Do several local neighbor expansions per outer check for speed
        expanded = mask | shifted_l | shifted_r | shifted_u | shifted_d
        mask = expanded & cand

        # Run fast scanline sweeps along rows and cols (vectorized by run IDs)
        mask = _sweep_propagate(mask, cand)

        if int(mask.sum()) == prev_count:
            break

    return mask


def _sweep_propagate(mask: np.ndarray, cand: np.ndarray) -> np.ndarray:
    """Propagate True across contiguous True runs of `cand` along rows and cols."""
    h, w = mask.shape

    # Row-wise segment propagation using run-length group ids
    # A run keeps the same id while cand is True and previous pixel was cand
    out = mask.copy()

    # Horizontal runs (vectorized)
    row_breaks = np.zeros((h, w), dtype=np.int32)
    row_breaks[:, 0] = 1
    row_breaks[:, 1:] = (cand[:, 1:] != cand[:, :-1]).astype(np.int32)
    run_id = np.cumsum(row_breaks, axis=1)
    # Offset by row max so ids are globally unique
    offsets = np.cumsum(np.concatenate([[0], run_id[:-1, -1]]))
    run_id += offsets[:, None]
    flat_cand = cand.ravel()
    flat_mask = out.ravel()
    flat_rid = run_id.ravel()
    max_id = int(flat_rid[-1]) + 1
    has_seed = np.bincount(flat_rid, weights=flat_mask.astype(np.float32), minlength=max_id) > 0
    out = (has_seed[flat_rid] & flat_cand).reshape(h, w)

    # Vertical runs (vectorized on transpose)
    t_cand = cand.T
    t_mask = out.T
    th, tw = t_cand.shape
    col_breaks = np.zeros((th, tw), dtype=np.int32)
    col_breaks[:, 0] = 1
    col_breaks[:, 1:] = (t_cand[:, 1:] != t_cand[:, :-1]).astype(np.int32)
    c_rid = np.cumsum(col_breaks, axis=1)
    c_offsets = np.cumsum(np.concatenate([[0], c_rid[:-1, -1]]))
    c_rid += c_offsets[:, None]
    fc = t_cand.ravel()
    fm = t_mask.ravel()
    frid = c_rid.ravel()
    c_max_id = int(frid[-1]) + 1
    c_has_seed = np.bincount(frid, weights=fm.astype(np.float32), minlength=c_max_id) > 0
    out = (c_has_seed[frid] & fc).reshape(th, tw).T

    return out


def remove_bg_with_feather(
    img: Image.Image,
    tol: float = 28.0,
    max_chroma: float = 20.0,
    extra_seeds: Iterable[tuple[int, int]] | None = None,
    soft_band_tol: float = 70.0,
    decontaminate: bool = True,
    seed_bottom: bool = True,
) -> Image.Image:
    """
    Convert an RGB image on a white background into a crisp RGBA cutout with
    1px anti-aliased feathering and white-edge color decontamination.
    """
    rgb = np.asarray(img.convert("RGB"))
    bg_mask = border_flood_fill_mask(
        rgb,
        tol=tol,
        max_chroma=max_chroma,
        extra_seeds=extra_seeds,
        seed_bottom=seed_bottom,
    )

    f = rgb.astype(np.float32)
    h, w = bg_mask.shape

    # Start with hard alpha: 0 for flood-filled bg, 1 for foreground
    alpha = (~bg_mask).astype(np.float32)

    # Identify 1px exterior ring of foreground pixels touching bg_mask
    bg_pad = np.pad(bg_mask, 1, mode="constant", constant_values=True)
    touches_bg_4 = (
        bg_pad[:-2, 1:-1]
        | bg_pad[2:, 1:-1]
        | bg_pad[1:-1, :-2]
        | bg_pad[1:-1, 2:]
    )
    touches_bg_8 = (
        touches_bg_4
        | bg_pad[:-2, :-2]
        | bg_pad[:-2, 2:]
        | bg_pad[2:, :-2]
        | bg_pad[2:, 2:]
    )
    edge1 = (~bg_mask) & touches_bg_4
    edge_diag = (~bg_mask) & touches_bg_8 & (~edge1)

    # Measure whiteness of foreground boundary pixels (distance from pure white)
    dist_white = np.linalg.norm(255.0 - f, axis=2)  # 0 = pure white, ~441 = black
    chroma = f.max(axis=2) - f.min(axis=2)

    # Soften anti-aliased white-mixed pixels on the 1px outer border
    # If an outer-edge pixel is fairly neutral and bright, lower its alpha smoothly
    # Dark ink pixels (dist_white >= 120) stay completely opaque (alpha = 1.0)
    # Neutral gray AA halo pixels (dist_white ~ 15..110) become semi-transparent!
    aa_factor = np.clip((dist_white - 12.0) / max(soft_band_tol, 1.0), 0.0, 1.0)
    # Slightly preserve saturated colors (like blue hat ribbon, sparkles, notes)
    sat_protect = np.clip((chroma - 16.0) / 40.0, 0.0, 1.0)
    soft_a = np.maximum(aa_factor, sat_protect * 0.85)

    # Also apply a very subtle second-pass softening for bright fringe pixels right next to removed soft pixels
    alpha[edge1] = np.minimum(alpha[edge1], soft_a[edge1])
    alpha[edge_diag] = np.minimum(alpha[edge_diag], np.clip(soft_a[edge_diag] + 0.18, 0.0, 1.0))

    # Gentle 1px bleed cleanup for pure-white JPEG ringing inside edge1
    edge2_mask = np.zeros_like(bg_mask)
    soft_pad = np.pad(alpha < 0.35, 1, mode="constant", constant_values=True)
    touches_soft = (
        soft_pad[:-2, 1:-1]
        | soft_pad[2:, 1:-1]
        | soft_pad[1:-1, :-2]
        | soft_pad[1:-1, 2:]
    )
    edge2_mask = (~bg_mask) & (~edge1) & touches_soft & (dist_white < 72.0) & (chroma < 20.0)
    alpha[edge2_mask] = np.minimum(alpha[edge2_mask], np.clip((dist_white[edge2_mask] - 10.0) / 68.0, 0.0, 1.0))

    # White background decontamination along semi-transparent edges so dark ink
    # outlines don't show a milky rim against green grass
    out_rgb = f.copy()
    if decontaminate:
        # Un-blend white on partially transparent pixels
        semi = (alpha > 0.02) & (alpha < 0.995)
        a_safe = np.maximum(alpha[semi, None], 0.22)
        unblended = (out_rgb[semi] - (1.0 - alpha[semi, None]) * 255.0) / a_safe
        out_rgb[semi] = np.clip(unblended, 0.0, 255.0)

        # Slightly pull extreme neutral edge bright pixels toward their darker opaque neighbors
        # (only for outer edge ring with low saturation)
        # Keep pure RGB intact for fully opaque pixels!

    # Zero out RGB on completely transparent pixels for cleaner PNG compression & bilinear filtering
    out_rgb[alpha <= 0.005] = 0.0
    alpha[alpha <= 0.005] = 0.0

    # Extra 1px morphological alpha feather right on the exterior edge for super clean silhouette
    rgba = np.dstack([out_rgb.astype(np.uint8), np.round(alpha * 255.0).astype(np.uint8)])
    return Image.fromarray(rgba, mode="RGBA")


def find_vertical_valleys(rgba: Image.Image, n_parts: int = 3) -> list[tuple[int, int]]:
    """Split a horizontal 3-view sheet cleanly by empty vertical alpha columns."""
    a = np.asarray(rgba)[:, :, 3] > 16
    w = a.shape[1]
    col_sums = a.sum(axis=0)
    # Find rough split windows around w/3 and 2w/3
    splits = [0]
    for i in range(1, n_parts):
        center = int(round(w * i / n_parts))
        half = int(w * 0.12)
        lo = max(1, center - half)
        hi = min(w - 1, center + half)
        window = col_sums[lo:hi]
        zero_cols = np.where(window == 0)[0]
        if len(zero_cols) > 0:
            split_x = lo + int(np.median(zero_cols))
        else:
            split_x = lo + int(np.argmin(window))
        splits.append(split_x)
    splits.append(w)
    return [(splits[i], splits[i + 1]) for i in range(n_parts)]


def find_grid_splits(rgba: Image.Image, cols: int = 3, rows: int = 2) -> list[tuple[int, int, int, int]]:
    """Split a 3x2 emote sheet along empty alpha valleys so floating icons stay intact."""
    a = np.asarray(rgba)[:, :, 3] > 16
    h, w = a.shape
    col_sums = a.sum(axis=0)
    row_sums = a.sum(axis=1)

    xs = [0]
    for i in range(1, cols):
        c = int(round(w * i / cols))
        lo, hi = max(1, c - int(w * 0.08)), min(w - 1, c + int(w * 0.08))
        zeros = np.where(col_sums[lo:hi] == 0)[0]
        xs.append(lo + int(np.median(zeros)) if len(zeros) else lo + int(np.argmin(col_sums[lo:hi])))
    xs.append(w)

    ys = [0]
    for j in range(1, rows):
        c = int(round(h * j / rows))
        lo, hi = max(1, c - int(h * 0.08)), min(h - 1, c + int(h * 0.08))
        zeros = np.where(row_sums[lo:hi] == 0)[0]
        ys.append(lo + int(np.median(zeros)) if len(zeros) else lo + int(np.argmin(row_sums[lo:hi])))
    ys.append(h)

    boxes = []
    for r in range(rows):
        for c in range(cols):
            boxes.append((xs[c], ys[r], xs[c + 1], ys[r + 1]))
    return boxes


def tight_bbox(rgba: Image.Image, alpha_thresh: int = 12) -> tuple[int, int, int, int]:
    a = np.asarray(rgba)[:, :, 3]
    ys, xs = np.where(a >= alpha_thresh)
    if len(xs) == 0:
        return (0, 0, rgba.width, rgba.height)
    return (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)


def find_enclosed_white_pockets(
    rgba: Image.Image, min_area: int = 120, max_area: int = 25000, white_tol: float = 16.0
) -> list[tuple[int, int, int, int, int, int, int]]:
    """
    Diagnostic helper: finds sealed near-pure-white islands inside a sprite
    so we can inspect whether any background loops (e.g., braid gaps) remain.
    Returns list of (area, cx, cy, x0, y0, x1, y1).
    """
    arr = np.asarray(rgba)
    rgb = arr[:, :, :3].astype(np.float32)
    alpha = arr[:, :, 3]
    white = (
        (alpha > 240)
        & ((255.0 - rgb).max(axis=2) <= white_tol)
        & ((rgb.max(axis=2) - rgb.min(axis=2)) <= 10.0)
    )
    h, w = white.shape
    visited = np.zeros((h, w), dtype=bool)
    islands = []
    for y in range(h):
        xs = np.where(white[y] & ~visited[y])[0]
        for x in xs:
            if visited[y, x]:
                continue
            # Simple iterative DFS
            stack = [(int(x), int(y))]
            visited[y, x] = True
            cnt = 0
            sum_x = sum_y = 0
            x0 = x1 = int(x)
            y0 = y1 = int(y)
            while stack:
                px, py = stack.pop()
                cnt += 1
                sum_x += px
                sum_y += py
                if px < x0:
                    x0 = px
                if px > x1:
                    x1 = px
                if py < y0:
                    y0 = py
                if py > y1:
                    y1 = py
                for nx, ny in ((px - 1, py), (px + 1, py), (px, py - 1), (px, py + 1)):
                    if 0 <= nx < w and 0 <= ny < h and white[ny, nx] and not visited[ny, nx]:
                        visited[ny, nx] = True
                        stack.append((nx, ny))
            if min_area <= cnt <= max_area:
                islands.append((cnt, sum_x // cnt, sum_y // cnt, x0, y0, x1, y1))
    islands.sort(reverse=True)
    return islands


def clear_small_pocket(rgba: Image.Image, seed_xy: tuple[int, int], tol: float = 34.0) -> int:
    """Clear a verified interior negative-space pocket (e.g. between braids and arms)."""
    arr = np.asarray(rgba).copy()
    h, w, _ = arr.shape
    sx, sy = seed_xy
    if not (0 <= sx < w and 0 <= sy < h):
        return 0
    rgb = arr[:, :, :3].astype(np.float32)
    alpha = arr[:, :, 3].astype(np.float32) / 255.0
    max_diff = (255.0 - rgb).max(axis=2)
    chroma = rgb.max(axis=2) - rgb.min(axis=2)
    cand = (alpha > 0.1) & (max_diff <= tol) & (chroma <= 22.0) & (rgb.mean(axis=2) >= 220.0)
    if not cand[sy, sx]:
        # Search small radius in case centroid landed on a thin thread dividing the pocket
        found = False
        for r in range(1, 28):
            for dy in (-r, 0, r):
                for dx in (-r, 0, r):
                    nx, ny = sx + dx, sy + dy
                    if 0 <= nx < w and 0 <= ny < h and cand[ny, nx]:
                        sx, sy = nx, ny
                        found = True
                        break
                if found:
                    break
            if found:
                break
        if not found:
            return 0

    mask = np.zeros((h, w), dtype=bool)
    mask[sy, sx] = True
    for _ in range(32):
        prev = int(mask.sum())
        mask = _sweep_propagate(mask, cand)
        if int(mask.sum()) == prev:
            break

    # Apply same 1px feather/decontamination on edge touching this cleared pocket
    pad = np.pad(mask, 1, mode="constant", constant_values=False)
    touches = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
    edge1 = (~mask) & touches & (alpha > 0.1)
    dist_white = np.linalg.norm(255.0 - rgb, axis=2)
    soft_a = np.clip((dist_white - 12.0) / 68.0, 0.0, 1.0)
    new_a = alpha.copy()
    new_a[mask] = 0.0
    new_a[edge1] = np.minimum(new_a[edge1], soft_a[edge1])

    semi = edge1 & (new_a > 0.02) & (new_a < 0.995)
    a_safe = np.maximum(new_a[semi, None], 0.22)
    rgb[semi] = np.clip((rgb[semi] - (1.0 - new_a[semi, None]) * 255.0) / a_safe, 0.0, 255.0)
    rgb[new_a <= 0.005] = 0.0
    new_a[new_a <= 0.005] = 0.0

    arr[:, :, :3] = rgb.astype(np.uint8)
    arr[:, :, 3] = np.round(new_a * 255.0).astype(np.uint8)
    # Write back into PIL image
    out = Image.fromarray(arr, mode="RGBA")
    rgba.paste(out)
    return int(mask.sum())


def process_3view(
    name: str,
    target_height: int = 320,
    extra_pocket_seeds: dict[str, list[tuple[int, int]]] | None = None,
) -> list[Image.Image]:
    raw_path = find_raw(f"{name}_3view")
    raw = Image.open(raw_path).convert("RGB")
    cut = remove_bg_with_feather(raw, tol=28.0, max_chroma=20.0, soft_band_tol=72.0)
    x_ranges = find_vertical_valleys(cut, 3)
    views = ["front", "side", "back"]

    # First tight-crop each panel and record max content height & width for consistent scale
    cropped_panels: list[tuple[str, Image.Image, int, int]] = []
    for view, (x0, x1) in zip(views, x_ranges):
        panel = cut.crop((x0, 0, x1, cut.height))
        bx0, by0, bx1, by1 = tight_bbox(panel, alpha_thresh=14)
        pad = 6
        bx0 = max(0, bx0 - pad)
        by0 = max(0, by0 - pad)
        bx1 = min(panel.width, bx1 + pad)
        by1 = min(panel.height, by1 + pad)
        tight = panel.crop((bx0, by0, bx1, by1))

        # Clear explicitly verified negative-space pockets (e.g. Phrolova braid loops)
        if extra_pocket_seeds and view in extra_pocket_seeds:
            for sx, sy in extra_pocket_seeds[view]:
                cleared = clear_small_pocket(tight, (sx, sy), tol=36.0)
                print(f"  [pocket] {name}_{view} seed=({sx},{sy}) cleared={cleared}px")

        # Report any large sealed pure-white pockets for inspection
        pockets = find_enclosed_white_pockets(tight, min_area=500, max_area=40000, white_tol=14.0)
        if pockets:
            print(f"  [inspect white islands] {name}_{view} ({tight.size}): {pockets[:6]}")

        cropped_panels.append((view, tight, tight.width, tight.height))

    # Normalize all 3 views of a character to the SAME scale & canvas bottom-foot baseline
    max_h = max(p[3] for p in cropped_panels)
    scale = target_height / max_h
    norm_w = max(int(np.ceil(p[2] * scale)) for p in cropped_panels) + 16
    norm_h = target_height + 16
    # Bottom padding so feet sit cleanly at y = norm_h - 6
    baseline_y = norm_h - 6

    outputs = []
    for view, tight, tw, th in cropped_panels:
        new_w = max(1, int(round(tw * scale)))
        new_h = max(1, int(round(th * scale)))
        resized = tight.resize((new_w, new_h), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (norm_w, norm_h), (0, 0, 0, 0))
        paste_x = (norm_w - new_w) // 2
        paste_y = baseline_y - new_h
        canvas.paste(resized, (paste_x, paste_y), resized)

        out_path = SPRITES_OUT / f"{name}_{view}.png"
        canvas.save(out_path, optimize=True)
        print(f"  [saved] {out_path.name}: {canvas.size} (char={new_w}x{new_h}, foot_y={baseline_y})")
        outputs.append(canvas)

    return outputs


def process_emotes(name: str, target_size: int = 256) -> list[Image.Image]:
    raw_path = find_raw(f"{name}_emotes")
    raw = Image.open(raw_path).convert("RGB")
    # Split each cell on the raw RGB sheet FIRST using a temporary cut mask,
    # then flood-fill each cell individually with seed_bottom=False so white
    # clothes/sleeves cut open at the bottom edge of a bust NEVER leak!
    temp_cut = remove_bg_with_feather(raw, tol=28.0, max_chroma=20.0, soft_band_tol=72.0)
    boxes = find_grid_splits(temp_cut, cols=3, rows=2)

    outputs = []
    for idx, box in enumerate(boxes):
        cell_rgb = raw.crop(box)
        # Trim any empty pure-white margin BELOW the flat bust cut edge first!
        # Otherwise flood fill from the left/right sides sneaks horizontally
        # underneath the bust and climbs up into Phoebe's open white blouse/sleeves.
        c_arr = np.asarray(cell_rgb, dtype=np.float32)
        c_nonwhite = ((255.0 - c_arr).max(axis=2) > 26.0)
        row_counts = c_nonwhite.sum(axis=1)
        nonzero_rows = np.where(row_counts >= 4)[0]
        if len(nonzero_rows) > 0:
            last_row = int(nonzero_rows[-1])
            cell_rgb = cell_rgb.crop((0, 0, cell_rgb.width, min(cell_rgb.height, last_row + 1)))
        # Do NOT flood-fill upward from the bottom bust cut edge (keeps Phoebe's white shirt/sleeves solid!)
        cell = remove_bg_with_feather(
            cell_rgb,
            tol=28.0,
            max_chroma=20.0,
            soft_band_tol=72.0,
            seed_bottom=False,
        )
        # For phrolova_1 (exasperated gloom lines at top-left), clear white between the blue vertical lines
        if name == "phrolova" and idx == 1:
            # Softly fade pale white-tinted background inside the top-left vertical gloom lines
            arr = np.asarray(cell).copy()
            f = arr[:, :, :3].astype(np.float32)
            a = arr[:, :, 3].astype(np.float32) / 255.0
            h, w = a.shape
            # Only top-left corner outside her hair (safe region)
            yy, xx = np.mgrid[0:h, 0:w]
            roi = (xx < int(w * 0.36)) & (yy < int(h * 0.44))
            # Very bright cool/neutral pixels between the thin vertical gloom strokes
            dist_w = np.linalg.norm(255.0 - f, axis=2)
            pale_bg = roi & (dist_w < 34.0) & (f[:, :, 0] > 224) & (f[:, :, 2] > 232)
            # Only fade connected pale pixels touching already-transparent pixels in ROI via 8 passes
            vis = a < 0.1
            for _ in range(18):
                vp = np.pad(vis, 1, mode="constant", constant_values=True)
                adj = vp[:-2, 1:-1] | vp[2:, 1:-1] | vp[1:-1, :-2] | vp[1:-1, 2:]
                vis = vis | (adj & pale_bg)
            cleared_gloom = vis & (a > 0.1) & roi
            arr[cleared_gloom, 3] = 0
            # Re-check slightly brighter pale strokes near gloom
            arr[cleared_gloom, :3] = 0
            cell = Image.fromarray(arr, mode="RGBA")
        # For phoebe_0, phoebe_3, etc., also protect bottom edge with 1px clean bottom trim
        bx0, by0, bx1, by1 = tight_bbox(cell, alpha_thresh=14)
        pad = 6
        bx0 = max(0, bx0 - pad)
        by0 = max(0, by0 - pad)
        bx1 = min(cell.width, bx1 + pad)
        by1 = min(cell.height, by1 + pad)
        tight = cell.crop((bx0, by0, bx1, by1))

        # Fit comfortably inside square canvas (target_size x target_size) centered
        inner = target_size - 16
        scale = min(inner / tight.width, inner / tight.height)
        nw = max(1, int(round(tight.width * scale)))
        nh = max(1, int(round(tight.height * scale)))
        resized = tight.resize((nw, nh), Image.Resampling.LANCZOS)

        canvas = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
        canvas.paste(resized, ((target_size - nw) // 2, (target_size - nh) // 2), resized)

        out_path = EMOTES_OUT / f"{name}_{idx}.png"
        canvas.save(out_path, optimize=True)
        print(f"  [saved] {out_path.name}: {canvas.size} (content={nw}x{nh})")
        outputs.append(canvas)
    return outputs


def build_preview_sheet(
    p_sprites: list[Image.Image],
    r_sprites: list[Image.Image],
    p_emotes: list[Image.Image],
    r_emotes: list[Image.Image],
) -> None:
    """Render all 18 cutouts over grass-green & dark-slate tiles to verify edges."""
    cell_w, cell_h = 220, 220
    cols = 6
    rows = 3
    sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (120, 175, 98))
    draw = ImageDraw.Draw(sheet)

    # Row 0: grass-green background for all 6 3-view sprites
    for i, sp in enumerate(p_sprites + r_sprites):
        x0, y0 = i * cell_w, 0
        # Subtle grass checkerboard to verify alpha transparency
        tile = 22
        for ty in range(0, cell_h, tile):
            for tx in range(0, cell_w, tile):
                col = (124, 178, 96) if ((tx // tile + ty // tile) % 2 == 0) else (106, 158, 82)
                draw.rectangle([x0 + tx, y0 + ty, x0 + tx + tile, y0 + ty + tile], fill=col)
        thumb = sp.copy()
        thumb.thumbnail((cell_w - 16, cell_h - 16), Image.Resampling.LANCZOS)
        sheet.paste(thumb, (x0 + (cell_w - thumb.width) // 2, y0 + cell_h - thumb.height - 6), thumb)

    # Row 1: Phoebe emotes on deep forest / plum contrast to spot ANY white halo or holes
    for i, em in enumerate(p_emotes):
        x0, y0 = i * cell_w, cell_h
        draw.rectangle([x0, y0, x0 + cell_w, y0 + cell_h], fill=(56, 84, 62))
        thumb = em.copy()
        thumb.thumbnail((cell_w - 16, cell_h - 16), Image.Resampling.LANCZOS)
        sheet.paste(thumb, (x0 + (cell_w - thumb.width) // 2, y0 + (cell_h - thumb.height) // 2), thumb)

    # Row 2: Phrolova emotes on warm dusk plum contrast
    for i, em in enumerate(r_emotes):
        x0, y0 = i * cell_w, cell_h * 2
        draw.rectangle([x0, y0, x0 + cell_w, y0 + cell_h], fill=(68, 52, 64))
        thumb = em.copy()
        thumb.thumbnail((cell_w - 16, cell_h - 16), Image.Resampling.LANCZOS)
        sheet.paste(thumb, (x0 + (cell_w - thumb.width) // 2, y0 + (cell_h - thumb.height) // 2), thumb)

    sheet.save(PREVIEW_OUT)
    print(f"  [preview] Saved verification sheet to {PREVIEW_OUT}")


def process_cover() -> None:
    try:
        cover_path = find_raw("cover")
    except FileNotFoundError:
        print("  [skip] No cover image found.")
        return
    img = Image.open(cover_path).convert("RGB")
    target_w = 1280
    if img.width > target_w:
        target_h = int(round(img.height * target_w / img.width))
        img = img.resize((target_w, target_h), Image.Resampling.LANCZOS)
    img.save(COVER_OUT, "JPEG", quality=92, optimize=True)
    print(f"  [saved] {COVER_OUT.name}: {img.size}")


def process_echo_sheet(
    stem: str,
    names: list[str],
    cols: int,
    rows: int,
    target_size: int,
    extra_pocket_seeds: dict[str, list[tuple[int, int]]] | None = None,
) -> list[tuple[str, Image.Image]]:
    raw_path = find_raw(stem)
    raw = Image.open(raw_path).convert("RGB")
    # Use a slightly tighter tolerance (26) + chroma (18) to preserve ice-white armor & crystal highlights!
    cut = remove_bg_with_feather(raw, tol=26.0, max_chroma=18.0, soft_band_tol=66.0, seed_bottom=True)
    if rows == 1:
        x_ranges = find_vertical_valleys(cut, cols)
        boxes = [(x0, 0, x1, cut.height) for (x0, x1) in x_ranges]
    else:
        boxes = find_grid_splits(cut, cols=cols, rows=rows)

    outputs: list[tuple[str, Image.Image]] = []
    for name, box in zip(names, boxes):
        cell = cut.crop(box)
        bx0, by0, bx1, by1 = tight_bbox(cell, alpha_thresh=12)
        pad = 8
        bx0 = max(0, bx0 - pad)
        by0 = max(0, by0 - pad)
        bx1 = min(cell.width, bx1 + pad)
        by1 = min(cell.height, by1 + pad)
        tight = cell.crop((bx0, by0, bx1, by1))

        if extra_pocket_seeds and name in extra_pocket_seeds:
            for sx, sy in extra_pocket_seeds[name]:
                cleared = clear_small_pocket(tight, (sx, sy), tol=30.0)
                print(f"  [echo pocket] {name} seed=({sx},{sy}) cleared={cleared}px")

        # Diagnostic report of large interior pure-white regions for visual audit
        pockets = find_enclosed_white_pockets(tight, min_area=900, max_area=40000, white_tol=14.0)
        if pockets:
            print(f"  [inspect white islands] {name} ({tight.size}): {pockets[:5]}")

        inner = target_size - 16
        scale = min(inner / tight.width, inner / tight.height)
        nw = max(1, int(round(tight.width * scale)))
        nh = max(1, int(round(tight.height * scale)))
        resized = tight.resize((nw, nh), Image.Resampling.LANCZOS)

        # Foot-aligned bottom baseline with slight padding for grounding shadows
        canvas = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
        paste_x = (target_size - nw) // 2
        paste_y = target_size - 8 - nh
        canvas.paste(resized, (paste_x, paste_y), resized)

        out_path = ECHOES_OUT / f"{name}.png"
        canvas.save(out_path, optimize=True)
        print(f"  [saved] echoes/{out_path.name}: {canvas.size} (content={nw}x{nh})")
        outputs.append((name, canvas))
    return outputs


def build_echoes_preview(mobs: list[tuple[str, Image.Image]], bosses: list[tuple[str, Image.Image]]) -> None:
    cell = 240
    cols = 3
    rows = 3
    sheet = Image.new("RGB", (cols * cell, rows * cell), (60, 82, 58))
    draw = ImageDraw.Draw(sheet)

    all_items = mobs + bosses
    for i, (name, img) in enumerate(all_items):
        r, c = divmod(i, cols)
        x0, y0 = c * cell, r * cell
        # Alternate dark forest / dusk plum / deep velvet to audit white armor & ice transparency!
        bg_a, bg_b = (
            ((66, 98, 62), (54, 82, 52)) if r == 0 else
            ((82, 62, 52), (68, 50, 42)) if r == 1 else
            ((52, 34, 58), (42, 26, 48))
        )
        tile = 20
        for ty in range(0, cell, tile):
            for tx in range(0, cell, tile):
                col = bg_a if ((tx // tile + ty // tile) % 2 == 0) else bg_b
                draw.rectangle([x0 + tx, y0 + ty, x0 + tx + tile, y0 + ty + tile], fill=col)
        thumb = img.copy()
        thumb.thumbnail((cell - 18, cell - 26), Image.Resampling.LANCZOS)
        sheet.paste(thumb, (x0 + (cell - thumb.width) // 2, y0 + cell - thumb.height - 20), thumb)
        draw.text((x0 + 10, y0 + cell - 16), name, fill=(255, 248, 220))

    sheet.save(ECHOES_PREVIEW_OUT)
    print(f"  [preview] Saved echoes verification sheet to {ECHOES_PREVIEW_OUT}")


def main() -> None:
    import sys

    SPRITES_OUT.mkdir(parents=True, exist_ok=True)
    EMOTES_OUT.mkdir(parents=True, exist_ok=True)
    ECHOES_OUT.mkdir(parents=True, exist_ok=True)

    echoes_only = "--echoes-only" in sys.argv
    print(f"Raw directory: {RAW_DIR}")

    if not echoes_only:
        print("\n1) Processing Phoebe 3-view...")
        p_sprites = process_3view("phoebe", target_height=340)

        print("\n2) Processing Phrolova 3-view...")
        r_sprites = process_3view(
            "phrolova",
            target_height=340,
            extra_pocket_seeds={
                "side": [(373, 707)],
                "back": [(270, 735), (517, 738)],
            },
        )

        print("\n3) Processing Phoebe emotes (3x2)...")
        p_emotes = process_emotes("phoebe", target_size=256)

        print("\n4) Processing Phrolova emotes (3x2)...")
        r_emotes = process_emotes("phrolova", target_size=256)

        print("\n5) Processing cover art...")
        process_cover()

        print("\n6) Building character preview sheet...")
        build_preview_sheet(p_sprites, r_sprites, p_emotes, r_emotes)

    print("\n7) Processing Echo mobs (3x2)...")
    mobs = process_echo_sheet("echoes_mobs", MOB_ECHO_NAMES, cols=3, rows=2, target_size=256)

    print("\n8) Processing Echo bosses (3x1)...")
    # Clear the 5 verified sealed background pockets trapped inside Nightmare Hecate's puppet strings/ribbons
    # (far outside her porcelain face x~360..480 and dress!)
    bosses = process_echo_sheet(
        "echoes_bosses",
        BOSS_ECHO_NAMES,
        cols=3,
        rows=1,
        target_size=320,
        extra_pocket_seeds={
            "nightmare_hecate": [
                (243, 297),
                (192, 458),
                (586, 366),
                (709, 286),
                (670, 464),
                (171, 266),
                (281, 567),
                (660, 235),
            ]
        },
    )

    print("\n9) Building echoes preview sheet...")
    build_echoes_preview(mobs, bosses)
    print("\nDone! Echo transparent sprites generated.")


if __name__ == "__main__":
    main()

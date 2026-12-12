#!/usr/bin/env python3
"""Faltwerk cave entrance art (art in code, I3) - two versions.

Run from the repo root:  python3 scripts/gen-cave-entrance.py

Writes public/textures/art/cave/
  cave_entrance_stone_front.png   upright card 1056x800 (stone portal in a rocky mound, torches, layered tunnel)
  cave_entrance_stone_floor.png   flat floor mat (flagstones) that leads into the tunnel
  cave_entrance_mine_front.png    upright card (timber mine shaft in red rock, lantern, rails, ore cart)
  cave_entrance_mine_floor.png    flat floor mat (gravel + sleepers + rails)
  cave_entrance.json              sizes + anchors
and docs/shots/2026-12-12-cave-entrance-preview.png (both versions on game sand).

Front cards: transparent outside the cut-out silhouette, anchor = bottom centre of the ground line (groundY).
Floor mats: lie flat on the ground in front of the card, the dark (top) end touches the tunnel.
"""
import importlib.util
import json
import math
import os
import random

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
spec = importlib.util.spec_from_file_location('gen', os.path.join(ROOT, 'scripts', 'gen-dungeon-sheet.py'))
gen = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gen)
Cv, sh, S = gen.Cv, gen.sh, gen.S

OUT = os.path.join(ROOT, 'public', 'textures', 'art', 'cave')
SHOT = os.path.join(ROOT, 'docs', 'shots')
os.makedirs(OUT, exist_ok=True)
os.makedirs(SHOT, exist_ok=True)

CW, CH, MG = 1024, 768, 16      # card design size + margin
GROUND = 740                    # ground line (design y)
CREAM = (240, 228, 196)


# ----------------------------------------------------------------------------------------------- finishing
def mottle(img, seed, strength=0.09):
    arr = np.asarray(img).astype(np.float32)
    h, w = arr.shape[:2]
    g = np.random.default_rng(seed)
    n = np.zeros((h, w), np.float32)
    for cell, amp in ((56, 1.0), (18, 0.6), (6, 0.35)):
        small = g.normal(0, 1, (h // cell + 2, w // cell + 2)).astype(np.float32)
        n += np.asarray(Image.fromarray(small, mode='F').resize((w, h), Image.BICUBIC)) * amp
    n /= n.std() + 1e-6
    arr[..., :3] = np.clip(arr[..., :3] * (1 + strength * n)[..., None], 0, 255)
    return Image.fromarray(arr.astype(np.uint8), 'RGBA')


def finish_big(cv, rim=3.5, seed=0, mott=0.09):
    body = cv.im.resize((cv.im.size[0] // S, cv.im.size[1] // S), Image.LANCZOS)
    a = body.getchannel('A')
    r = int(round(rim))
    dil = a.filter(ImageFilter.MaxFilter(2 * r + 1))
    out = Image.new('RGBA', body.size, (0, 0, 0, 0))
    m = ImageChops.offset(dil, 5, 9).filter(ImageFilter.GaussianBlur(7)).point(lambda v: int(v * 0.42))
    layer = Image.new('RGBA', body.size, (30, 18, 28, 255))
    layer.putalpha(m)
    out = Image.alpha_composite(out, layer)
    layer = Image.new('RGBA', body.size, CREAM + (255,))
    layer.putalpha(dil)
    out = Image.alpha_composite(out, layer)
    out = Image.alpha_composite(out, body)
    out = mottle(out, seed, mott)
    return gen.paper_noise(out, 0.05, seed)


def glow_screen(img, spots, mg=MG):
    """Warm light baked into the card (screen blend, only where the card has paper)."""
    arr = np.asarray(img).astype(np.float32) / 255
    h, w = arr.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    for (x, y, r, col, k) in spots:
        d = np.sqrt((xx - (x + mg)) ** 2 + ((yy - (y + mg)) * 1.1) ** 2) / r
        f = np.clip(1 - d, 0, 1) ** 1.7 * k
        c = np.array(col, np.float32) / 255
        for ch in range(3):
            base = arr[..., ch]
            arr[..., ch] = np.where(arr[..., 3] > 0.02, 1 - (1 - base) * (1 - f * c[ch]), base)
    return Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8), 'RGBA')


def cut_below(cv, y):
    cv.im.paste((0, 0, 0, 0), (0, int((y + cv.m) * S), cv.im.size[0], cv.im.size[1]))


# ----------------------------------------------------------------------------------------------- shared pieces
def boulder(cv, cx, cy, rx, ry, base, rng, n=10):
    pts = []
    for i in range(n):
        a = math.pi * 2 * i / n + rng.uniform(-0.12, 0.12)
        r = rng.uniform(0.86, 1.04)
        pts.append((cx + math.cos(a) * rx * r, cy + math.sin(a) * ry * r))
    cv.poly(pts, base)
    c = (cx, cy)
    cv.poly([c] + pts[n // 2: 3 * n // 4 + 2], sh(base, 1.2))          # lit upper-left facet
    cv.poly([c] + pts[0: n // 4 + 1], sh(base, 0.8))                    # shaded right facet
    cv.poly([c] + pts[n // 4: n // 2 + 1], sh(base, 0.9))               # underside
    cv.line([pts[3 * n // 4 - 1], (cx + rng.uniform(-rx * 0.2, rx * 0.2), cy + ry * 0.1), (cx + rx * 0.3, cy + ry * 0.55)], sh(base, 0.6), 2.4)
    for _ in range(6):
        sx, sy = cx + rng.uniform(-rx * 0.6, rx * 0.6), cy + rng.uniform(-ry * 0.6, ry * 0.6)
        cv.circ(sx, sy, rng.uniform(1.4, 3.2), sh(base, 0.78))
    cv.line(pts + [pts[0]], sh(base, 0.5), 2.2)
    return pts


def vine(cv, rng, x, y0, length, col, leaf):
    pts = [(x, y0)]
    for k in range(1, 7):
        pts.append((x + math.sin(k * 0.9 + rng.uniform(0, 3)) * 8, y0 + length * k / 6))
    cv.stroke_curve(pts, col, 4.4)
    for k in range(1, 7):
        px, py = pts[k]
        side = 1 if k % 2 else -1
        cv.ell(px + side * 3, py - 6, px + side * 19, py + 6, leaf)
        cv.ell(px + side * 5, py - 3, px + side * 14, py + 1, sh(leaf, 1.25))


def flowers(cv, rng, x0, x1, y, n, cols):
    for _ in range(n):
        x = rng.uniform(x0, x1)
        yy = y + rng.uniform(-10, 10)
        cv.line([(x, yy), (x, yy + 14)], (70, 110, 70), 2.2)
        c = rng.choice(cols)
        for k in range(5):
            a = k * 1.2566
            cv.circ(x + math.cos(a) * 5, yy + math.sin(a) * 5, 3.6, c)
        cv.circ(x, yy, 2.8, (250, 212, 90))


def tuft(cv, x, y, col):
    cv.poly([(x - 12, y), (x - 8, y - 22), (x - 3, y - 6), (x, y - 28), (x + 4, y - 6), (x + 9, y - 20), (x + 12, y)], col)
    cv.line([(x, y), (x, y - 20)], sh(col, 1.3), 1.4)


def torch_on_wall(cv, x, y_head, h_stick=110, scale=1.0):
    WOOD = (116, 78, 50)
    IRON = (62, 56, 68)
    cv.rect(x - 22, y_head + 44, x + 22, y_head + 58, IRON, r=4)                  # bracket
    cv.circ(x - 14, y_head + 51, 3.2, (150, 144, 156))
    cv.circ(x + 14, y_head + 51, 3.2, (150, 144, 156))
    cv.poly([(x - 8, y_head), (x + 8, y_head), (x + 10, y_head + h_stick), (x - 10, y_head + h_stick)], WOOD)
    cv.poly([(x - 8, y_head), (x - 3, y_head), (x - 5, y_head + h_stick), (x - 10, y_head + h_stick)], sh(WOOD, 1.25))
    for by in (y_head + 24, y_head + 84):
        cv.rect(x - 10, by, x + 10, by + 8, IRON, r=2)
    cv.poly([(x - 14, y_head + 2), (x + 14, y_head + 2), (x + 20, y_head - 28), (x + 8, y_head - 40), (x - 8, y_head - 40), (x - 20, y_head - 28)], (150, 80, 42))
    for i in range(5):
        cv.line([(x - 15 + i * 7, y_head), (x - 16 + i * 8, y_head - 26)], sh((150, 80, 42), 0.7), 1.8)
    gen.flame(cv, x, y_head - 28, 96, 6, 2.5)
    for (dx, dy) in ((-34, -86), (30, -102), (-14, -122)):
        cv.circ(x + dx, y_head + dy, 2.4, (255, 190, 80))


# ----------------------------------------------------------------------------------------------- A: stone portal
def entrance_stone():
    rng = random.Random(11)
    cv = Cv(CW, CH, margin=MG)
    gen.MOSS = (96, 142, 100)
    cx, spring, hw, G = 512, 500, 135, GROUND
    base_cols = [(158, 140, 116), (146, 128, 106), (170, 152, 126), (134, 116, 98)]
    mound = [(512, 150, 190, 105), (340, 205, 160, 105), (684, 205, 160, 105), (205, 285, 155, 115), (819, 285, 155, 115),
             (118, 440, 125, 175), (906, 440, 125, 175), (290, 470, 95, 115), (734, 470, 95, 115), (512, 300, 210, 100), (205, 575, 140, 165), (819, 575, 140, 165), (70, 620, 95, 150), (954, 620, 95, 150)]
    cv.poly([(60, 740), (36, 520), (66, 330), (190, 190), (350, 96), (512, 56), (674, 96), (834, 190), (958, 330), (988, 520), (964, 740)], (104, 88, 78))
    for (bx, by, rx, ry) in sorted(mound, key=lambda t: t[1]):
        boulder(cv, bx, by, rx, ry, rng.choice(base_cols), rng)
    for (bx, by, rx, ry) in mound[:5]:                                         # moss on the upper boulders
        gen.moss_patch(cv, rng, bx + rng.uniform(-rx * 0.4, rx * 0.4), by - ry * 0.55, rx * 0.34)
    # facade
    face = (188, 168, 140)
    gen.blocks(cv, 300, 330, 724, G, 46, 70, 112, face, rng, 0.09)
    cv.rect(300, 330, 724, 346, sh(face, 1.18))
    cv.rect(300, 346, 724, 350, sh(face, 0.62))
    # tunnel: nested arches get darker = depth
    tones = [(92, 58, 54), (70, 44, 46), (50, 32, 38), (34, 22, 30), (20, 13, 22)]
    layers = []
    for k, col in enumerate(tones):
        hwk = hw * (1 - 0.16 * k)
        sp = spring + 8 * k
        bt = G - 34 * k
        layers.append((hwk, sp, bt))
        cv.rect(cx - hwk, sp, cx + hwk, bt, col)
        cv.ell(cx - hwk, sp - hwk, cx + hwk, sp + hwk, col)
        arc = [(cx + math.cos(a) * (hwk - 2), sp + math.sin(a) * (hwk - 2)) for a in np.linspace(math.pi * 1.02, math.pi * 1.68, 14)]
        cv.line(arc, sh(col, 1.5), 3.4)
        cv.line([(cx - hwk + 2, sp), (cx - hwk + 2, bt)], sh(col, 1.4), 3.0)
    for k in range(len(layers) - 1):                                           # floor between two layers
        h0, s0, b0 = layers[k]
        h1, s1, b1 = layers[k + 1]
        cv.poly([(cx - h0, b0), (cx + h0, b0), (cx + h1, b1), (cx - h1, b1)], sh(tones[k], 1.5 - 0.08 * k))
        for t in (0.33, 0.66):
            yy = b0 + (b1 - b0) * t
            ww = h0 + (h1 - h0) * t
            cv.line([(cx - ww, yy), (cx + ww, yy)], sh(tones[k], 0.8), 1.6)
    # voussoir ring
    n = 15
    for i in range(n):
        a0 = math.pi + math.pi * i / n
        a1 = math.pi + math.pi * (i + 1) / n
        key = i == n // 2
        r_out = 210 if key else 187
        c = (214, 190, 150) if key else ((196, 176, 146) if i % 2 else (176, 154, 126))
        P = lambda r, a: (cx + r * math.cos(a), spring + r * math.sin(a))
        cv.poly([P(hw, a0), P(r_out, a0), P(r_out, a1), P(hw, a1)], sh(c, 0.5))
        e = 0.012
        cv.poly([P(hw + 2.5, a0 + e), P(r_out - 2.5, a0 + e), P(r_out - 2.5, a1 - e), P(hw + 2.5, a1 - e)], c)
        cv.poly([P(r_out - 8, a0 + e), P(r_out - 2.5, a0 + e), P(r_out - 2.5, a1 - e), P(r_out - 8, a1 - e)], sh(c, 1.18))
    gx, gy = cx, spring - 168                                                  # carved sun glyph on the keystone
    gc = (112, 82, 62)
    cv.circ(gx, gy, 9, gc)
    cv.circ(gx, gy, 5.5, (214, 190, 150))
    for k in range(8):
        a = k * math.pi / 4
        cv.line([(gx + math.cos(a) * 13, gy + math.sin(a) * 13), (gx + math.cos(a) * 21, gy + math.sin(a) * 21)], gc, 3)
    # piers + capitals
    for px0 in (322, 647):
        gen.blocks(cv, px0, spring, px0 + 55, G, 44, 55, 56, (190, 170, 142), rng, 0.08, 2.2)
        cv.rect(px0 - 12, spring - 14, px0 + 67, spring + 8, (214, 192, 158), r=3)
        cv.rect(px0 - 12, spring + 8, px0 + 67, spring + 13, (122, 100, 80))
        cv.rect(px0 - 8, G - 18, px0 + 63, G, (170, 150, 124), r=2)
    # torches on the piers
    torch_on_wall(cv, 349, 556, 96)
    torch_on_wall(cv, 674, 556, 96)
    # steps
    for (x0, x1, y0, y1, t) in ((318, 706, 714, G, 1.0), (340, 684, 690, 714, 1.08)):
        cv.rect(x0, y0, x1, y1, (176, 156, 128), r=3)
        cv.rect(x0, y0, x1, y0 + 8, sh((176, 156, 128), 1.28), r=3)
        cv.rect(x0, y1 - 6, x1, y1, sh((176, 156, 128), 0.7))
    # vines, tufts, flowers on top of the mound
    for x in (330, 372, 560, 610, 668, 700, 440):
        vine(cv, rng, x, 330, rng.uniform(50, 120), (80, 124, 86), (104, 156, 104))
    for x in (170, 250, 420, 600, 770, 860):
        tuft(cv, x, rng.uniform(170, 290), (96, 142, 92))
    flowers(cv, rng, 330, 700, 150, 6, [(226, 96, 64), (240, 150, 60), (244, 232, 210)])
    flowers(cv, rng, 100, 260, 300, 3, [(226, 96, 64), (244, 232, 210)])
    flowers(cv, rng, 770, 920, 300, 3, [(240, 150, 60), (244, 232, 210)])
    cut_below(cv, G)
    img = finish_big(cv, 3.5, seed=3, mott=0.085)
    glows = [(349 - 0, 520, 230, (255, 150, 60), 0.55), (674, 520, 230, (255, 150, 60), 0.55), (cx, 575, 95, (255, 176, 82), 0.95)]
    return glow_screen(img, glows)


# ----------------------------------------------------------------------------------------------- B: mine shaft
def lantern(cv, x, y, s=1.0):
    IRON = (62, 56, 68)
    for k in range(5):
        cv.ell(x - 3 * s, y + k * 9 * s, x + 3 * s, y + (k * 9 + 11) * s, (150, 144, 156))
        cv.ell(x - 1.4 * s, y + (k * 9 + 2) * s, x + 1.4 * s, y + (k * 9 + 8) * s, (60, 54, 66))
    y0 = y + 46 * s
    cv.poly([(x - 18 * s, y0), (x + 18 * s, y0), (x + 12 * s, y0 - 12 * s), (x - 12 * s, y0 - 12 * s)], IRON)
    cv.circ(x, y0 - 14 * s, 4 * s, IRON)
    cv.rect(x - 16 * s, y0, x + 16 * s, y0 + 52 * s, (255, 206, 96), r=5 * s)
    cv.ell(x - 11 * s, y0 + 8 * s, x + 11 * s, y0 + 44 * s, (255, 234, 156))
    gen.flame(cv, x, y0 + 40 * s, 30 * s, 2, 1.1 * s)
    for dx in (-16, 0, 16):
        cv.rect(x + dx * s - 1.6 * s, y0, x + dx * s + 1.6 * s, y0 + 52 * s, IRON)
    cv.rect(x - 20 * s, y0 + 50 * s, x + 20 * s, y0 + 60 * s, IRON, r=2)
    cv.poly([(x - 16 * s, y0 + 60 * s), (x + 16 * s, y0 + 60 * s), (x + 9 * s, y0 + 72 * s), (x - 9 * s, y0 + 72 * s)], IRON)


def crystal(cv, x, y, h, w, col, rng):
    pts = [(x - w, y), (x - w * 0.6, y - h * 0.7), (x, y - h), (x + w * 0.6, y - h * 0.65), (x + w, y)]
    cv.poly(pts, col)
    cv.poly([(x - w, y), (x - w * 0.6, y - h * 0.7), (x, y - h), (x - w * 0.1, y)], sh(col, 1.3))
    cv.poly([(x + w * 0.2, y), (x + w * 0.6, y - h * 0.65), (x + w, y)], sh(col, 0.75))
    cv.line(pts + [pts[0]], sh(col, 0.5), 2)


def entrance_mine():
    rng = random.Random(21)
    cv = Cv(CW, CH, margin=MG)
    G = GROUND
    rock = [(198, 112, 82), (178, 98, 74), (214, 134, 86), (160, 86, 68)]
    mound = [(512, 160, 200, 120), (330, 215, 170, 115), (694, 215, 170, 115), (190, 300, 160, 120), (834, 300, 160, 120),
             (120, 450, 130, 175), (904, 450, 130, 175), (215, 590, 145, 160), (809, 590, 145, 160), (68, 640, 96, 150), (956, 640, 96, 150),
             (330, 400, 110, 110), (694, 400, 110, 110)]
    cv.poly([(60, 740), (36, 520), (66, 330), (190, 190), (350, 96), (512, 56), (674, 96), (834, 190), (958, 330), (988, 520), (964, 740)], (124, 68, 56))
    for (bx, by, rx, ry) in sorted(mound, key=lambda t: t[1]):
        pts = boulder(cv, bx, by, rx, ry, rng.choice(rock), rng)
    for (bx, by, rx, ry) in mound[:5]:                                         # cream sandstone caps like the game's mountains
        cap = [(bx - rx * 0.55, by - ry * 0.45), (bx - rx * 0.2, by - ry * 0.95), (bx + rx * 0.3, by - ry * 0.9), (bx + rx * 0.6, by - ry * 0.4),
               (bx + rx * 0.3, by - ry * 0.55), (bx, by - ry * 0.35), (bx - rx * 0.3, by - ry * 0.55)]
        cv.poly(cap, (240, 222, 186))
        cv.line(cap + [cap[0]], (190, 150, 110), 1.8)
    for i, (x, y, h) in enumerate(((770, 150, 70), (812, 168, 90), (850, 150, 56), (730, 178, 44))):
        crystal(cv, x, y, h, 15, (88, 190, 190), rng)
    # shoring planks over the opening
    for i in range(11):
        x0 = 334 + i * 35.5
        c = sh((150, 100, 62), 1 + rng.uniform(-0.1, 0.12))
        cv.rect(x0, 250, x0 + 33, 330, c)
        cv.rect(x0, 250, x0 + 3, 330, sh(c, 0.62))
        cv.line([(x0 + 10, 262), (x0 + 14, 318)], sh(c, 0.8), 1.2)
    # tunnel: receding timber frames
    ix0, ix1, top = 394, 630, 336
    tones = [(78, 48, 46), (56, 34, 36), (38, 24, 30), (24, 16, 24), (14, 9, 17)]
    fr = []
    for k, col in enumerate(tones):
        a0, a1, t0, b0 = ix0 + 16 * k, ix1 - 16 * k, top + 14 * k, G - 36 * k
        fr.append((a0, a1, t0, b0))
        cv.rect(a0, t0, a1, b0, col)
        cv.rect(a0, t0, a1, t0 + 5, sh(col, 1.6))
        cv.rect(a0, t0, a0 + 4, b0, sh(col, 1.4))
        if k in (1, 2):                                                           # support rib
            cv.rect(a0, t0, a0 + 12, b0, (92, 62, 42))
            cv.rect(a1 - 12, t0, a1, b0, (80, 54, 38))
            cv.rect(a0, t0, a1, t0 + 11, (104, 70, 46))
    for k in range(len(fr) - 1):
        a0, a1, t0, b0 = fr[k]
        c0, c1, u0, d1 = fr[k + 1]
        cv.poly([(a0, b0), (a1, b0), (c1, d1), (c0, d1)], (112 - 12 * k, 82 - 10 * k, 62 - 8 * k))
    # rails + sleepers in perspective
    vx, vy = 512, 520
    def lerp(p, q, t):
        return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
    for t in (0.02, 0.18, 0.34, 0.49, 0.62, 0.74, 0.84):
        y = G + (vy - G) * t
        wdt = 118 * (1 - t) ** 1.0
        cv.rect(512 - wdt - 12, y - 4 * (1 - t) - 1, 512 + wdt + 12, y + 3 * (1 - t) + 2, (122, 84, 54))
    for sx in (-1, 1):
        p0 = (512 + sx * 84, G - 2)
        for (t0, t1) in ((0, 0.25), (0.25, 0.5), (0.5, 0.75), (0.75, 0.95)):
            a, b = lerp(p0, (vx, vy), t0), lerp(p0, (vx, vy), t1)
            cv.line([a, b], (96, 90, 104), 9 * (1 - t0))
            cv.line([(a[0] - 1, a[1]), (b[0] - 1, b[1])], (170, 164, 178), 2.4 * (1 - t0))
    # timber frame: posts, header, braces
    wood, wlit = (146, 96, 58), (176, 122, 76)
    for (x0, x1) in ((344, 394), (630, 680)):
        cv.rect(x0, 300, x1, G, wood)
        cv.rect(x0, 300, x0 + 9, G, wlit)
        cv.rect(x1 - 7, 300, x1, G, sh(wood, 0.7))
        for k in range(6):
            yy = 340 + k * 62
            cv.line([(x0 + 14, yy), (x1 - 14, yy + rng.uniform(-3, 3))], sh(wood, 0.78), 1.4)
        cv.rect(x0 - 8, G - 20, x1 + 8, G, (120, 100, 90), r=3)                       # stone footing
    cv.rect(326, 286, 698, 344, wood, r=3)
    cv.rect(326, 286, 698, 298, wlit, r=3)
    cv.rect(326, 336, 698, 344, sh(wood, 0.6))
    for k in range(7):
        cv.line([(350 + k * 52, 300), (356 + k * 52, 334)], sh(wood, 0.76), 1.3)
    for sx in (-1, 1):                                                              # corner braces
        x0 = 394 if sx == 1 else 630
        cv.poly([(x0, 344), (x0 + sx * 70, 344), (x0, 414)], (126, 82, 50))
        cv.poly([(x0, 344), (x0 + sx * 34, 344), (x0, 380)], wlit)
    for (bx, by) in ((340, 292), (684, 292), (340, 336), (684, 336), (360, 700), (664, 700)):
        cv.circ(bx, by, 4, (60, 54, 66))
        cv.circ(bx - 1, by - 1, 1.6, (150, 144, 156))
    # skull sign on the right post
    cv.rect(692, 410, 786, 482, (128, 86, 54), r=4)
    cv.rect(692, 410, 786, 418, (160, 112, 70), r=3)
    cv.line([(704, 404), (704, 412)], (200, 190, 170), 2)
    cv.circ(739, 440, 17, (238, 230, 206))
    cv.rect(728, 448, 750, 464, (238, 230, 206), r=3)
    cv.circ(732, 440, 4.6, (46, 38, 52))
    cv.circ(746, 440, 4.6, (46, 38, 52))
    cv.line([(727, 470), (751, 478)], (238, 230, 206), 3.2)
    cv.line([(727, 478), (751, 470)], (238, 230, 206), 3.2)
    # ore cart (left, in front)
    cv.poly([(112, 626), (330, 626), (304, 706), (138, 706)], (130, 84, 52))
    cv.poly([(112, 626), (150, 626), (176, 706), (138, 706)], (156, 106, 66))
    for by in (644, 676):
        cv.poly([(112 + (by - 626) * 0.32 - 3, by), (330 - (by - 626) * 0.32 + 3, by), (330 - (by - 626) * 0.32 + 3, by + 8), (112 + (by - 626) * 0.32 - 3, by + 8)], (62, 56, 68))
    for (ox, oy, r, c) in ((150, 616, 30, (124, 112, 112)), (206, 604, 36, (150, 122, 108)), (262, 614, 32, (116, 106, 110)), (304, 622, 22, (140, 118, 104)), (176, 596, 20, (170, 140, 112))):
        cv.circ(ox, oy, r, c)
        cv.ell(ox - r * 0.7, oy - r * 0.7, ox + r * 0.1, oy - r * 0.1, sh(c, 1.25))
    for (gx, gy) in ((190, 596), (246, 592), (282, 606), (160, 612), (228, 576)):
        cv.circ(gx, gy, 6.5, (250, 204, 70))
        cv.circ(gx - 1.6, gy - 1.6, 2.4, (255, 244, 170))
    crystal(cv, 218, 616, 34, 9, (88, 190, 190), rng)
    for wx in (170, 280):
        cv.circ(wx, 712, 25, (58, 52, 62))
        cv.circ(wx, 712, 17, (104, 98, 112))
        cv.circ(wx, 712, 6, (58, 52, 62))
        for k in range(6):
            a = k * math.pi / 3
            cv.line([(wx, 712), (wx + math.cos(a) * 17, 712 + math.sin(a) * 17)], (58, 52, 62), 2.2)
    # pickaxe leaning on the left post
    cv.line([(770, 724), (812, 560)], (122, 82, 52), 7)
    cv.poly([(786, 560), (812, 548), (846, 566), (842, 574), (814, 562), (790, 574)], (120, 116, 130))
    cv.poly([(786, 560), (812, 548), (814, 562), (790, 574)], (170, 166, 180))
    # lantern in front of the header
    lantern(cv, 470, 340, 1.05)
    # little tufts + flowers on the mound
    for x in (140, 260, 430, 600, 780, 900):
        tuft(cv, x, rng.uniform(190, 300), (120, 150, 86))
    flowers(cv, rng, 380, 640, 180, 4, [(244, 232, 210), (250, 190, 70)])
    cut_below(cv, G)
    img = finish_big(cv, 3.5, seed=7, mott=0.085)
    glows = [(512, 560, 100, (255, 178, 84), 0.95), (470 + 0, 440, 210, (255, 196, 96), 0.55)]
    return glow_screen(img, glows)


# ----------------------------------------------------------------------------------------------- floor mats
MW, MH, MM = 560, 400, 14


def mat_shape(rng, mw, mh, top_x=(104, 456), bot_x=(34, 526)):
    left, right = [], []
    n = 12
    for i in range(n + 1):
        t = i / n
        y = -30 + (mh + 30) * t
        left.append((top_x[0] + (bot_x[0] - top_x[0]) * t + rng.uniform(-8, 8), y))
        right.append((top_x[1] + (bot_x[1] - top_x[1]) * t + rng.uniform(-8, 8), y))
    return left + right[::-1]


def darken_top(cv, strength=235, h0=250):
    for i in range(h0):
        a = int(strength * (1 - i / h0) ** 1.35)
        cv.rect(-20, i - 30, MW + 20, i - 29, (14, 9, 18, a))


def mat_stone():
    rng = random.Random(31)
    cv = Cv(MW, MH, margin=MM)
    base = Image.new('RGBA', cv.im.size, (0, 0, 0, 0))
    cc = Cv(MW, MH, margin=MM)
    gen.blocks(cc, -20, -30, MW + 20, MH + 20, 50, 76, 112, (178, 158, 130), rng, 0.09, 2.4)
    for _ in range(5):
        gen.moss_patch(cc, rng, rng.uniform(40, 520), rng.uniform(150, 380), rng.uniform(14, 24))
    for _ in range(14):
        x, y, r = rng.uniform(30, 530), rng.uniform(120, 390), rng.uniform(3, 7)
        cc.ell(x - r, y - r * 0.7, x + r, y + r * 0.7, (134, 118, 108))
    for _ in range(3):
        gen.crack(cc, rng, rng.uniform(60, 500), rng.uniform(40, 200), 90)
    mask = Image.new('L', cv.im.size, 0)
    ImageDraw.Draw(mask).polygon([((x + MM) * S, (y + MM) * S) for x, y in mat_shape(rng, MW, MH)], fill=255)
    base.paste(cc.im, (0, 0), mask)
    cv.im = base
    cv.d = ImageDraw.Draw(base, 'RGBA')
    # re-apply darkness only over paper: draw into a separate layer and mask again
    dk = Cv(MW, MH, margin=MM)
    darken_top(dk)
    dm = ImageChops.multiply(dk.im.getchannel('A'), mask)
    layer = Image.new('RGBA', cv.im.size, (14, 9, 18, 255))
    layer.putalpha(dm)
    cv.im = Image.alpha_composite(cv.im, layer)
    img = finish_big(cv, 3.0, seed=13, mott=0.08)
    return glow_screen(img, [(150, 400, 200, (255, 150, 60), 0.5), (410, 400, 200, (255, 150, 60), 0.5)], mg=MM)


def mat_mine():
    rng = random.Random(41)
    cv = Cv(MW, MH, margin=MM)
    cc = Cv(MW, MH, margin=MM)
    cc.rect(-20, -30, MW + 20, MH + 20, (150, 112, 82))
    for _ in range(90):
        x, y = rng.uniform(0, MW), rng.uniform(-20, MH)
        cc.ell(x, y, x + rng.uniform(10, 34), y + rng.uniform(6, 14), sh((150, 112, 82), 1 + rng.uniform(-0.15, 0.15)))
    for _ in range(40):
        x, y, r = rng.uniform(10, 550), rng.uniform(40, 390), rng.uniform(2.5, 6)
        cc.ell(x - r, y - r * 0.7, x + r, y + r * 0.7, (136, 122, 120))
        cc.ell(x - r * 0.6, y - r * 0.6, x + r * 0.2, y, (176, 164, 160))
    for i in range(9):                                                              # sleepers
        y = MH - 22 - i * 46
        cc.rect(190, y, 370, y + 15, (122, 84, 54), r=2)
        cc.rect(190, y, 370, y + 4, (156, 110, 70), r=2)
        for gx in (204, 356):
            cc.circ(gx, y + 8, 2, (60, 54, 66))
    for rx in (214, 336):                                                           # rails
        cc.rect(rx - 6, -30, rx + 6, MH + 20, (92, 86, 100))
        cc.rect(rx - 6, -30, rx - 2, MH + 20, (176, 170, 184))
    for _ in range(4):
        x, y = rng.uniform(40, 520), rng.uniform(180, 380)
        gen_c = (88, 190, 190)
        cc.poly([(x - 7, y), (x - 3, y - 18), (x + 2, y - 22), (x + 7, y), ], gen_c)
        cc.poly([(x - 7, y), (x - 3, y - 18), (x + 2, y - 22), (x, y)], sh(gen_c, 1.3))
    mask = Image.new('L', cv.im.size, 0)
    ImageDraw.Draw(mask).polygon([((x + MM) * S, (y + MM) * S) for x, y in mat_shape(rng, MW, MH)], fill=255)
    base = Image.new('RGBA', cv.im.size, (0, 0, 0, 0))
    base.paste(cc.im, (0, 0), mask)
    dk = Cv(MW, MH, margin=MM)
    darken_top(dk)
    dm = ImageChops.multiply(dk.im.getchannel('A'), mask)
    layer = Image.new('RGBA', cv.im.size, (14, 9, 18, 255))
    layer.putalpha(dm)
    cv.im = Image.alpha_composite(base, layer)
    img = finish_big(cv, 3.0, seed=17, mott=0.08)
    return glow_screen(img, [(280, 380, 230, (255, 190, 96), 0.45)], mg=MM)


# ----------------------------------------------------------------------------------------------- preview
def sand(w, h):
    arr = np.zeros((h, w, 3), np.float32)
    yy = np.linspace(0, 1, h)[:, None]
    arr[..., 0] = 224 - 18 * yy
    arr[..., 1] = 198 - 20 * yy
    arr[..., 2] = 140 - 14 * yy
    img = Image.fromarray(arr.astype(np.uint8), 'RGB').convert('RGBA')
    return mottle(img, 5, 0.035)


def preview(items):
    PW, PH = 1100, 1060
    out = Image.new('RGBA', (PW * 2, PH), (0, 0, 0, 255))
    for i, (front, floor) in enumerate(items):
        bg = sand(PW, PH)
        card_w = int(front.size[0] * 0.98)
        card_h = int(front.size[1] * 0.98)
        card = front.resize((card_w, card_h), Image.LANCZOS)
        fl = floor.resize((int(floor.size[0] * 0.98), int(floor.size[1] * 0.56)), Image.LANCZOS)
        gy = 80 + card_h - int(MG * 0.98)
        cx = PW // 2
        bg.alpha_composite(fl, (cx - fl.size[0] // 2, gy - 6))
        bg.alpha_composite(card, (cx - card_w // 2, 80))
        out.paste(bg, (i * PW, 0))
    out.convert('RGB').save(os.path.join(SHOT, '2026-12-12-cave-entrance-preview.png'))


if __name__ == '__main__':
    a_front, a_floor = entrance_stone(), mat_stone()
    b_front, b_floor = entrance_mine(), mat_mine()
    files = {'cave_entrance_stone_front.png': a_front, 'cave_entrance_stone_floor.png': a_floor,
             'cave_entrance_mine_front.png': b_front, 'cave_entrance_mine_floor.png': b_floor}
    meta = {'_doc': 'Front = upright card, anchor bottom-centre at groundY (px, inside the image incl. margin). Floor = flat mat, its dark top edge sits on the card foot.',
            'versions': {}}
    for fn, im in files.items():
        im.save(os.path.join(OUT, fn), optimize=True)
    for v, (f, fl) in (('stone', (a_front, a_floor)), ('mine', (b_front, b_floor))):
        meta['versions'][v] = {
            'front': {'file': f'cave_entrance_{v}_front.png', 'w': f.size[0], 'h': f.size[1], 'ax': f.size[0] // 2, 'groundY': GROUND + MG,
                      'openingCenterX': 512 + MG, 'openingWidth': 270 if v == 'stone' else 236, 'tunnelTopY': 365 + MG if v == 'stone' else 336 + MG},
            'floor': {'file': f'cave_entrance_{v}_floor.png', 'w': fl.size[0], 'h': fl.size[1], 'topEdgeCenterX': fl.size[0] // 2},
        }
    with open(os.path.join(OUT, 'cave_entrance.json'), 'w') as f:
        json.dump(meta, f, indent=1)
    preview([(a_front, a_floor), (b_front, b_floor)])
    print({k: v.size for k, v in files.items()})

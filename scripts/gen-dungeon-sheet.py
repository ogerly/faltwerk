#!/usr/bin/env python3
"""Faltwerk dungeon sheet generator (art in code, I3).

Run from the repo root:  python3 scripts/gen-dungeon-sheet.py

Writes
  public/textures/art/dungeon.png      sprite sheet (RGBA)
  public/textures/art/dungeon.json     atlas: floors, walls, props, lights, animals (same fields as animals.json)
  public/maps/dungeon_demo.json        sample dungeon map that uses the atlas names
  docs/shots/2026-12-12-dungeon-preview.png   lit preview rendered FROM the two JSON files

Look: cut paper. Every sprite is a flat card with a cream cut rim, a soft drop shadow and paper fibre noise.
Animals face RIGHT (like animals.json). Walls are upright cards (anchor = bottom centre), floors are flat tiles.
"""
import json
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

S = 3            # supersampling
M = 5            # transparent margin around sprites (room for rim + shadow)
CREAM = (240, 228, 196)
TILE = 128
WALL_H = 192

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT_ART = os.path.join(ROOT, 'public', 'textures', 'art')
OUT_MAP = os.path.join(ROOT, 'public', 'maps')
OUT_SHOT = os.path.join(ROOT, 'docs', 'shots')
for d in (OUT_ART, OUT_MAP, OUT_SHOT):
    os.makedirs(d, exist_ok=True)

np_rng = np.random.default_rng(12)


def sh(c, f):
    return tuple(max(0, min(255, int(v * f))) for v in c[:3])


class Cv:
    """Supersampled drawing canvas. Coordinates are 1x design pixels, shifted by the margin."""

    def __init__(self, w, h, margin=M):
        self.m, self.w, self.h = margin, w, h
        self.im = Image.new('RGBA', ((w + 2 * margin) * S, (h + 2 * margin) * S), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im, 'RGBA')

    def _p(self, x, y):
        return ((x + self.m) * S, (y + self.m) * S)

    def poly(self, pts, fill):
        self.d.polygon([self._p(*p) for p in pts], fill=fill)

    def ell(self, x0, y0, x1, y1, fill):
        x0, x1 = min(x0, x1), max(x0, x1)
        y0, y1 = min(y0, y1), max(y0, y1)
        self.d.ellipse([self._p(x0, y0), self._p(x1, y1)], fill=fill)

    def circ(self, x, y, r, fill):
        self.ell(x - r, y - r, x + r, y + r, fill)

    def rect(self, x0, y0, x1, y1, fill, r=0):
        a, b = self._p(x0, y0), self._p(x1, y1)
        if r:
            self.d.rounded_rectangle([a, b], radius=r * S, fill=fill)
        else:
            self.d.rectangle([a, (b[0] - 1, b[1] - 1)], fill=fill)

    def line(self, pts, fill, w=1.0):
        pp = [self._p(*p) for p in pts]
        self.d.line(pp, fill=fill, width=max(1, int(w * S)), joint='curve')
        r = w * S / 2
        for (x, y) in (pp[0], pp[-1]):
            self.d.ellipse([x - r, y - r, x + r, y + r], fill=fill)

    def stroke_curve(self, pts, fill, w, steps=14):
        """Smooth (Catmull-Rom) stroke through pts."""
        out = []
        P = [pts[0]] + list(pts) + [pts[-1]]
        for i in range(1, len(P) - 2):
            p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
            for s in range(steps):
                t = s / steps
                out.append(tuple(0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
                                        + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t ** 3) for k in (0, 1)))
        out.append(pts[-1])
        self.line(out, fill, w)


def paper_noise(img, strength=0.05, seed=0):
    arr = np.asarray(img).astype(np.float32)
    g = np.random.default_rng(seed)
    n = g.normal(0, 1, arr.shape[:2]).astype(np.float32)
    n_img = Image.fromarray(np.clip(n * 42 + 128, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))
    n = (np.asarray(n_img).astype(np.float32) - 128) / 42.0
    # a few long fibres
    fib = Image.new('L', img.size, 128)
    fd = ImageDraw.Draw(fib)
    for _ in range(max(4, img.size[0] * img.size[1] // 900)):
        x, y = g.integers(0, img.size[0]), g.integers(0, img.size[1])
        a = g.uniform(0, math.pi)
        l = g.uniform(3, 9)
        fd.line([(x, y), (x + math.cos(a) * l, y + math.sin(a) * l)], fill=int(g.choice([112, 146])), width=1)
    f = (np.asarray(fib).astype(np.float32) - 128) / 40.0
    k = 1.0 + strength * (n * 0.8 + f * 0.6)
    arr[..., :3] = np.clip(arr[..., :3] * k[..., None], 0, 255)
    return Image.fromarray(arr.astype(np.uint8), 'RGBA')


def finish(cv, rim=2.2, shadow=True, noise_seed=0):
    """Cut-paper look: cream rim + soft shadow + paper noise, back to 1x."""
    im = cv.im
    a = im.getchannel('A')
    r = int(rim * S)
    dil = a.filter(ImageFilter.MaxFilter(2 * r + 1))
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    if shadow:
        m = ImageChops.offset(dil, int(1.4 * S), int(2.4 * S)).filter(ImageFilter.GaussianBlur(1.5 * S)).point(lambda v: int(v * 0.40))
        layer = Image.new('RGBA', im.size, (26, 16, 30, 255))
        layer.putalpha(m)
        out = Image.alpha_composite(out, layer)
    layer = Image.new('RGBA', im.size, CREAM + (255,))
    layer.putalpha(dil)
    out = Image.alpha_composite(out, layer)
    out = Image.alpha_composite(out, im)
    out = out.resize((im.size[0] // S, im.size[1] // S), Image.LANCZOS)
    return paper_noise(out, 0.05, noise_seed)


def finish_flat(cv, noise_seed=0):
    out = cv.im.resize((cv.im.size[0] // S, cv.im.size[1] // S), Image.LANCZOS)
    return paper_noise(out, 0.045, noise_seed)


# --------------------------------------------------------------------------------------------- stone building blocks
STONE = (112, 106, 124)
GROUT = (44, 38, 54)
MOSS = (84, 118, 70)
BRICK = (150, 98, 84)


def block(cv, x0, y0, x1, y1, col):
    cv.rect(x0, y0, x1, y1, col, r=1.8)
    cv.rect(x0 + 1.2, y0 + 1.0, x1 - 1.2, y0 + 2.2, sh(col, 1.22))   # lit top edge (paper thickness)
    cv.rect(x0 + 1.2, y1 - 2.4, x1 - 1.2, y1 - 1.0, sh(col, 0.76))   # shaded bottom edge


def blocks(cv, x0, y0, x1, y1, rowh, wlo, whi, base, rng, jit=0.10, gap=1.8):
    cv.rect(x0, y0, x1, y1, sh(base, 0.40))
    y, row = y0, 0
    while y < y1:
        h = min(rowh, y1 - y)
        x = x0 - (rng.uniform(0.3 * wlo, 0.9 * wlo) if row % 2 else 0)
        while x < x1:
            w = rng.uniform(wlo, whi)
            bx0, bx1 = max(x, x0), min(x + w, x1)
            if bx1 - bx0 > 7:
                c = sh(base, 1 + rng.uniform(-jit, jit))
                block(cv, bx0 + gap / 2, y + gap / 2, bx1 - gap / 2, y + h - gap / 2, c)
                for _ in range(2):   # speckles
                    sx, sy = rng.uniform(bx0 + 4, bx1 - 4), rng.uniform(y + 4, y + h - 4)
                    cv.circ(sx, sy, rng.uniform(0.6, 1.3), sh(c, 0.78))
            x += w
        y += h
        row += 1


def crack(cv, rng, x, y, length, col=(30, 24, 38), w=1.5):
    pts = [(x, y)]
    for _ in range(int(length / 7)):
        x += rng.uniform(-6, 6)
        y += rng.uniform(4, 9)
        pts.append((x, y))
    cv.line(pts, col, w)
    if len(pts) > 3:
        bx, by = pts[2]
        cv.line([(bx, by), (bx + rng.uniform(-14, 14), by + rng.uniform(4, 12))], col, w * 0.7)


def moss_patch(cv, rng, x, y, r):
    for _ in range(5):
        cv.ell(x + rng.uniform(-r, r) - r * 0.5, y + rng.uniform(-r * 0.5, r * 0.5) - r * 0.35,
               x + rng.uniform(-r, r) + r * 0.6, y + rng.uniform(-r * 0.5, r * 0.5) + r * 0.4, MOSS)
    for _ in range(7):
        cv.circ(x + rng.uniform(-r, r), y + rng.uniform(-r * 0.5, r * 0.5), rng.uniform(0.8, 1.8), sh(MOSS, 1.35))


# --------------------------------------------------------------------------------------------- floors
def floor_tile(kind, seed):
    rng = random.Random(seed)
    cv = Cv(TILE, TILE, margin=0)
    if kind in ('flag_a', 'cracked', 'mossy'):
        blocks(cv, 0, 0, TILE, TILE, 42, 38, 62, STONE, rng, 0.09)
    elif kind == 'flag_b':
        blocks(cv, 0, 0, TILE, TILE, 64, 54, 70, sh(STONE, 1.05), rng, 0.07)
    elif kind == 'cobble':
        cv.rect(0, 0, TILE, TILE, sh(STONE, 0.4))
        for gy in range(4):
            for gx in range(4):
                cx = gx * 32 + 16 + rng.uniform(-3, 3) + (8 if gy % 2 else 0) - 4
                cy = gy * 32 + 16 + rng.uniform(-3, 3)
                c = sh(STONE, 1 + rng.uniform(-0.1, 0.1))
                cv.ell(cx - 14, cy - 13, cx + 14, cy + 13, c)
                cv.ell(cx - 11, cy - 11, cx + 8, cy + 4, sh(c, 1.12))
    elif kind == 'brick':
        blocks(cv, 0, 0, TILE, TILE, 21, 28, 42, BRICK, rng, 0.10)
    elif kind == 'dirt':
        cv.rect(0, 0, TILE, TILE, (112, 86, 62))
        for _ in range(40):
            x, y = rng.uniform(0, TILE), rng.uniform(0, TILE)
            cv.ell(x, y, x + rng.uniform(8, 22), y + rng.uniform(5, 12), sh((112, 86, 62), 1 + rng.uniform(-0.14, 0.14)))
        for _ in range(16):
            x, y = rng.uniform(4, TILE - 4), rng.uniform(4, TILE - 4)
            r = rng.uniform(2, 5)
            cv.ell(x - r, y - r * 0.7, x + r, y + r * 0.7, (128, 120, 118))
            cv.ell(x - r * 0.6, y - r * 0.6, x + r * 0.2, y, (158, 150, 146))
    if kind == 'cracked':
        for _ in range(3):
            crack(cv, rng, rng.uniform(10, 118), rng.uniform(0, 30), rng.uniform(50, 90))
    if kind == 'mossy':
        for _ in range(4):
            moss_patch(cv, rng, rng.uniform(10, 118), rng.uniform(10, 118), rng.uniform(10, 18))
    return finish_flat(cv, seed)


# --------------------------------------------------------------------------------------------- walls
def wall_cap_and_foot(cv, w, base):
    cv.rect(0, 0, w, 13, sh(base, 1.24))
    for x in range(8, w, 20):
        cv.rect(x, 3, x + 1.4, 12, sh(base, 0.9))
    cv.rect(0, 13, w, 15, sh(base, 0.55))
    cv.rect(0, 0, w, 2.4, CREAM)                      # cut paper edge on top
    for i in range(30):                              # fold shadow at the hinge
        a = int(120 * (i / 30) ** 1.7)
        cv.rect(0, WALL_H - 30 + i, w, WALL_H - 29 + i, (22, 14, 30, a))
    cv.rect(0, WALL_H - 3, w, WALL_H, sh(base, 0.45))


def wall_front(variant, seed):
    rng = random.Random(seed)
    cv = Cv(TILE, WALL_H, margin=0)
    base = {'a': STONE, 'b': (104, 104, 118), 'c': (108, 100, 116), 'd': BRICK, 'banner': (110, 104, 122)}[variant]
    if variant == 'd':
        blocks(cv, 0, 0, TILE, WALL_H, 16, 24, 36, base, rng, 0.11, 1.5)
    else:
        blocks(cv, 0, 0, TILE, WALL_H, 24, 36, 56, base, rng, 0.10)
    if variant == 'b':
        for _ in range(5):
            x = rng.uniform(8, 120)
            ln = rng.uniform(18, 60)
            cv.line([(x, 14), (x, 14 + ln)], MOSS, 4.2)
            cv.circ(x, 14 + ln, 3.1, MOSS)
        for _ in range(5):
            moss_patch(cv, rng, rng.uniform(8, 120), rng.uniform(140, 182), rng.uniform(12, 20))
    if variant == 'c':
        for _ in range(3):
            crack(cv, rng, rng.uniform(14, 112), rng.uniform(16, 70), rng.uniform(70, 110), w=1.7)
        cv.rect(46, 84, 82, 108, (34, 28, 44), r=2)            # a block is missing
        cv.rect(46, 104, 82, 108, sh(STONE, 0.7))
        cv.ell(52, 110, 64, 118, sh(STONE, 0.9))                # rubble
        cv.ell(70, 112, 82, 119, sh(STONE, 0.8))
    if variant == 'banner':
        cv.rect(30, 24, 98, 31, (98, 66, 44), r=2)
        cv.circ(30, 27.5, 4, (150, 110, 62))
        cv.circ(98, 27.5, 4, (150, 110, 62))
        cv.poly([(36, 31), (92, 31), (92, 118), (64, 100), (36, 118)], (28, 18, 26))
        cv.poly([(38, 31), (90, 31), (90, 114), (64, 97), (38, 114)], (154, 42, 52))
        cv.poly([(38, 31), (50, 31), (50, 104), (38, 114)], (176, 58, 66))
        cv.circ(64, 62, 13, (226, 190, 100))
        cv.circ(64, 62, 8.5, (154, 42, 52))
        cv.poly([(64, 52), (69, 62), (64, 72), (59, 62)], (226, 190, 100))
    wall_cap_and_foot(cv, TILE, base)
    return finish_flat(cv, seed)


def wall_side(variant, seed):
    rng = random.Random(seed)
    cv = Cv(64, WALL_H, margin=0)
    base = sh(STONE, 0.82)
    blocks(cv, 0, 0, 64, WALL_H, 24, 26, 40, base, rng, 0.10)
    if variant == 'b':
        for _ in range(3):
            x = rng.uniform(8, 56)
            ln = rng.uniform(16, 50)
            cv.line([(x, 14), (x, 14 + ln)], MOSS, 4)
            cv.circ(x, 14 + ln, 3, MOSS)
        for _ in range(3):
            moss_patch(cv, rng, rng.uniform(8, 56), rng.uniform(140, 182), rng.uniform(10, 16))
    for i in range(10):                              # the card turns away on the left
        cv.rect(i, 0, i + 1, WALL_H, (18, 12, 26, int(90 * (1 - i / 10))))
    wall_cap_and_foot(cv, 64, base)
    return finish_flat(cv, seed)


def wall_corner(seed):
    rng = random.Random(seed)
    cv = Cv(56, WALL_H, margin=0)
    base = sh(STONE, 1.0)
    cv.rect(0, 0, 56, WALL_H, sh(base, 0.4))
    y = 0
    while y < WALL_H:
        h = 24
        block(cv, 1, y + 1, 55, y + h - 1, sh(base, 1 + rng.uniform(-0.08, 0.08)))
        y += h
    for i in range(56):                              # round pillar: light left, dark right
        a = int(105 * (i / 56) ** 1.4)
        cv.rect(i, 0, i + 1, WALL_H, (18, 12, 26, a))
    for i in range(9):
        cv.rect(i + 3, 14, i + 4, WALL_H, (255, 244, 220, int(55 * (1 - i / 9))))
    wall_cap_and_foot(cv, 56, base)
    return finish_flat(cv, seed)


def arch_mask(size):
    m = Image.new('L', size, 0)
    d = ImageDraw.Draw(m)
    d.ellipse([34 * S, 52 * S, 94 * S, 112 * S], fill=255)
    d.rectangle([34 * S, 82 * S, 94 * S - 1, WALL_H * S], fill=255)
    return m


def wall_arch(door, seed):
    rng = random.Random(seed)
    cv = Cv(TILE, WALL_H, margin=0)
    base = STONE
    blocks(cv, 0, 0, TILE, WALL_H, 24, 36, 56, base, rng, 0.10)
    wall_cap_and_foot(cv, TILE, base)
    # dark opening
    mask = arch_mask(cv.im.size)
    inner = Image.new('RGBA', cv.im.size, (24, 18, 34, 255))
    idr = ImageDraw.Draw(inner)
    for i in range(110):
        idr.rectangle([0, (82 + i) * S, cv.im.size[0], (83 + i) * S], fill=(24 + i // 10, 18 + i // 11, 34 + i // 8, 255))
    cv.im.paste(inner, (0, 0), mask)
    if door:
        planks = Image.new('RGBA', cv.im.size, (0, 0, 0, 255))
        pc = Cv(TILE, WALL_H, margin=0)
        pc.im = planks
        pc.d = ImageDraw.Draw(planks, 'RGBA')
        for i in range(5):
            c = sh((124, 86, 54), 1 + rng.uniform(-0.12, 0.1))
            pc.rect(34 + i * 12, 40, 46 + i * 12, WALL_H, c)
            pc.rect(34 + i * 12, 40, 35.4 + i * 12, WALL_H, sh(c, 0.6))
            for _ in range(3):
                gy = rng.uniform(60, 180)
                pc.line([(37 + i * 12, gy), (43 + i * 12, gy + rng.uniform(-2, 2))], sh(c, 0.8), 0.9)
        for by in (96, 150):
            pc.rect(34, by, 94, by + 7, (58, 54, 64))
            for rx in (40, 64, 88):
                pc.circ(rx, by + 3.5, 1.7, (140, 136, 148))
        pc.circ(78, 128, 6.2, (58, 54, 64))
        pc.circ(78, 128, 3.8, (124, 86, 54))
        pc.rect(76.5, 133, 79.5, 142, (58, 54, 64))
        cv.im.paste(planks, (0, 0), mask)
    else:
        for i in range(12):                          # a glimpse of the floor beyond
            cv.rect(34, 176 + i, 94, 177 + i, (66 + i, 60 + i, 80 + i, 255))
        for x in range(34, 94, 20):
            cv.rect(x, 176, x + 1.4, WALL_H, (24, 18, 34))
    # arch stones
    n = 11
    for i in range(n):
        a0 = math.pi + math.pi * i / n
        a1 = math.pi + math.pi * (i + 1) / n
        c = sh(STONE, 1.22 if i % 2 else 1.04)
        pts = [(64 + 30 * math.cos(a0), 82 + 30 * math.sin(a0)), (64 + 43 * math.cos(a0), 82 + 43 * math.sin(a0)),
               (64 + 43 * math.cos(a1), 82 + 43 * math.sin(a1)), (64 + 30 * math.cos(a1), 82 + 30 * math.sin(a1))]
        cv.poly(pts, (30, 24, 40))
        cv.poly([(64 + (30.8 + 0.0) * math.cos(a0 + 0.02), 82 + 30.8 * math.sin(a0 + 0.02)),
                 (64 + 42.2 * math.cos(a0 + 0.02), 82 + 42.2 * math.sin(a0 + 0.02)),
                 (64 + 42.2 * math.cos(a1 - 0.02), 82 + 42.2 * math.sin(a1 - 0.02)),
                 (64 + 30.8 * math.cos(a1 - 0.02), 82 + 30.8 * math.sin(a1 - 0.02))], c)
    for side in (26, 94):                            # jambs
        y = 82
        while y < WALL_H - 3:
            block(cv, side + 0.5, y + 0.5, side + 8 - 0.5, min(y + 22, WALL_H - 3) - 0.5, sh(STONE, 1.16 if (y // 22) % 2 else 1.02))
            y += 22
    return finish_flat(cv, seed)


# --------------------------------------------------------------------------------------------- light props
IRON = (62, 56, 68)
WOOD = (112, 76, 50)


def flame(cv, cx, base_y, h, lean, big=1.0):
    w = 14 * big
    outer = [(cx - w * 0.5, base_y), (cx - w * 0.62, base_y - h * 0.35), (cx - w * 0.25 + lean * 0.4, base_y - h * 0.7),
             (cx + lean, base_y - h), (cx + w * 0.3 + lean * 0.4, base_y - h * 0.66), (cx + w * 0.62, base_y - h * 0.32), (cx + w * 0.5, base_y)]
    cv.poly(outer, (226, 96, 34))
    cv.circ(cx, base_y - 2, w * 0.5, (226, 96, 34))
    mid = [(cx - w * 0.32, base_y), (cx - w * 0.38, base_y - h * 0.3), (cx + lean * 0.6, base_y - h * 0.78),
           (cx + w * 0.38, base_y - h * 0.3), (cx + w * 0.32, base_y)]
    cv.poly(mid, (250, 166, 48))
    cv.circ(cx, base_y - 2, w * 0.32, (250, 166, 48))
    core = [(cx - w * 0.18, base_y), (cx - w * 0.2, base_y - h * 0.22), (cx + lean * 0.3, base_y - h * 0.5), (cx + w * 0.2, base_y - h * 0.22), (cx + w * 0.18, base_y)]
    cv.poly(core, (255, 236, 150))


def torch(state, frame):
    cv = Cv(64, 128)
    cv.rect(11, 70, 53, 78, IRON, r=2)                       # wall bracket
    cv.rect(11, 70, 53, 72.4, (110, 104, 118), r=1)
    cv.circ(18, 74, 2, (150, 144, 156))
    cv.circ(46, 74, 2, (150, 144, 156))
    cv.poly([(28, 50), (36, 50), (38.5, 124), (25.5, 124)], WOOD)   # stick
    cv.poly([(28, 50), (30.4, 50), (28, 124), (25.5, 124)], sh(WOOD, 1.25))
    for by in (66, 100):
        cv.rect(25.5, by, 38.5, by + 4.5, IRON, r=1)
    head_c = (62, 48, 42) if state == 'off' else (150, 80, 42)
    cv.poly([(25, 54), (39, 54), (43, 36), (36, 28), (28, 28), (21, 36)], head_c)
    for i in range(4):
        cv.line([(24 + i * 5, 52), (23 + i * 5.5, 34)], sh(head_c, 0.72), 1.1)
    cv.rect(23, 50, 41, 54, IRON, r=1)
    if state == 'off':
        cv.circ(30, 30, 2, (30, 26, 30))
        cv.circ(35, 32, 1.4, (30, 26, 30))
        for k in range(3):                                    # smoke curl
            cv.circ(33 + math.sin(k) * 3, 22 - k * 6, 2.2 - k * 0.3, (170, 164, 176))
    else:
        flame(cv, 32, 36, 36 if frame == 0 else 40, 2.5 if frame == 0 else -3, 1.0 if frame == 0 else 1.08)
        for (x, y) in ([(18, 24), (47, 16), (22, 8)] if frame == 0 else [(46, 26), (17, 14), (40, 6)]):
            cv.circ(x, y, 1.3, (255, 190, 80))
    return finish(cv, 1.8, noise_seed=3)


def lamp(state, frame):
    cv = Cv(64, 128)
    cv.rect(6, 6, 14, 34, IRON, r=2)                         # wall plate
    cv.circ(10, 12, 1.5, (150, 144, 156))
    cv.circ(10, 28, 1.5, (150, 144, 156))
    cv.stroke_curve([(12, 14), (26, 8), (40, 10), (42, 18)], IRON, 3.2)   # arm
    for k in range(4):                                       # chain
        cv.ell(39.5, 18 + k * 5.5, 44.5, 22.5 + k * 5.5, (150, 144, 156))
        cv.ell(40.8, 19.4 + k * 5.5, 43.2, 21.2 + k * 5.5, (60, 54, 66))
    cv.poly([(32, 42), (52, 42), (48, 34), (36, 34)], IRON)  # cap
    cv.circ(42, 33, 2.6, IRON)
    glass = (104, 112, 122) if state == 'off' else (255, 206, 96)
    cv.rect(33, 42, 51, 92, glass, r=3)
    if state == 'off':
        cv.rect(36, 46, 40, 84, (138, 146, 156), r=1.5)      # dull reflection
        cv.ell(37, 70, 47, 88, (80, 86, 96))
        cv.circ(42, 86, 2.2, (44, 40, 46))
    else:
        s = 1.0 if frame == 0 else 1.12
        cv.ell(42 - 12 * s, 66 - 15 * s, 42 + 12 * s, 66 + 15 * s, (255, 232, 150))
        flame(cv, 42, 82, 24 * s, 1.5 if frame == 0 else -1.5, 0.85)
    for x in (33, 42, 51):
        cv.rect(x - 1.1, 42, x + 1.1, 92, IRON)
    cv.rect(31, 90, 53, 97, IRON, r=1.5)
    cv.poly([(33, 97), (51, 97), (46, 106), (38, 106)], IRON)
    cv.circ(42, 109, 2.6, IRON)
    return finish(cv, 1.8, noise_seed=5)


def glow(color=(255, 186, 96), size=256):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    r = np.sqrt((x - size / 2 + 0.5) ** 2 + (y - size / 2 + 0.5) ** 2) / (size / 2)
    a = np.clip(1 - r, 0, 1) ** 2.2
    arr = np.zeros((size, size, 4), np.uint8)
    arr[..., 0], arr[..., 1], arr[..., 2] = color
    arr[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(arr, 'RGBA')


# --------------------------------------------------------------------------------------------- animals (face RIGHT)
def rodent(pose, fur, belly, ear_in, ear_r, tail_len, scale):
    cv = Cv(150, 90)
    fx, bx = {'walk_a': (7, -7), 'walk_b': (-7, 7), 'idle': (0, 0)}[pose]
    lift = -4 if pose == 'idle' else 0
    tail = [(24, 62), (12, 66), (6, 74), (8 + tail_len * 0.0, 84), (2, 88)]
    cv.stroke_curve(tail, (214, 160, 150), 3.2 if tail_len > 0.8 else 2.2)
    cv.ell(34 + bx, 56, 62 + bx, 80, sh(fur, 0.78))           # far hind leg
    cv.ell(30, 36, 112, 78, fur)                              # body
    cv.ell(24, 40, 70, 76, fur)
    cv.ell(42, 58, 102, 77, belly)
    cv.ell(34 + bx, 60, 64 + bx, 82, fur)                     # hind leg
    cv.ell(50 + bx, 74, 70 + bx, 81, (214, 160, 150))
    cv.ell(92, 34 + lift, 128, 72 + lift, fur)               # head
    cv.poly([(112, 42 + lift), (150, 63 + lift), (112, 70 + lift)], fur)
    cv.circ(148, 63 + lift, 3.6, (178, 98, 104))
    cv.circ(102, 36 + lift, ear_r, sh(fur, 0.86))
    cv.circ(102, 36 + lift, ear_r * 0.66, ear_in)
    cv.circ(122, 52 + lift, 2.8, (24, 18, 22))
    cv.circ(123, 51 + lift, 0.9, (255, 255, 255))
    for k, dy in enumerate((-5, 0, 5)):
        cv.line([(132, 64 + lift), (146, 56 + lift + dy + 6)], (70, 60, 62), 0.8)
    cv.ell(88 + fx, 60, 108 + fx, 81, fur)                    # front leg
    cv.ell(94 + fx, 75, 114 + fx, 82, (214, 160, 150))
    img = finish(cv, 2.0, noise_seed=11)
    ax, foot = (62 + M), (81 + M)
    if scale != 1:
        img = img.resize((int(img.size[0] * scale), int(img.size[1] * scale)), Image.LANCZOS)
        ax, foot = int(ax * scale), int(foot * scale)
    return img, ax, foot


def bat(pose):
    FUR, DARK, WING = (74, 60, 86), (52, 42, 62), (96, 72, 100)
    if pose == 'hang':
        cv = Cv(70, 100)
        cv.rect(14, 2, 56, 7, (92, 84, 96), r=2)
        cv.line([(30, 7), (30, 14)], DARK, 2.4)
        cv.line([(40, 7), (40, 14)], DARK, 2.4)
        cv.ell(12, 18, 58, 88, WING)
        cv.line([(35, 18), (35, 86)], sh(WING, 0.7), 1.2)
        cv.line([(24, 22), (22, 80)], sh(WING, 0.7), 1)
        cv.line([(46, 22), (48, 80)], sh(WING, 0.7), 1)
        cv.ell(24, 62, 48, 94, FUR)
        cv.poly([(26, 70), (20, 94), (32, 88)], FUR)
        cv.poly([(46, 70), (52, 94), (40, 88)], FUR)
        cv.circ(31, 82, 1.8, (230, 80, 70))
        cv.circ(41, 82, 1.8, (230, 80, 70))
        img = finish(cv, 1.9, noise_seed=21)
        return img, 35 + M, 6 + M
    cv = Cv(170, 120)
    up = pose == 'fly_a'
    def wing(ox, oy, col, bone, sc):
        if up:
            pts = [(82, 54), (60, 24), (24, 6), (34, 28), (26, 40), (46, 44), (40, 58), (62, 62), (74, 74)]
            tips = [(24, 6), (26, 40), (40, 58)]
        else:
            pts = [(82, 60), (60, 92), (24, 112), (34, 90), (26, 78), (46, 74), (40, 60), (62, 56), (74, 46)]
            tips = [(24, 112), (26, 78), (40, 60)]
        P = [(82 + (x - 82) * sc + ox, 58 + (y - 58) * sc + oy) for x, y in pts]
        cv.poly(P, col)
        for t in tips:
            cv.line([(82 + ox, 58 + oy), (82 + (t[0] - 82) * sc + ox, 58 + (t[1] - 58) * sc + oy)], bone, 1.3)
    wing(12, -2, sh(WING, 0.74), sh(DARK, 0.9), 0.86)         # far wing
    cv.ell(72, 44, 100, 84, FUR)                              # body
    cv.ell(90, 40, 118, 68, FUR)                              # head
    cv.poly([(96, 46), (98, 28), (108, 44)], FUR)
    cv.poly([(106, 44), (114, 30), (116, 48)], FUR)
    cv.poly([(98, 44), (99, 33), (105, 44)], (214, 150, 160))
    cv.poly([(116, 56), (126, 62), (116, 66)], FUR)
    cv.circ(111, 54, 3, (240, 90, 72))
    cv.circ(111.8, 53.2, 1, (255, 235, 225))
    cv.poly([(118, 64), (120, 70), (122, 64)], (255, 250, 240))
    wing(0, 0, WING, DARK, 1.0)                               # near wing
    img = finish(cv, 2.0, noise_seed=22)
    return img, 86 + M, 114 + M


def snake(pose):
    BODY, PAT, BELLY = (104, 146, 86), (62, 96, 60), (206, 206, 140)
    if pose == 'coil':
        cv = Cv(120, 100)
        for i, (y, w) in enumerate(((78, 96), (62, 80), (47, 62))):
            cv.ell(60 - w / 2, y - 12, 60 + w / 2, y + 12, sh(BODY, 1 + i * 0.04))
            cv.ell(60 - w / 2 + 6, y - 5, 60 + w / 2 - 6, y + 11, BELLY if i == 0 else sh(BODY, 0.9))
            for k in range(5):
                cv.ell(60 - w / 2 + 12 + k * w / 6, y - 7, 60 - w / 2 + 12 + k * w / 6 + 9, y + 1, PAT)
        cv.stroke_curve([(58, 44), (66, 30), (74, 22), (82, 18)], BODY, 11)
        cv.ell(76, 6, 104, 24, BODY)
        cv.circ(92, 12, 2.6, (230, 190, 40))
        cv.circ(92.6, 12, 1.2, (20, 14, 20))
        cv.line([(103, 16), (112, 16)], (200, 50, 60), 1.4)
        cv.line([(112, 16), (116, 13)], (200, 50, 60), 1.2)
        cv.line([(112, 16), (116, 19)], (200, 50, 60), 1.2)
        img = finish(cv, 2.0, noise_seed=31)
        return img, 60 + M, 90 + M
    cv = Cv(200, 90)
    phase = 0.0 if pose == 'slither_a' else math.pi
    n = 190
    pts = []
    for i in range(n + 1):
        t = i / n
        x = 10 + 150 * t
        y = 52 + 14 * math.sin(t * 2 * math.pi * 1.5 + phase)
        w = 3.2 + 9.0 * min(1.0, t / 0.32) ** 0.8
        if t > 0.9:
            w *= 1 - 0.28 * (t - 0.9) / 0.1
        pts.append((x, y, w))
    for (x, y, w) in pts:                                     # belly layer, then back
        cv.circ(x, y + w * 0.2, w / 2 + 0.4, sh(BODY, 0.8))
    for (x, y, w) in pts:
        cv.circ(x, y, w / 2, BODY)
    for i, (x, y, w) in enumerate(pts):
        if 14 < i < n - 12 and (i // 10) % 2 == 0:
            cv.ell(x - w * 0.34, y - w * 0.42, x + w * 0.34, y + w * 0.12, PAT)
    for (x, y, w) in pts[::5]:
        cv.circ(x, y - w * 0.24, w * 0.16, sh(BODY, 1.25))
    hx, hy, hw = pts[-1]
    cv.ell(hx - 4, hy - 8.5, hx + 19, hy + 7.5, BODY)
    cv.ell(hx - 2, hy - 8, hx + 12, hy - 1, sh(BODY, 1.15))
    cv.circ(hx + 9, hy - 3, 2.7, (230, 190, 40))
    cv.circ(hx + 9.6, hy - 3, 1.2, (20, 14, 20))
    tc = (200, 50, 60)
    cv.line([(hx + 19, hy + 1), (hx + 27, hy + 1)], tc, 1.3)
    cv.line([(hx + 27, hy + 1), (hx + 31, hy - 2)], tc, 1.1)
    cv.line([(hx + 27, hy + 1), (hx + 31, hy + 4)], tc, 1.1)
    img = finish(cv, 2.0, noise_seed=32)
    return img, 90 + M, 80 + M


def spider(pose):
    BODY, DARK, LEG = (58, 46, 66), (42, 34, 50), (74, 62, 84)
    if pose == 'hang':
        cv = Cv(90, 130)
        cv.line([(45, 0), (45, 50)], (200, 196, 210), 1.1)
        cx, cy = 45, 70
        for sgn, col in ((-1, sh(LEG, 0.8)), (1, LEG)):
            for k in range(4):
                ky = cy - 12 + k * 9
                jx = cx + sgn * (26 + k * 2)
                fx = cx + sgn * (36 - abs(k - 1.5) * 4)
                cv.line([(cx + sgn * 4, cy - 4 + k * 3), (jx, ky - 8 - (1 if k < 2 else -3)), (fx, ky + 14 + k * 3)], col, 2.6)
        cv.ell(cx - 14, cy - 4, cx + 14, cy + 34, BODY)
        cv.ell(cx - 10, cy + 6, cx + 10, cy + 28, DARK)
        cv.poly([(cx, cy + 10), (cx + 5, cy + 18), (cx, cy + 26), (cx - 5, cy + 18)], (212, 84, 44))
        cv.ell(cx - 9, cy - 14, cx + 9, cy + 4, sh(BODY, 1.2))
        for (ex, ey) in ((-4, -6), (4, -6), (-2, -1), (2, -1)):
            cv.circ(cx + ex, cy + ey, 1.4, (255, 90, 80))
        img = finish(cv, 1.9, noise_seed=41)
        return img, 45 + M, 118 + M
    cv = Cv(150, 110)
    a = {'walk_a': (6, -6), 'walk_b': (-6, 6), 'idle': (0, 0)}[pose]
    feet = [140, 118, 68, 38]
    starts = [102, 98, 90, 86]
    knees = [(128, 24), (108, 16), (68, 18), (44, 28)]
    def legs(col, flip, dx, dy):
        for i in range(4):
            s = a[(i + flip) % 2]
            st = (starts[i] + dx, 64 + dy)
            kn = (knees[i][0] + dx + s * 0.4, knees[i][1] + dy)
            ft = (feet[i] + dx + s, 101 + dy)
            cv.line([st, kn, ft], col, 3.8)
            cv.circ(kn[0], kn[1], 2.8, col)
    legs(sh(LEG, 0.7), 1, 5, -2)
    cv.ell(18, 36, 82, 90, BODY)                              # abdomen
    cv.ell(24, 44, 76, 84, DARK)
    cv.poly([(50, 50), (58, 62), (50, 76), (42, 62)], (212, 84, 44))
    cv.poly([(50, 56), (54, 62), (50, 70), (46, 62)], (255, 190, 80))
    cv.ell(74, 50, 112, 82, sh(BODY, 1.2))                    # head
    cv.ell(80, 54, 106, 78, BODY)
    for (ex, ey, r) in ((104, 58, 3), (109, 63, 2.4), (100, 55, 2), (106, 54, 1.8)):
        cv.circ(ex, ey, r, (255, 90, 80))
        cv.circ(ex + 0.6, ey - 0.6, r * 0.35, (255, 235, 225))
    cv.poly([(110, 70), (118, 82), (112, 80)], (210, 204, 214))
    cv.poly([(104, 74), (108, 86), (101, 78)], (210, 204, 214))
    legs(LEG, 0, 0, 0)
    img = finish(cv, 1.3, noise_seed=42)
    return img, 66 + M, 101 + M


def skeleton(pose):
    BONE, SH, DK = (234, 226, 202), (176, 164, 138), (46, 38, 52)
    cv = Cv(100, 190)
    ground = 182
    legs = {'walk_a': ((60, 146, 68, ground), (38, 148, 22, 176)), 'walk_b': ((38, 148, 22, 176), (60, 146, 68, ground)),
            'idle': ((48, 148, 52, ground), (44, 148, 38, ground))}[pose]
    arms = {'walk_a': ((36, 90, 26, 116), (64, 92, 76, 112)), 'walk_b': ((64, 92, 76, 112), (36, 90, 26, 116)),
            'idle': ((46, 94, 52, 118), (56, 94, 70, 114))}[pose]
    hip = (48, 118)
    sho = (50, 62)

    def bone(p0, p1, w, col):
        cv.line([p0, p1], col, w)

    def leg(l, col, sc):
        kx, ky, fx, fy = l
        bone(hip, (kx, ky), 6.5 * sc, col)
        bone((kx, ky), (fx, fy - 4), 5.5 * sc, col)
        cv.circ(kx, ky, 4.6 * sc, col)
        cv.poly([(fx - 4, fy - 5), (fx + 12, fy - 4), (fx + 13, fy), (fx - 5, fy)], col)

    def arm(a, col, sc):
        ex, ey, hx, hy = a
        bone(sho, (ex, ey), 5 * sc, col)
        bone((ex, ey), (hx, hy), 4.4 * sc, col)
        cv.circ(ex, ey, 3.6 * sc, col)
        cv.circ(hx, hy, 3.2 * sc, col)

    leg(legs[1], sh(SH, 0.9), 0.95)
    arm(arms[1], sh(SH, 0.9), 0.95)
    cv.ell(36, 52, 70, 100, DK)                               # rib cage interior
    bone(sho, (48, 112), 4.6, SH)                             # spine
    for k in range(6):
        cv.circ(50 - k * 0.5, 62 + k * 8.6, 2.6, BONE)
    for k in range(4):
        y = 60 + k * 9.5
        cv.stroke_curve([(49, y), (64 - k, y - 3), (68 - k * 1.5, y + 7), (50, y + 10)], BONE, 3.4)
    cv.line([(62, 58), (60, 94)], SH, 2.2)                    # sternum
    cv.ell(34, 106, 64, 126, BONE)                            # pelvis
    cv.ell(42, 112, 56, 124, DK)
    cv.rect(46, 44, 52, 60, SH, r=2)                          # neck
    cv.circ(54, 26, 18, BONE)                                 # skull
    cv.poly([(50, 36), (74, 34), (72, 48), (52, 48)], BONE)
    cv.rect(50, 46, 72, 49, SH)
    for tx in range(54, 71, 4):
        cv.line([(tx, 40), (tx, 47)], SH, 0.9)
    cv.circ(59, 22, 6, DK)
    cv.circ(60.5, 21.4, 2.2, (244, 156, 44))
    cv.poly([(70, 30), (74, 38), (66, 38)], DK)
    cv.line([(44, 16), (48, 10)], SH, 1)
    leg(legs[0], BONE, 1.0)
    arm(arms[0], BONE, 1.0)
    hx, hy = arms[0][2], arms[0][3]                           # rusty sword in the near hand
    cv.poly([(hx - 2, hy), (hx + 2, hy), (hx + 3.4, hy - 44), (hx + 0.4, hy - 52), (hx - 2.6, hy - 44)], (150, 112, 86))
    cv.line([(hx - 0.2, hy - 2), (hx + 0.2, hy - 44)], (186, 150, 120), 1)
    cv.rect(hx - 6, hy - 3, hx + 6, hy, (96, 70, 52), r=1)
    cv.rect(hx - 1.5, hy, hx + 1.5, hy + 8, (96, 70, 52), r=1)
    img = finish(cv, 2.0, noise_seed=51)
    return img, 50 + M, ground + M


# --------------------------------------------------------------------------------------------- assemble the sheet
def build():
    items = []   # (group, name, pose, img, extra)

    def add(group, name, pose, img, ax=None, foot=None):
        items.append(dict(group=group, name=name, pose=pose, img=img, ax=ax, foot=foot))

    for k, kind in enumerate(['flag_a', 'flag_b', 'cobble', 'cracked', 'mossy', 'brick', 'dirt']):
        add('floors', 'floor_' + kind, None, floor_tile(kind, 100 + k))
    for k, v in enumerate(['a', 'b', 'c', 'd', 'banner']):
        add('walls', 'wall_front_' + v, None, wall_front(v, 200 + k))
    add('walls', 'wall_side_a', None, wall_side('a', 210))
    add('walls', 'wall_side_b', None, wall_side('b', 211))
    add('walls', 'wall_corner', None, wall_corner(212))
    add('walls', 'wall_arch', None, wall_arch(False, 213))
    add('walls', 'wall_door', None, wall_arch(True, 214))
    add('props', 'torch_off', None, torch('off', 0))
    add('props', 'torch_lit_a', None, torch('lit', 0))
    add('props', 'torch_lit_b', None, torch('lit', 1))
    add('props', 'lamp_off', None, lamp('off', 0))
    add('props', 'lamp_lit_a', None, lamp('lit', 0))
    add('props', 'lamp_lit_b', None, lamp('lit', 1))
    add('props', 'glow_warm', None, glow())

    def rat(p):
        return rodent(p, (122, 106, 98), (168, 150, 138), (214, 150, 150), 9, 1.0, 1.0)

    def mouse(p):
        return rodent(p, (176, 168, 160), (226, 218, 208), (232, 170, 176), 14, 0.5, 0.64)

    for name, fn, poses in (('rat', rat, ['walk_a', 'walk_b', 'idle']), ('mouse', mouse, ['walk_a', 'walk_b', 'idle']),
                            ('bat', bat, ['fly_a', 'fly_b', 'hang']), ('snake', snake, ['slither_a', 'slither_b', 'coil']),
                            ('spider', spider, ['walk_a', 'walk_b', 'idle', 'hang']), ('skeleton', skeleton, ['walk_a', 'walk_b', 'idle'])):
        for p in poses:
            res = fn(p)
            img, ax, foot = res if isinstance(res, tuple) else (res, None, None)
            add('animals', name, p, img, ax, foot)

    # shelf packing, tallest first
    W, PAD = 2048, 6
    order = sorted(range(len(items)), key=lambda i: -items[i]['img'].size[1])
    x = y = rowh = 0
    for i in order:
        w, h = items[i]['img'].size
        if x + w + PAD > W:
            x, y, rowh = 0, y + rowh + PAD, 0
        items[i]['x'], items[i]['y'] = x + PAD // 2, y + PAD // 2
        x += w + PAD
        rowh = max(rowh, h)
    H = y + rowh + PAD
    H = (H + 63) // 64 * 64
    sheet = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for it in items:
        sheet.paste(it['img'], (it['x'], it['y']))
    sheet.save(os.path.join(OUT_ART, 'dungeon.png'), optimize=True)

    atlas = {
        '_doc': 'Faltwerk dungeon atlas. Rects are pixels in dungeon.png. floors = flat tiles (128x128 = 2 world units). walls = upright cards, anchor bottom-centre '
                '(ax, footY). props = wall-mounted lights (anchor: top-centre of the wall mount) + glow sprite (additive). animals follow animals.json: every frame faces '
                'RIGHT, world size of a frame = px / unit, footY = ground line, ax = body centre. Generated by scripts/gen-dungeon-sheet.py.',
        'size': [W, H], 'tileSize': TILE, 'tileWorld': 2, 'wallHeightPx': WALL_H,
        'floors': {}, 'walls': {}, 'props': {}, 'lights': {}, 'animals': {},
    }
    heights = {'rat': 0.18, 'mouse': 0.12, 'bat': 0.16, 'snake': 0.12, 'spider': 0.14, 'skeleton': 0.55}
    refs = {'rat': 'walk_a', 'mouse': 'walk_a', 'bat': 'fly_a', 'snake': 'slither_a', 'spider': 'walk_a', 'skeleton': 'idle'}
    for it in items:
        w, h = it['img'].size
        rect = {'x': it['x'], 'y': it['y'], 'w': w, 'h': h}
        if it['group'] == 'floors':
            atlas['floors'][it['name']] = rect
        elif it['group'] == 'walls':
            atlas['walls'][it['name']] = dict(rect, footY=h, ax=round(w / 2, 1))
        elif it['group'] == 'props':
            if it['name'].startswith('glow'):
                atlas['props'][it['name']] = dict(rect, blend='additive')
            else:
                atlas['props'][it['name']] = dict(rect, ax=round(w / 2, 1), mountY=76 if it['name'].startswith('torch') else 20)
        else:
            a = atlas['animals'].setdefault(it['name'], {'height': heights[it['name']], 'ref': refs[it['name']], 'unit': 0, 'poses': {}})
            a['poses'][it['pose']] = dict(rect, footY=it['foot'], ax=round(it['ax'], 1))
    for name, a in atlas['animals'].items():
        a['unit'] = round(a['poses'][a['ref']]['h'] / a['height'], 2)
    atlas['lights'] = {
        'torch': {'off': 'torch_off', 'lit': ['torch_lit_a', 'torch_lit_b'], 'glow': 'glow_warm', 'color': '#ffb25a', 'radius': 2.4, 'intensity': 1.0, 'flickerHz': 7},
        'lamp': {'off': 'lamp_off', 'lit': ['lamp_lit_a', 'lamp_lit_b'], 'glow': 'glow_warm', 'color': '#ffd27a', 'radius': 2.9, 'intensity': 0.9, 'flickerHz': 4},
    }
    with open(os.path.join(OUT_ART, 'dungeon.json'), 'w') as f:
        json.dump(atlas, f, indent=1)
    return sheet, atlas


# --------------------------------------------------------------------------------------------- sample map + preview
def make_map(atlas):
    rng = random.Random(7)
    Wd, Hd = 24, 16
    g = [['#'] * Wd for _ in range(Hd)]

    def carve(x0, y0, x1, y1):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                g[y][x] = '.'
    carve(1, 1, 8, 6)      # room A
    carve(12, 1, 22, 5)    # room B
    carve(1, 9, 9, 14)     # room C
    carve(13, 8, 22, 14)   # room D
    carve(9, 3, 11, 3)     # A-B
    carve(10, 11, 12, 11)  # C-D
    g[7][4] = 'A'; g[8][4] = '.'      # A-C, arch on top
    g[6][17] = 'A'; g[7][17] = 'D'    # B-D: arch then a closed door
    walkable = lambda x, y: 0 <= x < Wd and 0 <= y < Hd and g[y][x] in '.AD'
    floors_pal = ['', 'floor_flag_a', 'floor_flag_b', 'floor_cobble', 'floor_cracked', 'floor_mossy', 'floor_brick', 'floor_dirt']
    walls_pal = ['', 'wall_front_a', 'wall_front_b', 'wall_front_c', 'wall_front_d', 'wall_front_banner', 'wall_side_a', 'wall_side_b', 'wall_corner', 'wall_arch', 'wall_door']
    room_floor = lambda x, y: 6 if (13 <= x <= 22 and 8 <= y <= 14 and rng.random() < 0.4) else (7 if (x <= 9 and y >= 9 and rng.random() < 0.35) else
                                                                   (5 if rng.random() < 0.12 else (4 if rng.random() < 0.12 else (3 if rng.random() < 0.25 else (2 if rng.random() < 0.3 else 1)))))
    floor = [[0] * Wd for _ in range(Hd)]
    wall = [[0] * Wd for _ in range(Hd)]
    for y in range(Hd):
        for x in range(Wd):
            c = g[y][x]
            if c in '.AD':
                floor[y][x] = room_floor(x, y)
            if c == 'A':
                wall[y][x] = 9
            elif c == 'D':
                wall[y][x] = 10
            elif c == '#':
                s, n, e, w_ = walkable(x, y + 1), walkable(x, y - 1), walkable(x + 1, y), walkable(x - 1, y)
                if s:
                    wall[y][x] = rng.choice([1, 1, 1, 2, 3, 4])
                elif e or w_:
                    wall[y][x] = rng.choice([6, 6, 7])
                elif n or walkable(x + 1, y + 1) or walkable(x - 1, y + 1):
                    wall[y][x] = 8 if (walkable(x + 1, y + 1) or walkable(x - 1, y + 1)) else 1
    wall[0][5] = 5; wall[0][15] = 5
    props = [
        {'type': 'torch', 'state': 'lit', 'x': 3, 'y': 0}, {'type': 'torch', 'state': 'lit', 'x': 7, 'y': 0},
        {'type': 'torch', 'state': 'off', 'x': 13, 'y': 0}, {'type': 'lamp', 'state': 'lit', 'x': 19, 'y': 0},
        {'type': 'lamp', 'state': 'off', 'x': 2, 'y': 8}, {'type': 'torch', 'state': 'lit', 'x': 6, 'y': 8},
        {'type': 'torch', 'state': 'lit', 'x': 15, 'y': 7}, {'type': 'lamp', 'state': 'lit', 'x': 20, 'y': 7},
        {'type': 'torch', 'state': 'off', 'x': 18, 'y': 7}, {'type': 'lamp', 'state': 'lit', 'x': 11, 'y': 10},
    ]
    spawns = [
        {'species': 'skeleton', 'x': 18, 'y': 11, 'pose': 'idle'}, {'species': 'skeleton', 'x': 15, 'y': 10, 'pose': 'walk_a'},
        {'species': 'rat', 'x': 3, 'y': 12, 'pose': 'walk_a'}, {'species': 'rat', 'x': 7, 'y': 11, 'pose': 'idle'},
        {'species': 'mouse', 'x': 2, 'y': 4, 'pose': 'idle'}, {'species': 'mouse', 'x': 6, 'y': 5, 'pose': 'walk_b'},
        {'species': 'bat', 'x': 15, 'y': 3, 'pose': 'fly_a'}, {'species': 'bat', 'x': 20, 'y': 2, 'pose': 'fly_b'},
        {'species': 'snake', 'x': 21, 'y': 13, 'pose': 'slither_a'}, {'species': 'snake', 'x': 17, 'y': 13, 'pose': 'coil'},
        {'species': 'spider', 'x': 8, 'y': 13, 'pose': 'walk_a'}, {'species': 'spider', 'x': 4, 'y': 8, 'pose': 'idle'},
    ]
    dmap = {
        '_doc': 'Sample dungeon for Faltwerk. Grid cell = 1 tile (2 world units, 128 px in the atlas). floor/wall hold indices into the palettes (0 = empty). '
                'Walls are upright cards anchored at the bottom edge of their cell; draw rows top to bottom. props sit on a wall card (cell x,y). '
                'spawns stand on floor cells. Atlas: public/textures/art/dungeon.json.',
        'name': 'dungeon_demo', 'atlas': 'textures/art/dungeon.json', 'width': Wd, 'height': Hd,
        'palette': {'floor': floors_pal, 'wall': walls_pal},
        'floor': floor, 'wall': wall, 'props': props, 'spawns': spawns,
        'walkable': [''.join('.' if walkable(x, y) else '#' for x in range(Wd)) for y in range(Hd)],
    }
    with open(os.path.join(OUT_MAP, 'dungeon_demo.json'), 'w') as f:
        json.dump(dmap, f, separators=(',', ':'))
    return dmap


def preview(sheet, atlas, dmap):
    Wd, Hd = dmap['width'], dmap['height']
    top = 80
    base = Image.new('RGBA', (Wd * TILE, Hd * TILE + top), (16, 12, 22, 255))

    def spr(r):
        return sheet.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h']))
    fp, wp = dmap['palette']['floor'], dmap['palette']['wall']
    for y in range(Hd):
        for x in range(Wd):
            if dmap['floor'][y][x]:
                base.paste(spr(atlas['floors'][fp[dmap['floor'][y][x]]]), (x * TILE, y * TILE + top))
    lights = []
    entities = []
    for y in range(Hd):
        for x in range(Wd):
            if dmap['wall'][y][x]:
                name = wp[dmap['wall'][y][x]]
                r = atlas['walls'][name]
                im = spr(r)
                px = x * TILE + TILE // 2 - r['w'] // 2
                py = y * TILE + TILE + top - r['h']
                entities.append((y * TILE + TILE, 0, im, px, py))
    for p in dmap['props']:
        L = atlas['lights'][p['type']]
        key = L['off'] if p['state'] == 'off' else L['lit'][(p['x'] + p['y']) % 2]
        r = atlas['props'][key]
        im = spr(r)
        cx = p['x'] * TILE + TILE // 2
        wall_top = p['y'] * TILE + TILE + top - WALL_H
        py = wall_top + 40 - (0 if p['type'] == 'torch' else 6)
        entities.append((p['y'] * TILE + TILE, 1, im, cx - r['w'] // 2, py))
        if p['state'] == 'lit':
            lights.append((cx, py + 40, L))
    pxu = 64 * 4.5
    for s in dmap['spawns']:
        a = atlas['animals'][s['species']]
        r = a['poses'][s['pose']]
        k = pxu / a['unit']
        im = spr(r).resize((max(1, int(r['w'] * k)), max(1, int(r['h'] * k))), Image.LANCZOS)
        cx = s['x'] * TILE + TILE // 2
        gy = s['y'] * TILE + TILE // 2 + 30 + top
        if s['species'] == 'bat':
            gy -= 28
        entities.append((gy, 2, im, int(cx - r['ax'] * k), int(gy - r['footY'] * k)))
    entities.sort(key=lambda e: (e[0], e[1]))
    for _, _, im, px, py in entities:
        base.alpha_composite(im, (px, py)) if px >= 0 and py >= 0 else base.paste(im, (px, py), im)
    # lighting: ambient darkness + warm glows
    arr = np.asarray(base.convert('RGB')).astype(np.float32) / 255
    amb = np.full(arr.shape[:2] + (3,), (0.40, 0.38, 0.52), np.float32)
    for cx, cy, L in lights:
        rad = int(L['radius'] * 64 * 1.7)
        col = np.array([int(L['color'][i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
        yy, xx = np.mgrid[0:arr.shape[0], 0:arr.shape[1]].astype(np.float32)
        d = np.sqrt((xx - cx) ** 2 + ((yy - cy) * 1.15) ** 2) / rad
        f = np.clip(1 - d, 0, 1) ** 1.6 * L['intensity']
        amb += f[..., None] * col * 1.15
    arr = np.clip(arr * amb, 0, 1)
    Image.fromarray((arr * 255).astype(np.uint8)).save(os.path.join(OUT_SHOT, '2026-12-12-dungeon-preview.png'))


def contact_sheet(sheet):
    bg = Image.new('RGBA', sheet.size, (60, 52, 70, 255))
    bg.alpha_composite(sheet)
    bg.save(os.path.join('/tmp', 'dungeon_contact.png'))


if __name__ == '__main__':
    sheet, atlas = build()
    dmap = make_map(atlas)
    preview(sheet, atlas, dmap)
    contact_sheet(sheet)
    print('sheet', sheet.size, 'floors', len(atlas['floors']), 'walls', len(atlas['walls']), 'props', len(atlas['props']),
          'animals', {k: list(v['poses']) for k, v in atlas['animals'].items()})

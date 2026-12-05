"""Builds every Cairn logo file from one set of numbers.

Run:  python3 brand/tools/build_logo.py
Writes SVGs to brand/logo/. Use export_png.js afterwards for PNGs.
"""
import math, os, json

OUT = os.path.join(os.path.dirname(__file__), "..", "logo")

BASALT = "#1B1D20"   # ink
CHALK = "#F6F4F0"    # reverse ink
BLAZE = "#FF5A1F"    # the AI stone

# ---------- pebble geometry ----------
def _rot(x, y, a):
    r = math.radians(a)
    return (x * math.cos(r) - y * math.sin(r), x * math.sin(r) + y * math.cos(r))

def pebble_pts(cx, cy, w, h, tilt=0, peak=0.0):
    """A flat river stone: domed top, flatter bottom, peak shifts the crown."""
    a, b = w / 2, h / 2
    kt, kb, kv, kv2 = 0.60, 0.74, 0.62, 0.70
    P = [(a, 0),
         (a, -kv * b), (kt * a + peak * a, -b), (peak * a, -b),
         (-kt * a + peak * a, -b), (-a, -kv * b), (-a, 0),
         (-a, kv2 * b), (-kb * a, b), (0, b),
         (kb * a, b), (a, kv2 * b), (a, 0)]
    return [(cx + x, cy + y) for x, y in (_rot(x, y, tilt) for x, y in P)]

def pebble(cx, cy, w, h, tilt=0, peak=0.0, sx=1, ox=0, oy=0):
    P = [(round(ox + x * sx, 2), round(oy + y * sx, 2)) for x, y in pebble_pts(cx, cy, w, h, tilt, peak)]
    f = lambda p: f"{p[0]:g} {p[1]:g}"
    d = "M" + f(P[0])
    for i in range(1, 13, 3):
        d += "C" + f(P[i]) + " " + f(P[i + 1]) + " " + f(P[i + 2])
    return d + "Z"

def bbox(stones):
    xs, ys = [], []
    for s in stones:
        P = pebble_pts(*s[:6])
        for i in range(0, 12, 3):
            p0, p1, p2, p3 = P[i], P[i + 1], P[i + 2], P[i + 3]
            for k in range(41):
                t = k / 40
                x = (1-t)**3*p0[0] + 3*(1-t)**2*t*p1[0] + 3*(1-t)*t**2*p2[0] + t**3*p3[0]
                y = (1-t)**3*p0[1] + 3*(1-t)**2*t*p1[1] + 3*(1-t)*t**2*p2[1] + t**3*p3[1]
                xs.append(x); ys.append(y)
    return min(xs), min(ys), max(xs), max(ys)

# cx, cy, w, h, tilt, peak, role   (base -> top; the last stone is the AI "next step")
MARK = [
    (50, 89.0, 80, 24, -2, 0.05, "goal"),
    (45, 63.5, 60, 21, 3, -0.08, "milestone"),
    (54, 40.5, 42, 19, -4, 0.10, "task"),
    (47, 20.0, 25, 16, 6, 0.00, "next"),
]
# Small-size mark: three stones, wider gaps, reads at 16px
MARK_SMALL = [
    (50, 80.0, 86, 27, -2, 0.05, "goal"),
    (46, 49.5, 60, 23, 3, -0.08, "task"),
    (54, 22.0, 34, 20, -5, 0.10, "next"),
]

def mark_paths(stones, ink, accent, sx=1, ox=0, oy=0, top=None):
    out = []
    for i, s in enumerate(stones):
        c = (top or accent) if i == len(stones) - 1 else ink
        out.append(f'<path d="{pebble(*s[:6], sx=sx, ox=ox, oy=oy)}" fill="{c}"/>')
    return "".join(out)

# ---------- wordmark (custom, monoline, round terminals) ----------
S = 11  # stroke

def wordmark_geo():
    s, gap = S, 7.5
    r = (44 - s) / 2; cy = 38; top = 16 + s / 2; bot = 60 - s / 2
    d = []; x = 0
    cx = x + 22; a = 52
    sx_ = cx + r * math.cos(math.radians(-a)); sy = cy + r * math.sin(math.radians(-a)); ey = cy + r * math.sin(math.radians(a))
    d.append(f"M{sx_:.2f} {sy:.2f}A{r} {r} 0 1 0 {sx_:.2f} {ey:.2f}")
    x = sx_ + s / 2 + gap - 3.2
    cx = x + 22
    d.append(f"M{cx + r:.2f} {cy}A{r} {r} 0 1 0 {cx - r:.2f} {cy}A{r} {r} 0 1 0 {cx + r:.2f} {cy}")
    st = cx + r; d.append(f"M{st:.2f} {top}L{st:.2f} {bot}")
    x = st + s / 2 + gap
    ix = x + s / 2; d.append(f"M{ix:.2f} {top}L{ix:.2f} {bot}")
    dot = (ix + 0.6, 16 - s * 0.98)
    x = ix + s / 2 + gap
    rx = x + s / 2; rr = 15
    d.append(f"M{rx:.2f} {bot}L{rx:.2f} {top + 6}")
    d.append(f"M{rx:.2f} {top + rr}A{rr} {rr} 0 0 1 {rx + rr:.2f} {top}L{rx + rr + 3:.2f} {top}")
    x = rx + rr + 3 + s / 2 + gap * 0.75
    nx = x + s / 2; nr = 15
    d.append(f"M{nx:.2f} {top}L{nx:.2f} {bot}M{nx:.2f} {top + nr}A{nr} {nr} 0 0 1 {nx + 2 * nr:.2f} {top + nr}L{nx + 2 * nr:.2f} {bot}")
    width = nx + 2 * nr + s / 2
    return " ".join(d), dot, width

def wordmark_group(ink, accent, tx=0, ty=0, k=1):
    d, dot, _ = wordmark_geo()
    return (f'<g transform="translate({tx:g} {ty:g}) scale({k:g})">'
            f'<path d="{d}" fill="none" stroke="{ink}" stroke-width="{S}" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="{pebble(dot[0], dot[1], S * 1.25, S * 1.0, -8, 0.05)}" fill="{accent}"/></g>')

def svg(vb, body, title, w=None, h=None, extra=""):
    size = f' width="{w:g}" height="{h:g}"' if w else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"{size} role="img" aria-label="{title}">'
            f'<title>{title}</title>{extra}{body}</svg>\n')

def write(name, content):
    with open(os.path.join(OUT, name), "w") as f:
        f.write(content)

def main():
    os.makedirs(OUT, exist_ok=True)
    x0, y0, x1, y1 = bbox(MARK)
    pad = 0
    mw, mh = x1 - x0, y1 - y0
    vb = f"{x0 - pad:.2f} {y0 - pad:.2f} {mw + 2 * pad:.2f} {mh + 2 * pad:.2f}"

    # mark
    write("cairn-mark.svg", svg(vb, mark_paths(MARK, BASALT, BLAZE), "Cairn", mw * 4, mh * 4))
    write("cairn-mark-reverse.svg", svg(vb, mark_paths(MARK, CHALK, BLAZE), "Cairn", mw * 4, mh * 4))
    write("cairn-mark-mono-black.svg", svg(vb, mark_paths(MARK, "#000", "#000"), "Cairn", mw * 4, mh * 4))
    write("cairn-mark-mono-white.svg", svg(vb, mark_paths(MARK, "#FFF", "#FFF"), "Cairn", mw * 4, mh * 4))

    # wordmark
    _, dot, ww = wordmark_geo()
    wy0 = dot[1] - S * 0.5 - 0.5
    wvb = f"{-S / 2:.2f} {wy0:.2f} {ww + S / 2:.2f} {60 - wy0:.2f}"
    write("cairn-wordmark.svg", svg(wvb, wordmark_group(BASALT, BLAZE), "Cairn", (ww + S / 2) * 3, (60 - wy0) * 3))
    write("cairn-wordmark-reverse.svg", svg(wvb, wordmark_group(CHALK, BLAZE), "Cairn", (ww + S / 2) * 3, (60 - wy0) * 3))

    # horizontal lockup: mark height = 1.3 x word height, sits on the baseline
    word_h = 60 - wy0
    k = (word_h * 1.3) / mh
    mark_w = mw * k
    gap = mark_w * 0.34
    ox, oy = -x0 * k, 60 - y1 * k
    word_x = mark_w + gap + S / 2
    top = min(oy + y0 * k, wy0)
    W, H = word_x + ww, 60 - top
    hvb = f"0 {top:.2f} {W:.2f} {H:.2f}"
    for suffix, ink in (("", BASALT), ("-reverse", CHALK)):
        body = mark_paths(MARK, ink, BLAZE, sx=k, ox=ox, oy=oy) + wordmark_group(ink, BLAZE, tx=word_x)
        write(f"cairn-logo-horizontal{suffix}.svg", svg(hvb, body, "Cairn", W * 3, H * 3))

    # stacked lockup
    k2 = (word_h * 1.9) / mh
    sw = max(mw * k2, ww + S)
    mx = (sw - mw * k2) / 2 - x0 * k2
    my = -y0 * k2
    gy = mh * k2 + word_h * 0.45 - wy0
    wx = (sw - ww) / 2 + S / 4
    SH = mh * k2 + word_h * 0.45 + word_h
    svb = f"0 0 {sw:.2f} {SH:.2f}"
    for suffix, ink in (("", BASALT), ("-reverse", CHALK)):
        body = mark_paths(MARK, ink, BLAZE, sx=k2, ox=mx, oy=my) + wordmark_group(ink, BLAZE, tx=wx, ty=gy)
        write(f"cairn-logo-stacked{suffix}.svg", svg(svb, body, "Cairn", sw * 3, SH * 3))

    # app icons (1024 grid)
    def icon(bg, ink, top, name, rounded=True):
        size = 1024
        target_h = 620
        kk = target_h / mh
        ix = (size - mw * kk) / 2 - x0 * kk
        iy = (size - mh * kk) / 2 - y0 * kk + 8
        rx = 230 if rounded else 0
        body = f'<rect width="{size}" height="{size}" rx="{rx}" fill="{bg}"/>' + mark_paths(MARK, ink, BLAZE, sx=kk, ox=ix, oy=iy, top=top)
        write(name, svg(f"0 0 {size} {size}", body, "Cairn app icon", 512, 512))
    icon(BASALT, CHALK, BLAZE, "cairn-app-icon.svg")
    icon(BASALT, CHALK, BLAZE, "cairn-app-icon-square.svg", rounded=False)
    icon(BLAZE, BASALT, CHALK, "cairn-app-icon-blaze.svg")

    # favicon: small mark, adapts to dark browser tabs
    sx0, sy0, sx1, sy1 = bbox(MARK_SMALL)
    side = max(sx1 - sx0, sy1 - sy0) + 4
    fvb = f"{(sx0 + sx1) / 2 - side / 2:.2f} {(sy0 + sy1) / 2 - side / 2:.2f} {side:.2f} {side:.2f}"
    style = f'<style>.i{{fill:{BASALT}}}@media (prefers-color-scheme:dark){{.i{{fill:{CHALK}}}}}</style>'
    paths = "".join(
        f'<path class="i" d="{pebble(*s[:6])}"/>' if i < len(MARK_SMALL) - 1 else f'<path d="{pebble(*s[:6])}" fill="{BLAZE}"/>'
        for i, s in enumerate(MARK_SMALL))
    write("favicon.svg", svg(fvb, paths, "Cairn", 32, 32, extra=style))
    write("cairn-mark-small.svg", svg(fvb, mark_paths(MARK_SMALL, BASALT, BLAZE), "Cairn", 128, 128))

    # path data for the brand book
    data = {
        "mark": {"viewBox": vb, "stones": [{"role": s[6], "d": pebble(*s[:6])} for s in MARK]},
        "small": {"viewBox": fvb, "stones": [{"role": s[6], "d": pebble(*s[:6])} for s in MARK_SMALL]},
        "wordmark": {"viewBox": wvb, "d": wordmark_geo()[0], "stroke": S,
                     "dot": pebble(dot[0], dot[1], S * 1.25, S * 1.0, -8, 0.05)},
    }
    with open(os.path.join(os.path.dirname(__file__), "logo-geometry.json"), "w") as f:
        json.dump(data, f, indent=1)
    print("wrote", sorted(os.listdir(OUT)))

def inline_svgs():
    """currentColor versions for HTML pages: ink follows CSS color, the AI stone uses class "top"."""
    def stones(st, k=1, ox=0, oy=0):
        n = len(st)
        return "".join(f'<path class="{"top" if i == n - 1 else "st"}" d="{pebble(*s[:6], sx=k, ox=ox, oy=oy)}"/>'
                       for i, s in enumerate(st))
    x0, y0, x1, y1 = bbox(MARK); mw, mh = x1 - x0, y1 - y0
    vb = f"{x0:.2f} {y0:.2f} {mw:.2f} {mh:.2f}"
    d, dot, ww = wordmark_geo()
    wy0 = dot[1] - S * 0.5 - 0.5
    word = (f'<path d="{d}" fill="none" stroke="currentColor" stroke-width="{S}" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path class="top" d="{pebble(dot[0], dot[1], S * 1.25, S * 1.0, -8, 0.05)}"/>')
    word_h = 60 - wy0
    k = (word_h * 1.3) / mh; mark_w = mw * k; gap = mark_w * 0.34
    ox, oy = -x0 * k, 60 - y1 * k; wx = mark_w + gap + S / 2
    top = min(oy + y0 * k, wy0)
    sx0, sy0, sx1, sy1 = bbox(MARK_SMALL)
    side = max(sx1 - sx0, sy1 - sy0) + 4
    per = []
    for s_ in MARK:
        a, b, c, e = bbox([s_])
        per.append({"role": s_[6], "x0": round(a, 2), "x1": round(c, 2), "y0": round(b, 2), "y1": round(e, 2)})
    return {
        "mark": f'<svg viewBox="{vb}" aria-hidden="true">{stones(MARK)}</svg>',
        "small": f'<svg viewBox="{(sx0 + sx1) / 2 - side / 2:.2f} {(sy0 + sy1) / 2 - side / 2:.2f} {side:.2f} {side:.2f}" aria-hidden="true">{stones(MARK_SMALL)}</svg>',
        "word": f'<svg viewBox="{-S / 2:.2f} {wy0:.2f} {ww + S / 2 + 0.5:.2f} {60 - wy0:.2f}" role="img" aria-label="Cairn">{word}</svg>',
        "lockup": (f'<svg viewBox="0 {top:.2f} {wx + ww + 0.5:.2f} {60 - top:.2f}" role="img" aria-label="Cairn">'
                   f'{stones(MARK, k, ox, oy)}<g transform="translate({wx:.2f} 0)">{word}</g></svg>'),
        "geo": {"vb": [round(x0, 2), round(y0, 2), round(mw, 2), round(mh, 2)], "stones": per},
    }

if __name__ == "__main__":
    main()

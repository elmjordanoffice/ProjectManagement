"""Builds every Darb logo file from one set of numbers.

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

# ---------- wordmarks (custom, monoline, round terminals) ----------
S = 11  # stroke, shared by both scripts so they match exactly

def word_en():
    """Latin "darb." : x-height 16-60, ascenders to 0, baseline 60. The full stop is the orange stone."""
    r = (44 - S) / 2; cy = 38; top = 16 + S / 2; bot = 60 - S / 2; asc = S / 2
    bowl = lambda c: f"M{c + r:g} {cy}A{r:g} {r:g} 0 1 0 {c - r:g} {cy}A{r:g} {r:g} 0 1 0 {c + r:g} {cy}"
    d = []
    cx = 22; d.append(bowl(cx)); st = cx + r; d.append(f"M{st:g} {asc:g}L{st:g} {bot:g}")             # d
    x = st + S / 2 + 7.5; cx = x + 22; d.append(bowl(cx)); st = cx + r; d.append(f"M{st:g} {top:g}L{st:g} {bot:g}")  # a
    x = st + S / 2 + 7.5; rx = x + S / 2; rr = 15                                                       # r
    d.append(f"M{rx:g} {bot:g}L{rx:g} {top + 6:g}M{rx:g} {top + rr:g}A{rr} {rr} 0 0 1 {rx + rr:g} {top:g}L{rx + rr + 3:g} {top:g}")
    x = rx + rr + 3 + S / 2 + 6; bx = x + S / 2                                                         # b
    d.append(f"M{bx:g} {asc:g}L{bx:g} {bot:g}"); cx = bx + r; d.append(bowl(cx))
    end = cx + r + S / 2
    sw, sh = S * 1.35, S * 1.1
    stones = [(end + 6.5 + sw / 2, 60 - sh / 2, sw, sh, -8)]
    return " ".join(d), stones, (-S / 2 + 5.5 - 5.5, 0, end + 6.5 + sw, 60)

def word_ar():
    """Arabic "درب", drawn left to right as ب ر د. Same stroke; the dot of the ب is the orange stone."""
    d = ["M5.5 31V46A14 14 0 0 0 19.5 60H60A14 14 0 0 0 74 46V39"]   # ب
    dot = (38, 77)
    rx = 95.5; d.append(f"M{rx:g} 34V52A16 16 0 0 1 {rx - 16:g} 68")    # ر
    dL = 115; dR = dL + 30                                               # د
    d.append(f"M{dR - 20:g} 26L{dR - 2:g} 46A10 10 0 0 1 {dR - 8:g} 60H{dL:g}")
    sw, sh = S * 1.35, S * 1.1
    stones = [(dot[0], dot[1], sw, sh, -8)]
    return " ".join(d), stones, (0, 26 - S / 2, dR + S / 2, dot[1] + sh / 2 + 0.5)

def word_paths(lang, ink, accent, tx=0, ty=0, cls=False):
    d, stones, _ = word_en() if lang == "en" else word_ar()
    fill = ' class="top"' if cls else f' fill="{accent}"'
    out = (f'<g transform="translate({tx:.2f} {ty:.2f})">'
           f'<path d="{d}" fill="none" stroke="{ink}" stroke-width="{S}" stroke-linecap="round" stroke-linejoin="round"/>')
    for cx, cy, w, h, t in stones:
        out += f'<path{fill} d="{pebble(cx, cy, w, h, t, 0.05)}"/>'
    return out + "</g>"

def svg(vb, body, title, w=None, h=None, extra=""):
    size = f' width="{w:g}" height="{h:g}"' if w else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"{size} role="img" aria-label="{title}">'
            f'<title>{title}</title>{extra}{body}</svg>\n')

def write(name, content):
    with open(os.path.join(OUT, name), "w") as f:
        f.write(content)

def layouts():
    """Positions for every lockup, in one place. Returns dict of (viewBox, parts)."""
    x0, y0, x1, y1 = bbox(MARK); mw, mh = x1 - x0, y1 - y0
    _, _, en = word_en(); _, _, ar = word_ar()
    L = {}
    # horizontal, Latin: mark left, sits on the baseline, 1.3x the word height
    k = 78 / mh; mwk = mw * k; gap = mwk * 0.34
    ox, oy = -x0 * k, 60 - y1 * k
    wx = mwk + gap + S / 2
    top = oy + y0 * k
    L["en"] = (f"0 {top:.2f} {wx + en[2]:.2f} {60 - top:.2f}", [("mark", k, ox, oy), ("en", wx, 0)])
    # horizontal, Arabic: word left, mark on the right (Arabic reads from the right)
    k2 = 64 / mh; mwk2 = mw * k2; gap2 = mwk2 * 0.34
    mx = ar[2] + gap2 - x0 * k2; my = 60 - y1 * k2
    top2 = my + y0 * k2; W2 = ar[2] + gap2 + mwk2
    L["ar"] = (f"0 {top2:.2f} {W2:.2f} {ar[3] - top2:.2f}", [("ar", 0, 0), ("mark", k2, mx, my)])
    # bilingual, stacked: mark above, "darb." and "درب" on one baseline
    gapw = 46
    W3 = en[2] + gapw + ar[2]
    k3 = 112 / mh; mwk3 = mw * k3
    mx3 = (W3 - mwk3) / 2 - x0 * k3; my3 = -y0 * k3
    base = mh * k3 + 26 + 60   # baseline of the words
    L["bi"] = (f"0 0 {W3:.2f} {base - 60 + ar[3]:.2f}",
               [("mark", k3, mx3, my3), ("en", 0, base - 60), ("ar", en[2] + gapw, base - 60)])
    return L

def render(parts, ink, accent, cls=False):
    out = ""
    for p in parts:
        if p[0] == "mark":
            _, k, ox, oy = p
            if cls:
                n = len(MARK)
                out += "".join(f'<path class="{"top" if i == n - 1 else "st"}" d="{pebble(*s[:6], sx=k, ox=ox, oy=oy)}"/>' for i, s in enumerate(MARK))
            else:
                out += mark_paths(MARK, ink, accent, sx=k, ox=ox, oy=oy)
        else:
            out += word_paths(p[0], ink, accent, tx=p[1], ty=p[2], cls=cls)
    return out

def main():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith(".svg"):
            os.remove(os.path.join(OUT, f))
    x0, y0, x1, y1 = bbox(MARK)
    mw, mh = x1 - x0, y1 - y0
    vb = f"{x0:.2f} {y0:.2f} {mw:.2f} {mh:.2f}"
    T = "Darb"

    write("darb-mark.svg", svg(vb, mark_paths(MARK, BASALT, BLAZE), T, mw * 4, mh * 4))
    write("darb-mark-reverse.svg", svg(vb, mark_paths(MARK, CHALK, BLAZE), T, mw * 4, mh * 4))
    write("darb-mark-mono-black.svg", svg(vb, mark_paths(MARK, "#000", "#000"), T, mw * 4, mh * 4))
    write("darb-mark-mono-white.svg", svg(vb, mark_paths(MARK, "#FFF", "#FFF"), T, mw * 4, mh * 4))

    for lang, name in (("en", "darb-wordmark"), ("ar", "darb-wordmark-ar")):
        _, _, (a, b, c, e) = word_en() if lang == "en" else word_ar()
        wvb = f"{a - S / 2:.2f} {b:.2f} {c - a + S / 2:.2f} {e - b:.2f}"
        for suf, ink in (("", BASALT), ("-reverse", CHALK)):
            write(f"{name}{suf}.svg", svg(wvb, word_paths(lang, ink, BLAZE), "درب" if lang == "ar" else T, (c - a) * 3, (e - b) * 3))

    for key, name in (("en", "darb-logo-horizontal"), ("ar", "darb-logo-horizontal-ar"), ("bi", "darb-logo-bilingual")):
        lvb, parts = layouts()[key]
        w, h = map(float, lvb.split()[2:])
        for suf, ink in (("", BASALT), ("-reverse", CHALK)):
            write(f"{name}{suf}.svg", svg(lvb, render(parts, ink, BLAZE), "Darb درب", w * 3, h * 3))

    def icon(bg, ink, top, name, rounded=True):
        size = 1024; kk = 620 / mh
        ix = (size - mw * kk) / 2 - x0 * kk
        iy = (size - mh * kk) / 2 - y0 * kk + 8
        rx = 230 if rounded else 0
        body = f'<rect width="{size}" height="{size}" rx="{rx}" fill="{bg}"/>' + mark_paths(MARK, ink, BLAZE, sx=kk, ox=ix, oy=iy, top=top)
        write(name, svg(f"0 0 {size} {size}", body, "Darb app icon", 512, 512))
    icon(BASALT, CHALK, BLAZE, "darb-app-icon.svg")
    icon(BASALT, CHALK, BLAZE, "darb-app-icon-square.svg", rounded=False)
    icon(BLAZE, BASALT, CHALK, "darb-app-icon-blaze.svg")

    sx0, sy0, sx1, sy1 = bbox(MARK_SMALL)
    side = max(sx1 - sx0, sy1 - sy0) + 4
    fvb = f"{(sx0 + sx1) / 2 - side / 2:.2f} {(sy0 + sy1) / 2 - side / 2:.2f} {side:.2f} {side:.2f}"
    style = f'<style>.i{{fill:{BASALT}}}@media (prefers-color-scheme:dark){{.i{{fill:{CHALK}}}}}</style>'
    paths = "".join(
        f'<path class="i" d="{pebble(*s[:6])}"/>' if i < len(MARK_SMALL) - 1 else f'<path d="{pebble(*s[:6])}" fill="{BLAZE}"/>'
        for i, s in enumerate(MARK_SMALL))
    write("favicon.svg", svg(fvb, paths, T, 32, 32, extra=style))
    write("darb-mark-small.svg", svg(fvb, mark_paths(MARK_SMALL, BASALT, BLAZE), T, 128, 128))
    print("wrote", len([f for f in os.listdir(OUT) if f.endswith(".svg")]), "SVGs")

def inline_svgs():
    """currentColor versions for HTML pages: ink follows CSS color, the orange stones use class "top"."""
    st = lambda stones: "".join(f'<path class="{"top" if i == len(stones) - 1 else "st"}" d="{pebble(*s[:6])}"/>' for i, s in enumerate(stones))
    x0, y0, x1, y1 = bbox(MARK); mw, mh = x1 - x0, y1 - y0
    sx0, sy0, sx1, sy1 = bbox(MARK_SMALL); side = max(sx1 - sx0, sy1 - sy0) + 4
    out = {
        "mark": f'<svg viewBox="{x0:.2f} {y0:.2f} {mw:.2f} {mh:.2f}" aria-hidden="true">{st(MARK)}</svg>',
        "small": f'<svg viewBox="{(sx0 + sx1) / 2 - side / 2:.2f} {(sy0 + sy1) / 2 - side / 2:.2f} {side:.2f} {side:.2f}" aria-hidden="true">{st(MARK_SMALL)}</svg>',
    }
    for lang in ("en", "ar"):
        _, _, (a, b, c, e) = word_en() if lang == "en" else word_ar()
        out["word_" + lang] = (f'<svg viewBox="{a - S / 2:.2f} {b:.2f} {c - a + S / 2:.2f} {e - b:.2f}" role="img" aria-label="{"درب" if lang == "ar" else "Darb"}">'
                               f'{word_paths(lang, "currentColor", None, cls=True)}</svg>')
    for key, (lvb, parts) in layouts().items():
        out["lockup_" + key] = f'<svg viewBox="{lvb}" role="img" aria-label="Darb درب">{render(parts, "currentColor", None, cls=True)}</svg>'
    per = []
    for s_ in MARK:
        a, b, c, e = bbox([s_])
        per.append({"role": s_[6], "x0": round(a, 2), "x1": round(c, 2), "y0": round(b, 2), "y1": round(e, 2)})
    out["geo"] = {"vb": [round(x0, 2), round(y0, 2), round(mw, 2), round(mh, 2)], "stones": per}
    return out

if __name__ == "__main__":
    main()

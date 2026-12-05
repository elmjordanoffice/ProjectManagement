"""Builds every Almodeer logo file from one set of numbers.

Run:  python3 brand/tools/build_logo.py
Writes SVGs to brand/logo/. Use export_png.js afterwards for PNGs.
"""
import math, os, json

OUT = os.path.join(os.path.dirname(__file__), "..", "logo")

INK = "#1D1D1F"      # the stones and letters
CLOUD = "#F5F5F7"    # reverse ink, on dark grounds
ORANGE = "#FF5F1A"   # the AI stone
GLOW = ("#FFB23F", "#FF5F1A", "#F2386B")   # amber, orange, rose: the AI stone with depth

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

R_ = (44 - S) / 2; CY_ = 38; TOP_ = 16 + S / 2; BOT_ = 60 - S / 2; ASC_ = S / 2; GAP_ = 7.5

def _bowl(c):
    return f"M{c + R_:g} {CY_}A{R_:g} {R_:g} 0 1 0 {c - R_:g} {CY_}A{R_:g} {R_:g} 0 1 0 {c + R_:g} {CY_}"

def word_en():
    """Latin "almodeer." : x-height 16-60, ascenders to 0, baseline 60. The full stop is the orange stone."""
    d = []; x = 0
    c = x + 22; d.append(_bowl(c)); st = c + R_; d.append(f"M{st:g} {TOP_:g}L{st:g} {BOT_:g}"); x = st + S / 2 + GAP_   # a
    lx = x + S / 2; d.append(f"M{lx:g} {ASC_:g}L{lx:g} {BOT_:g}"); x = lx + S / 2 + GAP_                                # l
    m0 = x + S / 2; rm = 12.5                                                                                             # m
    d.append(f"M{m0:g} {TOP_:g}L{m0:g} {BOT_:g}"
             f"M{m0:g} {TOP_ + rm:g}A{rm} {rm} 0 0 1 {m0 + 2 * rm:g} {TOP_ + rm:g}L{m0 + 2 * rm:g} {BOT_:g}"
             f"M{m0 + 2 * rm:g} {TOP_ + rm:g}A{rm} {rm} 0 0 1 {m0 + 4 * rm:g} {TOP_ + rm:g}L{m0 + 4 * rm:g} {BOT_:g}")
    x = m0 + 4 * rm + S / 2 + GAP_
    c = x + 22; d.append(_bowl(c)); x = c + 22 + GAP_                                                                   # o
    c = x + 22; d.append(_bowl(c)); st = c + R_; d.append(f"M{st:g} {ASC_:g}L{st:g} {BOT_:g}"); x = st + S / 2 + GAP_  # d
    for _ in range(2):                                                                                                    # e e
        c = x + 22; ang = math.radians(42)
        d.append(f"M{c - R_:g} {CY_}H{c + R_:g}A{R_:g} {R_:g} 0 1 0 {c + R_ * math.cos(ang):.2f} {CY_ + R_ * math.sin(ang):.2f}")
        x = c + 22 + GAP_ - 1
    rx = x + S / 2; rr = 15                                                                                               # r
    d.append(f"M{rx:g} {BOT_:g}L{rx:g} {TOP_ + 6:g}M{rx:g} {TOP_ + rr:g}A{rr} {rr} 0 0 1 {rx + rr:g} {TOP_:g}L{rx + rr + 3:g} {TOP_:g}")
    end = rx + rr + 3 + S / 2
    sw, sh = S * 1.35, S * 1.1
    stones = [(end + 6.5 + sw / 2, 60 - sh / 2, sw, sh, -8)]
    return " ".join(d), stones, (0, 0, end + 6.5 + sw, 60)

def word_ar():
    """Arabic "المدير", drawn left to right as ر ي | د م ل | ا. Same stroke as the Latin.
    The two dots under the ي are orange stones."""
    d = []
    r0 = 20.5; yx = r0 + 25                                              # ير: ya tooth, ra tail
    d.append(f"M{yx:g} 40V49A11 11 0 0 1 {yx - 11:g} 60H{r0:g}A15 15 0 0 0 {r0 - 15:g} 75")
    sw, sh = S * 1.1, S * 0.92
    stones = [(yx - 13, 77, sw, sh, -8), (yx + 1.5, 77, sw, sh, 6)]
    dL = yx + 5.5 + 13 + 5.5; dR = dL + 28                               # لمد on one baseline
    rm = 10; mx = dR + 25; lx = mx + rm + 5.5 + 8 + 5.5
    d.append(f"M{lx:g} {ASC_:g}V49A11 11 0 0 1 {lx - 11:g} 60H{dL:g}")                     # ل and the baseline
    d.append(f"M{dR - 20:g} 28L{dR - 2:g} 46A10 10 0 0 1 {dR - 8:g} 60")                      # د
    d.append(f"M{mx:g} 60A{rm} {rm} 0 1 1 {mx:g} {60 - 2 * rm}A{rm} {rm} 0 1 1 {mx:g} 60")  # م
    ax = lx + 5.5 + 12 + 5.5; d.append(f"M{ax:g} {ASC_:g}V{BOT_:g}")                          # ا
    return " ".join(d), stones, (0, 0, ax + 5.5, 77 + sh / 2 + 0.5)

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
    k2 = 78 / mh; mwk2 = mw * k2; gap2 = mwk2 * 0.34
    mx = ar[2] + gap2 - x0 * k2; my = 60 - y1 * k2
    top2 = my + y0 * k2; W2 = ar[2] + gap2 + mwk2
    L["ar"] = (f"0 {top2:.2f} {W2:.2f} {ar[3] - top2:.2f}", [("ar", 0, 0), ("mark", k2, mx, my)])
    # bilingual, stacked: mark above, "almodeer." and "المدير" on one baseline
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

# ---------- dimensional stones (app icons, hero) ----------
# Gradients use objectBoundingBox, so one set of defs serves every stone at any scale.
# Shadows are radial-gradient ellipses (no filters), clipped to the stone underneath.
STONE = {"light": ("#56565B", "#1D1D1F"), "dark": ("#FFFFFF", "#AEAEB2"), "tinted": ("#8E8E93", "#48484A")}

def dim_defs(p, mode="light", css=False):
    """Gradient defs. css=True leaves the stone colours to CSS (classes s1/s2) so a page can theme them."""
    a, b = STONE[mode]
    stop = (lambda cls, col: f'<stop offset="{0 if cls == "s1" else 1}" class="{cls}"/>') if css else (lambda cls, col: f'<stop offset="{0 if cls == "s1" else 1}" stop-color="{col}"/>')
    top = (f'<linearGradient id="{p}t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C7C7CC"/></linearGradient>' if mode == "tinted" else
           f'<linearGradient id="{p}t" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="{GLOW[0]}"/><stop offset=".55" stop-color="{GLOW[1]}"/><stop offset="1" stop-color="{GLOW[2]}"/></linearGradient>')
    return (f'<linearGradient id="{p}s" x1="0" y1="0" x2=".25" y2="1">{stop("s1", a)}{stop("s2", b)}</linearGradient>' + top +
            f'<radialGradient id="{p}h" cx=".38" cy=".18" r=".75"><stop offset="0" stop-color="#FFF" stop-opacity=".42"/><stop offset=".55" stop-color="#FFF" stop-opacity=".06"/><stop offset="1" stop-color="#FFF" stop-opacity="0"/></radialGradient>'
            f'<radialGradient id="{p}d"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".6" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>')

def dim_stones(p, stones=None, sx=1, ox=0, oy=0, ground=True, cls=""):
    """Each stone: its shadow on what is below, the stone, a soft highlight. Groups carry class "s" for animation."""
    stones = stones or MARK
    out, n = "", len(stones)
    for i, s_ in enumerate(stones):
        cx, cy, w, h = s_[:4]
        d = pebble(*s_[:6], sx=sx, ox=ox, oy=oy)
        shx, shy, rx, ry = ox + (cx + 1.5) * sx, oy + (cy + h * 0.42) * sx, w * 0.56 * sx, h * 0.42 * sx
        g = f'<g class="s{cls}">'
        if i > 0:
            g += (f'<clipPath id="{p}c{i}"><path d="{pebble(*stones[i - 1][:6], sx=sx, ox=ox, oy=oy)}"/></clipPath>'
                  f'<ellipse clip-path="url(#{p}c{i})" cx="{shx:.2f}" cy="{shy:.2f}" rx="{rx:.2f}" ry="{ry:.2f}" fill="url(#{p}d)"/>')
        elif ground:
            g += f'<ellipse cx="{shx:.2f}" cy="{oy + (cy + h * 0.52) * sx:.2f}" rx="{w * 0.62 * sx:.2f}" ry="{h * 0.34 * sx:.2f}" fill="url(#{p}d)"/>'
        g += f'<path d="{d}" fill="url(#{p}{"t" if i == n - 1 else "s"})"/><path d="{d}" fill="url(#{p}h)"/></g>'
        out += g
    return out

def main():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith(".svg"):
            os.remove(os.path.join(OUT, f))
    x0, y0, x1, y1 = bbox(MARK)
    mw, mh = x1 - x0, y1 - y0
    vb = f"{x0:.2f} {y0:.2f} {mw:.2f} {mh:.2f}"
    T = "Almodeer"

    write("almodeer-mark.svg", svg(vb, mark_paths(MARK, INK, ORANGE), T, mw * 4, mh * 4))
    write("almodeer-mark-reverse.svg", svg(vb, mark_paths(MARK, CLOUD, ORANGE), T, mw * 4, mh * 4))
    write("almodeer-mark-mono-black.svg", svg(vb, mark_paths(MARK, "#000", "#000"), T, mw * 4, mh * 4))
    write("almodeer-mark-mono-white.svg", svg(vb, mark_paths(MARK, "#FFF", "#FFF"), T, mw * 4, mh * 4))

    for lang, name in (("en", "almodeer-wordmark"), ("ar", "almodeer-wordmark-ar")):
        _, _, (a, b, c, e) = word_en() if lang == "en" else word_ar()
        wvb = f"{a - S / 2:.2f} {b:.2f} {c - a + S / 2:.2f} {e - b:.2f}"
        for suf, ink in (("", INK), ("-reverse", CLOUD)):
            write(f"{name}{suf}.svg", svg(wvb, word_paths(lang, ink, ORANGE), "المدير" if lang == "ar" else T, (c - a) * 3, (e - b) * 3))

    for key, name in (("en", "almodeer-logo-horizontal"), ("ar", "almodeer-logo-horizontal-ar"), ("bi", "almodeer-logo-bilingual")):
        lvb, parts = layouts()[key]
        w, h = map(float, lvb.split()[2:])
        for suf, ink in (("", INK), ("-reverse", CLOUD)):
            write(f"{name}{suf}.svg", svg(lvb, render(parts, ink, ORANGE), "Almodeer المدير", w * 3, h * 3))

    BG = {"light": ("#FFFFFF", "#E8E8ED"), "dark": ("#2C2C2E", "#000000"), "tinted": ("#1C1C1E", "#000000")}
    def icon(mode, name, rounded=True):
        size = 1024; kk = 600 / mh
        ix = (size - mw * kk) / 2 - x0 * kk
        iy = (size - mh * kk) / 2 - y0 * kk + 6
        rx = 230 if rounded else 0
        g0, g1 = BG[mode]
        defs = (f'<defs><linearGradient id="ibg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{g0}"/><stop offset="1" stop-color="{g1}"/></linearGradient>'
                + dim_defs("i", mode) + "</defs>")
        body = defs + f'<rect width="{size}" height="{size}" rx="{rx}" fill="url(#ibg)"/>' + dim_stones("i", sx=kk, ox=ix, oy=iy)
        write(name, svg(f"0 0 {size} {size}", body, "Almodeer app icon", 512, 512))
    for mode in ("light", "dark", "tinted"):
        suf = "" if mode == "light" else "-" + mode
        icon(mode, f"almodeer-app-icon{suf}.svg")
        icon(mode, f"almodeer-app-icon{suf}-square.svg", rounded=False)

    # dimensional mark for large digital uses (site heroes, presentations)
    pad = 6
    dvb = f"{x0 - pad:.2f} {y0 - pad:.2f} {mw + 2 * pad:.2f} {mh + 2 * pad:.2f}"
    for mode, suf in (("light", ""), ("dark", "-reverse")):
        write(f"almodeer-mark-dimensional{suf}.svg", svg(dvb, f'<defs>{dim_defs("m", mode)}</defs>' + dim_stones("m"), T, (mw + 2 * pad) * 4, (mh + 2 * pad) * 4))

    sx0, sy0, sx1, sy1 = bbox(MARK_SMALL)
    side = max(sx1 - sx0, sy1 - sy0) + 4
    fvb = f"{(sx0 + sx1) / 2 - side / 2:.2f} {(sy0 + sy1) / 2 - side / 2:.2f} {side:.2f} {side:.2f}"
    style = f'<style>.i{{fill:{INK}}}@media (prefers-color-scheme:dark){{.i{{fill:{CLOUD}}}}}</style>'
    paths = "".join(
        f'<path class="i" d="{pebble(*s[:6])}"/>' if i < len(MARK_SMALL) - 1 else f'<path d="{pebble(*s[:6])}" fill="{ORANGE}"/>'
        for i, s in enumerate(MARK_SMALL))
    write("favicon.svg", svg(fvb, paths, T, 32, 32, extra=style))
    write("almodeer-mark-small.svg", svg(fvb, mark_paths(MARK_SMALL, INK, ORANGE), T, 128, 128))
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
        out["word_" + lang] = (f'<svg viewBox="{a - S / 2:.2f} {b:.2f} {c - a + S / 2:.2f} {e - b:.2f}" role="img" aria-label="{"المدير" if lang == "ar" else "Almodeer"}">'
                               f'{word_paths(lang, "currentColor", None, cls=True)}</svg>')
    for key, (lvb, parts) in layouts().items():
        out["lockup_" + key] = f'<svg viewBox="{lvb}" role="img" aria-label="Almodeer المدير">{render(parts, "currentColor", None, cls=True)}</svg>'
    per = []
    for s_ in MARK:
        a, b, c, e = bbox([s_])
        per.append({"role": s_[6], "x0": round(a, 2), "x1": round(c, 2), "y0": round(b, 2), "y1": round(e, 2)})
    out["mark3d"] = (f'<svg viewBox="{x0:.2f} {y0:.2f} {mw:.2f} {mh:.2f}" aria-hidden="true" overflow="visible">'
                     f'<defs>{dim_defs("h", "light", css=True)}</defs>{dim_stones("h")}</svg>')
    out["geo"] = {"vb": [round(x0, 2), round(y0, 2), round(mw, 2), round(mh, 2)], "stones": per}
    return out

if __name__ == "__main__":
    main()

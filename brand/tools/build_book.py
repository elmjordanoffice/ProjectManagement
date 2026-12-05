"""Builds brand/index.html (the brand book) from book.template.html and the logo geometry.
Run: python3 brand/tools/build_book.py
"""
import os, json, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_logo

def main():
    snip = build_logo.inline_svgs()
    html = open(os.path.join(HERE, "book.template.html")).read()
    vbw = lambda svgtxt: float(svgtxt.split('viewBox="')[1].split('"')[0].split()[2])
    ratio = vbw(snip["word_ar"]) / vbw(snip["word_en"])
    for key, val in (("LOCKUP_EN", snip["lockup_en"]), ("LOCKUP_AR", snip["lockup_ar"]), ("LOCKUP_BI", snip["lockup_bi"]),
                     ("WORD_EN", snip["word_en"]), ("WORD_AR", snip["word_ar"]), ("MARK", snip["mark"]),
                     ("SMALL", snip["small"]), ("GEO", json.dumps(snip["geo"])), ("ARRATIO", f"{ratio:.4f}")):
        html = html.replace("{{" + key + "}}", val)
    assert "{{" not in html
    out = os.path.join(HERE, "..", "index.html")
    open(out, "w").write(html)
    print("wrote", os.path.normpath(out), len(html), "bytes")

if __name__ == "__main__":
    main()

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
    for key, val in (("LOCKUP", snip["lockup"]), ("WORD", snip["word"]), ("MARK", snip["mark"]),
                     ("SMALL", snip["small"]), ("GEO", json.dumps(snip["geo"]))):
        html = html.replace("{{" + key + "}}", val)
    assert "{{" not in html
    out = os.path.join(HERE, "..", "index.html")
    open(out, "w").write(html)
    print("wrote", os.path.normpath(out), len(html), "bytes")

if __name__ == "__main__":
    main()

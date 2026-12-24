"""
Writes the files a browser gets its letters from into assets/letters, out of the ones the apps carry. Both faces are under
the SIL Open Font License, whose text is copied beside them.

Inter is cut to the letters assets/letters/letters.json gives it, with all that they can do (figures of one width, among the
rest). Its licence allows that under the same name. IBM Plex Sans Arabic is never cut: its licence keeps the name "Plex" for
the face as it was made, so it is only packed smaller.

The files are kept in the repository and nothing here runs in a build. After a new version of a face, or a change to
letters.json:

    python3 -m venv /tmp/letters && /tmp/letters/bin/pip install fonttools==4.69.1 brotli==1.2.1
    /tmp/letters/bin/python apps/app/scripts/letters.py

src/theme/letters.test.ts says when that is due, and when a letter the app writes is missing.
"""
import json
import shutil
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import woff2

APP = Path(__file__).resolve().parent.parent
FROM = APP / 'node_modules/@expo-google-fonts'
TO = APP / 'assets/letters'
INTER = ['300Light', '400Regular', '500Medium', '600SemiBold']
PLEX = ['400Regular', '500Medium', '600SemiBold']


def each(ranges):
    for one in ranges:
        first, _, last = one.removeprefix('U+').partition('-')
        yield from range(int(first, 16), int(last or first, 16) + 1)


def cut(source, target, letters):
    options = subset.Options(layout_features=['*'], name_IDs=['*'], notdef_outline=True, flavor='woff2')
    font = subset.load_font(source, options)
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=letters)
    cutter.subset(font)
    subset.save_font(font, target, options)


letters = list(each(json.loads((TO / 'letters.json').read_text())['Inter']))
for weight in INTER:
    cut(FROM / f'inter/{weight}/Inter_{weight}.ttf', TO / f'Inter_{weight}.woff2', letters)
for weight in PLEX:
    woff2.compress(FROM / f'ibm-plex-sans-arabic/{weight}/IBMPlexSansArabic_{weight}.ttf', TO / f'IBMPlexSansArabic_{weight}.woff2')
shutil.copyfile(FROM / 'inter/LICENSE_FONT', TO / 'LICENSE-Inter.txt')
shutil.copyfile(FROM / 'ibm-plex-sans-arabic/LICENSE_FONT', TO / 'LICENSE-IBMPlexSansArabic.txt')
for file in sorted(TO.glob('*.woff2')):
    print(f'{file.name}: {file.stat().st_size / 1000:.0f} kB')

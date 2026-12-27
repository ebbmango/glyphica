"""Cut a font down to the characters the site's content uses, as woff2.

Usage, from apps/web:
    python3 scripts/subset-headword-font.py SOURCE OUTPUT [--face N] [--notice TEXT]

SOURCE is the full font (.ttf, .otf or .ttc; --face picks a face in a .ttc).
The characters come from every .mdx, .json, .ts and .tsx file under
app/content, so rerun it when a lesson or dictionary page adds characters.
--notice writes a modification notice into the font's description field,
as the Arphic Public License asks of changed files.

Sources of the shipped fonts:
  ukai-tw.woff2   AR PL UKai TW (face 2 of ukai.ttc), Debian package
                  fonts-arphic-ukai 0.2.20080216.2-6, Arphic Public License.
                  Second headword font, after TW-Kai; Make Me a Hanzi's
                  graphics.txt, the fallback stroke data, is drawn from it.
  tw-kai-ext-b.woff2  TW-Kai-Ext-B-98_1.ttf (version 11508.01) from Fonts_Kai.zip at
                  www.cns11643.gov.tw/opendata/Fonts_Kai.zip, OFL 1.1
"""

import argparse
import pathlib

from fontTools import subset
from fontTools.ttLib import TTCollection, TTFont

CONTENT = pathlib.Path(__file__).resolve().parent.parent / "app" / "content"


def content_characters() -> set[str]:
    chars: set[str] = set()
    for path in CONTENT.rglob("*"):
        if path.suffix in {".mdx", ".json", ".ts", ".tsx"}:
            chars |= {c for c in path.read_text(encoding="utf-8") if ord(c) >= 0x2E80}
    return chars


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("source")
    parser.add_argument("output")
    parser.add_argument("--face", type=int, default=0)
    parser.add_argument("--notice")
    args = parser.parse_args()

    font = TTCollection(args.source).fonts[args.face] if args.source.endswith(".ttc") else TTFont(args.source)
    cmap = font.getBestCmap()
    wanted = content_characters()
    kept = sorted(c for c in wanted if ord(c) in cmap)

    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=[ord(c) for c in kept])
    subsetter.subset(font)
    if args.notice:
        font["name"].setName(args.notice, 10, 3, 1, 0x409)
    font.flavor = "woff2"
    font.save(args.output)

    missing = "".join(sorted(wanted - set(kept)))
    print(f"{args.output}: {len(kept)} of {len(wanted)} characters; missing: {missing or 'none'}")


if __name__ == "__main__":
    main()

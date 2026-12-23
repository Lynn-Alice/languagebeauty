#!/usr/bin/env python3
"""按网站实际用到的文字裁剪自带字体，输出到 fonts/。

改了页面文案后需要重新运行：
    pip install fonttools brotli
    python3 tools/build_fonts.py <原始字体目录>

原始字体：NotoSansSC.ttf、NotoSerifSC.ttf、Inter.ttf、Gelasio.ttf、
CourierPrime.ttf（github.com/google/fonts 的 ofl 目录），package/ttf/DejaVuSansMono.ttf（npm dejavu-fonts-ttf）。
"""
import html
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "fonts"


def site_text():
    files = [*ROOT.glob("*.html"), *ROOT.glob("js/*.js"), *ROOT.glob("css/*.css")]
    text = "".join(html.unescape(f.read_text(encoding="utf-8")) for f in files)
    # 基本拉丁字符与常用标点总是保留
    base = "".join(map(chr, range(0x20, 0x7F))) + "\u00a0·×–—‘’“”…、。《》「」『』！（），：；？←→↑↓›‹"
    return set(text + base) - set("\n\r\t")


def use_lining_digits(font):
    """把默认数字换成字体自带的等高数字（Gelasio 默认数字高低起伏）。"""
    gsub = font["GSUB"].table
    mapping = {}
    for record in gsub.FeatureList.FeatureRecord:
        if record.FeatureTag != "lnum":
            continue
        for index in record.Feature.LookupListIndex:
            for table in gsub.LookupList.Lookup[index].SubTable:
                table = getattr(table, "ExtSubTable", table)
                mapping.update(getattr(table, "mapping", {}))
    for table in font["cmap"].tables:
        if table.isUnicode():
            for code in range(0x30, 0x3A):
                if code in table.cmap:
                    table.cmap[code] = mapping.get(table.cmap[code], table.cmap[code])


def build(source, name, family, chars, lining=False, lightest=400):
    font = TTFont(source)
    if lining:
        use_lining_digits(font)
    options = subset.Options()
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=[ord(c) for c in chars])
    subsetter.subset(font)
    if "fvar" in font:
        font = instancer.instantiateVariableFont(font, {"wght": (lightest, 700)})
    # 裁剪属于修改，按字体许可证的要求换掉内部名称
    for record in font["name"].names:
        if record.nameID in (1, 4, 16):
            record.string = family
        elif record.nameID in (3, 6, 25):
            record.string = family.replace(" ", "")
    if "CFF " in font:
        cff = font["CFF "].cff
        cff.fontNames = [family.replace(" ", "")]
    font.flavor = "woff2"
    target = OUT / f"{name}.woff2"
    font.save(target)
    print(f"{target.name}: {target.stat().st_size // 1024} KB")


def main():
    src = Path(sys.argv[1])
    OUT.mkdir(exist_ok=True)
    chars = site_text()
    latin = {c for c in chars if ord(c) < 0x2E80}
    build(src / "NotoSansSC.ttf", "sans-sc", "LB Sans SC", chars)
    build(src / "NotoSerifSC.ttf", "serif-sc", "LB Serif SC", chars,
          lightest=500)  # 常规字重比苹果宋体细，最细按 500 渲染
    build(src / "Inter.ttf", "sans", "LB Sans", latin)
    build(src / "Gelasio.ttf", "serif", "LB Serif", latin, lining=True)
    build(src / "CourierPrime.ttf", "code", "LB Typewriter", latin)
    build(src / "package/ttf/DejaVuSansMono.ttf", "mono", "LB Mono", latin)


if __name__ == "__main__":
    main()

# 일본어 글꼴 만들기 (개발자용 도구 – 앱 안에는 포함되지 않음)
#
# Noto Sans JP(무료 글꼴, SIL OFL 1.1)는 한자가 아주 많아서 통째로 넣으면 9MB가 넘는다.
# 그래서 앱이 쓰는 글자만 남겨 작게 만든다:
#   - 히라가나·가타카나 전부, 일본어 문장 부호, 전각 기호
#   - content/ 와 src/ 에 실제로 나오는 한자
# 굵기는 둘: 보통(500)과 굵게(700). (원래 글꼴은 굵기를 바꿀 수 있는 가변 글꼴)
#
# 사용 (콘텐츠에 새 한자가 들어가면 다시 돌린다. npm run check:content 가 빠진 한자를 알려 준다):
#   pip install fonttools brotli
#   python3 scripts/make-jp-font.py <내려받은 NotoSansJP[wght].ttf 경로>
# 원본: https://github.com/google/fonts/tree/main/ofl/notosansjp
import pathlib
import re
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'src' / 'assets' / 'fonts'
KANJI = re.compile(r'[一-鿿㐀-䶿々]')

BASE = set()
for lo, hi in [(0x3000, 0x303F), (0x3041, 0x3096), (0x3099, 0x309F), (0x30A0, 0x30FF), (0xFF01, 0xFF5E)]:
    BASE.update(chr(c) for c in range(lo, hi + 1))


def used_kanji() -> set[str]:
    found: set[str] = set()
    for folder, pattern in [('content', '**/*.json'), ('src', '**/*.ts*')]:
        for path in (ROOT / folder).glob(pattern):
            found.update(KANJI.findall(path.read_text(encoding='utf-8')))
    # 코드 속 정규식의 범위 끝 글자(㐀, 䶿, 鿿)는 진짜 한자가 아니라서 뺀다
    return found - {'\u3400', '\u4dbf', '\u9fff'}


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit('사용: python3 scripts/make-jp-font.py <NotoSansJP[wght].ttf>')
    source = sys.argv[1]
    kanji = used_kanji()
    chars = BASE | kanji
    for weight in (500, 700):
        font = TTFont(source)
        font = instancer.instantiateVariableFont(font, {'wght': weight})
        options = subset.Options()
        options.flavor = 'woff2'
        options.layout_features = ['*']
        options.name_IDs = ['*']
        options.notdef_outline = True
        sub = subset.Subsetter(options)
        sub.populate(unicodes=[ord(c) for c in chars])
        sub.subset(font)
        target = OUT / f'NotoSansJP-{weight}.woff2'
        font.flavor = 'woff2'
        font.save(target)
        print(f'만듦: {target.relative_to(ROOT)} ({target.stat().st_size // 1024}KB)')
    # 검사기가 "글꼴에 없는 한자"를 찾을 수 있게 들어 있는 한자 목록을 남긴다
    (OUT / 'noto-jp-kanji.txt').write_text(''.join(sorted(kanji)) + '\n', encoding='utf-8')
    print(f'한자 {len(kanji)}자 + 가나·기호 {len(BASE)}자')


main()

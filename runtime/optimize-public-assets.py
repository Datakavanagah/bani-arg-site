"""Generate bounded public image variants. Originals remain available for downloads.

Run with Python + Pillow; optional fontTools[woff] creates local WOFF2 fonts.
No user-uploaded objects or databases are read or modified.
"""
from pathlib import Path
from PIL import Image, ImageOps

assets = Path(__file__).resolve().parents[1] / 'dist' / 'client' / 'assets'

def webp(source, target, width, quality=82):
    with Image.open(assets / source) as original:
        image = ImageOps.exif_transpose(original).convert('RGBA' if 'A' in original.getbands() else 'RGB')
        image.thumbnail((width, width * 4), Image.Resampling.LANCZOS)
        image.save(assets / target, 'WEBP', quality=quality, method=6)
    print(f'{target}: {(assets / target).stat().st_size} bytes')

for width in (640, 1024, 1536):
    webp('hero-panorama-v2.png', f'hero-panorama-{width}.webp', width)
for source, target, width in [
    ('bani-arg-logo-light.png', 'bani-arg-logo-light-small.webp', 360),
    ('bani-arg-logo.png', 'bani-arg-logo-small.webp', 320),
    ('partner-fukatis-transparent.png', 'partner-fukatis-small.webp', 320),
    ('partner-bank-karafarin.png', 'partner-bank-karafarin-small.webp', 640),
    ('saman-masterplan-card.png', 'saman-masterplan-card.webp', 1000),
    ('saman-karafarin-agreement.png', 'saman-karafarin-agreement.webp', 1200),
]:
    webp(source, target, width, 86)
with Image.open(assets / 'bani-arg-logo.png') as original:
    image = original.convert('RGBA')
    image.thumbnail((64, 64), Image.Resampling.LANCZOS)
    image.save(assets / 'favicon-small.png', optimize=True)

try:
    from fontTools.ttLib import TTFont
    for name in ('IRYekan', 'IRYekanBold'):
        font = TTFont(assets / 'fonts' / f'{name}.ttf')
        font.flavor = 'woff2'
        font.save(assets / 'fonts' / f'{name}.woff2')
        print(f'{name}.woff2: {(assets / "fonts" / f"{name}.woff2").stat().st_size} bytes')
except ImportError:
    print('fontTools/brotli unavailable; image variants completed.')

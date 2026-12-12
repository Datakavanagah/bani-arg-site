"""Convert a Poppler-rendered plan PNG to web variants, keeping the complete drawing."""
import sys
from pathlib import Path
from PIL import Image

image = Image.open(sys.argv[1]).convert('RGB')
destination = Path(__file__).resolve().parents[1] / 'dist/client/assets'
for width, suffix in [(1273, ''), (640, '-640')]:
    variant = image.copy()
    variant.thumbnail((width, 2400), Image.Resampling.LANCZOS)
    variant.save(destination / f'saman-masterplan-20261212{suffix}.webp', 'WEBP', quality=88, method=6)

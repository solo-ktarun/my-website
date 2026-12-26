"""Prepares photos for the Photos section.

  python3 tools/photo.py some/photo.jpg [more ...]

Each photo is saved twice in src/assets/photos (large) and src/assets/photos/small (phones), without its location or camera data.
Then add one entry to PHOTOS in src/App.jsx. Blur faces and number plates before running this.
"""
import io
import sys
from pathlib import Path
from PIL import Image, ImageCms, ImageOps

out = Path(__file__).resolve().parent.parent / 'src/assets/photos'
(out / 'small').mkdir(parents=True, exist_ok=True)
for name in sys.argv[1:]:
    im = ImageOps.exif_transpose(Image.open(name))
    if im.info.get('icc_profile') and im.mode == 'RGB':  # phones save in a wider colour range: bring it to the one the web uses
        im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(im.info['icc_profile'])), ImageCms.createProfile('sRGB'))
    im = im.convert('RGB')
    print(f"['{Path(name).stem}', 'Name', 'What is in the photo', 'Your story.', {round(im.width / im.height, 3)}],")
    for folder, width, height, quality in ((out, 1600, 1500, 74), (out / 'small', 860, 1000, 70)):
        small = im.copy()
        small.thumbnail((width, height), Image.LANCZOS)
        to = folder / (Path(name).stem + '.webp')
        limit = 240e3 if folder == out else 90e3
        while True:                                      # leaves and flowers are heavy: give up a little quality before size
            small.save(to, quality=quality, method=6)
            if to.stat().st_size <= limit or quality <= 45:
                break
            quality -= 6
        print(to.relative_to(out), small.size, f'{to.stat().st_size // 1024} KB')

"""앱을 처음 여는 기기에서 3D가 준비되는 동안 보여 줄 빈 체육관 사진(assets/gym-계절.webp 네 장)을 찍는다.

쓰는 법: node tools/serve.mjs 를 켜 두고, python3 tools/gym_first.py [주소]
기구나 벽을 고쳤으면 다시 찍는다. 화면 비율은 장면이 차지하는 크기(6.894 x 6.2)와 같아야 3D와 어긋나지 않는다.
"""
import io, os, sys
from PIL import Image
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8080/'
out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/gym-%s.webp')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--force-color-profile=srgb', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 490, 'height': 441}, device_scale_factor=2)
    for name, month in (('winter', 1), ('spring', 4), ('summer', 7), ('autumn', 10)):
        pg.goto(base + f'tools/scene.html?still&bare&n=0&hour=14&month={month}&sets=none')
        pg.wait_for_function('window.ready === true', timeout=60000)
        im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
        im.save(out % name, quality=72, method=6)
        print(name, im.size, f'{os.path.getsize(out % name) / 1024:.0f}KB')
    b.close()

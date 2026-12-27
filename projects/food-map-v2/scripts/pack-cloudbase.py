"""Pack the static site for CloudBase static hosting (free tier default domain).

Contents: app/* + pages/guide.html + pages/feedback.html + pages/guide-assets/*
Output: workspace .scratch/app-upload.zip (forward-slash arcnames).
"""
import os
import zipfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
APP = os.path.join(ROOT, 'projects', 'food-map-v2', 'app')
PAGES = os.path.join(ROOT, 'projects', 'food-map-v2', 'pages')
OUT = os.path.join(ROOT, '.scratch', 'app-upload.zip')


def main():
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    count = 0
    with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
        for base, _, files in os.walk(APP):
            for name in files:
                path = os.path.join(base, name)
                arc = os.path.relpath(path, APP).replace(os.sep, '/')
                z.write(path, arc)
                count += 1
        for name in ('guide.html', 'feedback.html'):
            z.write(os.path.join(PAGES, name), name)
            count += 1
        assets = os.path.join(PAGES, 'guide-assets')
        for base, _, files in os.walk(assets):
            for name in files:
                path = os.path.join(base, name)
                arc = 'guide-assets/' + os.path.relpath(path, assets).replace(os.sep, '/')
                z.write(path, arc)
                count += 1
    print(f'{count} files -> {OUT} ({os.path.getsize(OUT)} bytes)')


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Run outside a socket-restricted sandbox: real Chrome captures, then two builds."""
from pathlib import Path
from PIL import Image
import hashlib
import os
import subprocess
import tempfile
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
CHROME = Path(os.environ.get('CHROME_BIN', '~/.cloakbrowser/chromium-156.0.8078.47.8-pro/chrome')).expanduser()
SCENES = ['day', 'dusk', 'night', 'dawn']


def output_manifest():
    return {str(p.relative_to(ROOT / 'out')): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted((ROOT / 'out').rglob('*')) if p.is_file()}


def main():
    if not CHROME.is_file():
        raise RuntimeError('Chrome missing: set CHROME_BIN to its executable path.')
    subprocess.run(['node', 'tests/survival.mjs'], cwd=ROOT, check=True)
    with tempfile.TemporaryDirectory(prefix='emberfall-capture-') as work:
        temporary = Path(work)
        with (temporary / 'server.log').open('w+') as log:
            server = subprocess.Popen(['node', 'serve.ts'], cwd=ROOT, stdout=log, stderr=log)
            try:
                for _ in range(30):
                    if server.poll() is not None:
                        log.seek(0)
                        raise RuntimeError('Server could not start: ' + log.read())
                    try:
                        with urllib.request.urlopen('http://localhost:8080/', timeout=.5) as response:
                            if response.status == 200:
                                break
                    except OSError:
                        time.sleep(.1)
                else:
                    raise RuntimeError('Local server did not become ready.')
                (ROOT / 'screenshots').mkdir(exist_ok=True)
                for index, scene in enumerate(SCENES + ['interactive'], 1):
                    png = temporary / f'shot-{scene}.png'
                    url = 'http://localhost:8080/?seed=1'
                    if scene != 'interactive':
                        url += '&shot=' + scene
                    args = [str(CHROME), '--headless=new', '--disable-gpu', '--no-sandbox',
                            '--user-data-dir=' + str(temporary / 'profile'), '--single-process',
                            '--no-zygote', '--window-size=1280,720', '--hide-scrollbars',
                            '--virtual-time-budget=8000', '--dump-dom', '--screenshot=' + str(png), url]
                    result = subprocess.run(args, cwd=ROOT, text=True, capture_output=True, timeout=45)
                    if result.returncode != 0:
                        raise RuntimeError(f'Chrome {scene} exit {result.returncode}: {result.stderr[-2000:]}')
                    if 'data-ready="true"' not in result.stdout or 'data-error=' in result.stdout:
                        raise RuntimeError(f'{scene}: game failed browser readiness/error checks: {result.stdout[-2000:]}')
                    with Image.open(png) as image:
                        if image.size != (1280, 720):
                            raise RuntimeError(f'{scene}: wrong dimensions {image.size}')
                        if scene == 'interactive':
                            # This fifth capture is a smoke test, not part of the dossier.
                            image.save('/tmp/emberfall-interactive-smoke.png')
                            print('PASS interactive browser load; no reported JS error')
                        else:
                            destination = ROOT / 'screenshots' / f'{index}-{scene}.jpg'
                            image.convert('RGB').save(destination, 'JPEG', quality=80)
                            size = destination.stat().st_size
                            if size > 256 * 1024:
                                raise RuntimeError(f'{destination.name}: {size} bytes exceeds 256 KiB')
                            print(f'PASS {destination.name}: 1280x720, JPEG quality 80, {size} bytes')
            finally:
                if server.poll() is None:
                    server.terminate()
                    server.wait(timeout=5)
    env = dict(os.environ, MAKEFUN_BOT_DIR='.', MAKEFUN_OUTPUT_DIR='out')
    first = None
    for attempt in [1, 2]:
        subprocess.run(['node', 'main.ts'], cwd=ROOT, env=env, check=True)
        current = output_manifest()
        if attempt == 1:
            first = current
        elif current != first:
            raise RuntimeError('The two build outputs differ.')
        print(f'PASS build {attempt}: exit 0, {len(current)} output files')
    print('PASS all output paths and file bytes identical across both builds')
    print('Dossier SHA256:', first['dossier.json'])
    print('Submission is a separate operation; no git or account action was performed.')


if __name__ == '__main__':
    main()

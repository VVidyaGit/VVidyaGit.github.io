"""Run at repo root. pip install edge-tts==7.4.2 mutagen imageio-ffmpeg
python tools/generate-voices.py [--proxy http://127.0.0.1:17891] [--jobs 5]
python tools/generate-voices.py --check  # local only, full decode and inventory
"""
import argparse
import asyncio
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import random
import subprocess

import imageio_ffmpeg
from mutagen.mp3 import MP3

VOICE = dict(voice="zh-CN-XiaoxiaoNeural", rate="+12%", pitch="+1Hz", volume="+0%")
ROOT = Path("public/assets/audio/voice")
INDEX = Path("src/data/voiceIndex.json")
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def key(text):
    recipe = json.dumps([VOICE, text], ensure_ascii=False, sort_keys=True)
    return sha256(recipe.encode()).hexdigest()[:20]


def validate(data):
    info = MP3(BytesIO(data)).info
    if not (info.sample_rate == 24000 and info.channels == 1 and info.bitrate == 48000
            and info.length > 0.15 and len(data) % 144 == 0):
        raise ValueError(info.pprint())
    decoded = subprocess.run([FFMPEG, '-v', 'error', '-xerror', '-threads', '1', '-i', 'pipe:0',
                              '-f', 's16le', 'pipe:1'], input=data, capture_output=True, check=True).stdout
    if len(decoded) != len(data) * 8 or not any(decoded):
        raise ValueError('Incomplete decode')
    return info.length


async def synthesize(text, proxy):
    import edge_tts
    stream = edge_tts.Communicate(text=text, **VOICE, proxy=proxy, connect_timeout=12, receive_timeout=25)
    data = bytearray()
    async for chunk in stream.stream():
        if chunk['type'] == 'audio':
            data.extend(chunk['data'])
    return bytes(data)


async def main(args):
    lines = json.loads(subprocess.check_output(['node', 'tools/voice-lines.mjs']))
    index = {label: key(text) for label, text in lines.items()}
    unique = {key(text): text for text in lines.values()}
    assert len(unique) == len(set(lines.values()))
    manifest = json.dumps(dict(sorted(index.items())), ensure_ascii=False, indent=2) + '\n'
    if args.check and INDEX.read_text(encoding='utf8') != manifest:
        raise ValueError("Voice index out of date")
    ROOT.mkdir(parents=True, exist_ok=True)
    gate = asyncio.Semaphore(args.jobs)
    completed = 0
    failures = []
    print(f'{len(lines)} keys, {len(unique)} recordings, {args.jobs} jobs', flush=True)

    async def process(digest, text):
        nonlocal completed
        path = ROOT / (digest + '.mp3')
        async with gate:
            if path.exists():
                try:
                    await asyncio.to_thread(validate, path.read_bytes())
                    completed += 1
                    return
                except Exception:
                    if args.check:
                        raise
            if args.check:
                raise FileNotFoundError(path)
            for attempt in range(6):
                try:
                    data = await synthesize(text, args.proxy)
                    await asyncio.to_thread(validate, data)
                    tmp = path.with_suffix('.part')
                    tmp.write_bytes(data)
                    tmp.replace(path)
                    completed += 1
                    if completed % 25 == 0:
                        print(f'{completed}/{len(unique)}', flush=True)
                    return
                except Exception as exc:
                    print(f'{digest} try {attempt + 1}: {type(exc).__name__} {str(exc)[:60]}', flush=True)
                    if attempt < 5:
                        await asyncio.sleep(2**attempt + random.random())
            failures.append(text)

    await asyncio.gather(*(process(k, v) for k, v in unique.items()))
    if failures:
        raise RuntimeError(f'Retry to resume. Failed: {failures}')
    extra = [p for p in ROOT.glob('*.mp3') if p.stem not in unique]
    if extra and not args.prune:
        raise ValueError(f'{len(extra)} obsolete recordings. Review before using --prune.')
    if not args.check:
        INDEX.write_text(manifest, encoding='utf8', newline='\n')
        for p in extra:
            if len(p.stem) == 20 and all(c in '0123456789abcdef' for c in p.stem):
                p.unlink()
    assert {p.name for p in ROOT.iterdir()} == {k + '.mp3' for k in unique}
    size = sum(p.stat().st_size for p in ROOT.glob('*.mp3'))
    print(f'Validated {completed} MP3, {size} bytes, {size / 6000:.3f}s')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--proxy')
    parser.add_argument('--jobs', type=int, default=5, choices=range(1, 9))
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true')
    mode.add_argument('--prune', action='store_true')
    asyncio.run(main(parser.parse_args()))

"""Record every character line (scripts/voice/character-lines.json) with the Kokoro voice model.
Usage: python3 scripts/voice/gen_characters.py MODEL.onnx VOICES.bin  — only changed lines are re-recorded."""
import json, sys, os, hashlib, subprocess, tempfile
import soundfile as sf
from kokoro_onnx import Kokoro
model, voices = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
outdir = os.path.join(here, '..', '..', 'public', 'assets', 'voice', 'characters')
os.makedirs(outdir, exist_ok=True)
lines = json.load(open(os.path.join(here, 'character-lines.json')))
mpath = os.path.join(here, 'character-manifest.json')
manifest = json.load(open(mpath)) if os.path.exists(mpath) else {}
k = Kokoro(model, voices)
for key, L in lines.items():
    pitch = L.get('pitch', 1)
    sig = hashlib.sha1(f"{L['voice']}|{L['speed']}|{L['text']}".encode()).hexdigest() + ('' if pitch == 1 else f'|p{pitch}')
    mp3 = os.path.join(outdir, f'{key}.mp3')
    if manifest.get(key) == sig and os.path.exists(mp3):
        continue
    lang = 'en-gb' if L['voice'].startswith('b') else 'en-us'
    samples, sr = k.create(L['text'], voice=L['voice'], speed=L['speed'], lang=lang)
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
        sf.write(w.name, samples, sr)
        # a higher 'pitch' raises the voice and its tone together (younger-sounding), keeping the same speed
        af = [] if pitch == 1 else ['-af', f'asetrate={sr}*{pitch},aresample={sr},atempo={1/pitch:.4f}']
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', w.name, *af, '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '64k', mp3], check=True)
    manifest[key] = sig
    json.dump(manifest, open(mpath, 'w'), indent=1)
    print(key, round(len(samples) / sr, 1), 's', flush=True)

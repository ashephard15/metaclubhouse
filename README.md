# Time Explorers VR — Meta Quest & WebXR Project

A Vite + React + TypeScript + Three.js WebXR game for **Meta Quest 3** (and desktop browsers). Explore three zones, inspect 12 artifacts, read their field notes and answer a quiz to add each one to your Explorer collection.

## Zones
| Zone | Artifacts |
|---|---|
| **Clubhouse** (start): a magical tree-house library where every adventure begins | Explorer's Compass, Time Map, Oil Lantern, Field Journal |
| **Ancient Egypt Arrival**: the Nile c. 1500 BCE, with pyramids, Sphinx, market stall, stone path and torch-lit portals | Golden Scarab, Ankh, Papyrus Scroll, Canopic Jar, plus three discoveries with inspection art: **Bastet Cat Statue**, **Hieroglyphic Tablet**, **Nile Scroll Map** |
| **Nile Fossil Exhibit**: museum hall open to the river | Ammonite, Crocodile Skull, Trilobite, Basilosaurus Tooth |
| **Nile River Voyage**: on the deck of a boat in mid-river (return through the portal behind you) | Steering Oar, Nilometer, Shaduf, Papyrus Reeds, Fishing Net |
| **Great Pyramid of Giza**: on the plateau in front of Khufu's pyramid (return through the portal behind you) | Limestone Block, Copper Chisel, Cubit Rod, White Casing Stone, Pyramidion |

The Clubhouse has one Time Portal (the painted stone archway). It sends the explorer to their current mission: Ancient Egypt, then the Nile Fossil Exhibit, the Nile River Voyage and the Great Pyramid. Read the Mission Jar on the table to see it. Each destination has one stone arch back to the Clubhouse: the flowered ankh arch in Egypt, the fossil arch at the Nile. Answering an artifact's quiz adds it to your **Backpack** (25 items). Progress is saved in the browser. A welcome sign in Egypt and field-guide easels in the Clubhouse and Egypt open info panels with their artwork.

## Controls
**Quest 3:** point a controller and pull the trigger to inspect artifacts, answer quizzes, use portals, or teleport by pointing at the floor. Left stick = smooth walk, right stick = snap-turn, **B or Y = backpack**. Hand-tracking pinch also works.

**Desktop:** drag to look around, use WASD or the arrow keys to walk, click to interact, press **B** for the backpack and Esc to close a panel. The top-right buttons jump between zones.

## Play on your Quest 3
**Option A: GitHub Pages (easiest).** In the repo go to *Settings → Pages → Build and deployment → Source: GitHub Actions*. Every push to `main` then deploys automatically to
`https://ashephard15.github.io/metaclubhouse/`. Open that URL in the Quest Browser and press **ENTER VR**.

**Option B: local network.**
```bash
npm install
npm run dev:quest     # HTTPS dev server (WebXR requires HTTPS)
```
Open `https://<your-computer-ip>:5173` in the Quest Browser. Accept the self-signed certificate warning, then press **ENTER VR**.

Desktop-only development: `npm run dev` → http://localhost:5173.

## Project structure
- `src/game/Engine.ts`: renderer, WebXR session, controllers/hands, locomotion, raycast interaction, game state
- `src/game/zones.ts`: scenery and portal layout for each zone
- `src/game/models.ts`: procedural 3D stand-in models for every artifact
- `src/game/InfoPanel.ts`: in-world field-note + quiz panel (same panel in VR and on desktop)
- `src/game/sfx.ts`: synthesized sound effects
- `src/components/VRSceneCanvas.tsx`, `src/App.tsx`: React mount and desktop HUD
- `src/data/artifacts.ts`: artifact metadata, field notes, quizzes, cutout filenames

## Art assets
- **`public/assets/inspection/`**: inspection images shown beside the field note on a hinged frame, aspect ratio preserved: `egypt_bastet_statue.png`, `egypt_hieroglyphic_tablet.png`, `egypt_nile_discovery.png` (the three Egypt discoveries) and `egypt_welcome_sign.png` (welcome sign). Set an artifact's `inspectImage` in `src/data/artifacts.ts` to add more.
- **`public/assets/references/`**: environment references used as flat framed pictures (not spherical panoramas): `treehouse_hub_reference.png`, `egypt_arrival_reference.png`.
- **`public/assets/cutouts/`**: transparent PNGs for all 12 quiz artifacts (trimmed, max 1024 px). They replace the stand-in 3D models in the world and show as backpack thumbnails. The three set-piece Egypt discoveries keep their 3D models.
- **`public/assets/panoramas/`**: equirectangular 360° backdrops, one per zone (`treehouse_hub_360.jpg`, `egypt_marketplace_portal_360.jpg`, `nile_fossil_marketplace_360.jpg`). Each wraps a 40 m sphere around the play area. The floor, stands, artifacts, portals and signs stay real 3D geometry inside it, and distant 3D scenery is turned off. Remove a zone's `panorama` field in `src/data/artifacts.ts` to switch back to the all-3D scenery, or change `panoramaYaw` to rotate the view. They are 7096×3548, AI-upscaled 4× from 1774×887 originals. Panoramas should be 2:1 and between 4096×2048 and 8192×4096 for Quest 3.
- **`meta-store-submission/`**: Meta Horizon Store covers, icon and concept screenshots. Replace the screenshots with real in-game captures before submitting, because Meta requires screenshots to show actual app content without extra overlays.

## Testing status
Tested in desktop Chrome: all six zones, portals, doorways, quizzes, backpack and saved progress. Live build: https://ashephard15.github.io/metaclubhouse/. The WebXR paths (controllers, hands, teleport, snap-turn, in-headset backpack) are being tested on Meta Quest 3.

## Narration
A teacher voice reads every artifact panel and its quiz, cheers correct answers and encourages another try. Clips live in `public/assets/voice/` and are generated with the open-source Kokoro voice model:
```bash
node scripts/voice/export.mjs            # collects every line from src/data/artifacts.ts
python3 scripts/voice/generate.py kokoro-v1.0.onnx voices-v1.0.bin af_heart   # re-records only changed lines
```
Model files: https://github.com/thewh1teagle/kokoro-onnx/releases (model-files-v1.0). Players can turn the voice off with the Voice button.

## 3D museum models
`public/assets/models/*.glb` come from the **Egyptian Ancient Relics** pack by Alexander Elert (Unity Asset Store, licensed by the project owner). They were converted from the pack's FBX meshes and Basecolor textures (shrunk to 1024 px) and normalised to 1 unit tall with the base at the origin; the game scales each one to real size (`modelHeight` on artifacts, `height` on props). `src/data/modelAspects.json` stores each model's width/depth ratio.

### Adding more 3D models
`scripts/assets/to_glb.py` converts .blend / .fbx / .obj / .glb files into compact game-ready GLBs (textures shrunk to 1024 px WebP, model normalised to 1 unit tall). It runs with Blender's Python module (`pip install bpy` in a Python 3.13 venv):
```bash
python to_glb.py Lantern_01_4k.blend public/assets/models/lantern-01.glb
python fix_glb.py public/assets/models/lantern-01.glb   # removes glass/sheen effects that hide solid parts
```
Then add the model's width/depth ratio to `src/data/modelAspects.json` and reference it with `model:` in `src/data/artifacts.ts`. The lantern is "Lantern 01" from Poly Haven (CC0).

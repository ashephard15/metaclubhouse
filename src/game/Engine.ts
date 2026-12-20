import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { PanoramaBackdrop, roomPoint, type RoomShape } from './panorama';
import { PuzzlePanel, type PuzzleView } from './PuzzlePanel';
import { ZONE_VIEWS, type SceneView, type ViewSpot, type ViewProp } from '../data/views';
import { MYSTERY, NAME_ORDER, NAME_REVEAL, TOMB_MET, TOMB_OPEN, type MysteryStep, type SymbolId } from '../data/mystery';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import MODEL_ASPECTS from '../data/modelAspects.json';

/** Camera height the panoramas were painted from (metres). */
const EYE_HEIGHT = 1.6;
import { XRControllerModelFactory } from 'three/examples/jsm/webxr/XRControllerModelFactory.js';
import { XRHandModelFactory } from 'three/examples/jsm/webxr/XRHandModelFactory.js';
import { ARTIFACTS, TOOL_USE, ZONES, artifactsInZone, type ToolKind, infoPointsInZone, propsInZone, type Artifact, type InfoPoint, type ZoneId } from '../data/artifacts';
import { buildArtifactModel, pedestal, roundTable, std } from './models';
import { buildZone, PORTALS, SPAWN, WALK_AREA } from './zones';
import { layoutPositions } from './layout';

const MISSION_ORDER: ZoneId[] = ['egypt', 'nile', 'camp', 'whales', 'river', 'pyramid', 'tomb'];
/** Direction of the painted portal in the Clubhouse panorama, degrees right of straight ahead at spawn. */
const CLUB_PORTAL_DEG = 70;
import { InfoPanel } from './InfoPanel';
import { MissionPanel, type MissionChoice } from './MissionPanel';
import { ToolKit } from './Tools';
import { DevicePanel, type DeviceContent } from './DevicePanel';
import { DialoguePanel } from './DialoguePanel';
import { sayKey } from '../data/sayKey';
import { MathBoard, BOARD_H } from './MathBoard';
import { EnergyPickup, drawDeben } from './EnergyPickup';
import { ScalePanel } from './ScalePanel';
import { FishingPanel } from './FishingPanel';
import { FISH_LINES } from '../data/fishing';
import { JournalPanel } from './JournalPanel';
import { HUNT_FINDS, KIT_FLAG, HUNT_STARTED, HUNT_LINES, foundFlag, BURIED, BURIED_DONE, revealedFlag, gridToPx, pxToGrid, GRID, MEASURE_TOLERANCE, type HuntFind } from '../data/hunt';
import { ShopPanel } from './ShopPanel';
import { SHOPS, type ShopItem } from '../data/shop';
import { CHARACTERS, CLUES, LOCKS, charactersInZone, type Character, type MathVisual, type Topic } from '../data/characters';
import { BackpackPanel } from './BackpackPanel';
import { CanvasPlane, makeLabel, roundRect, wrapText } from './canvasText';
import { Sfx } from './sfx';
import { Narrator } from './narrator';
import { KioskScreen } from './KioskScreen';
import { RadioPanel } from './RadioPanel';
import { WhalePanel } from './WhalePanel';
import { CasePanel, type CaseMode } from './CasePanel';
import { ADVENTURE, SERIES } from '../data/adventure';
import { track, gameChanged, type GameEvent } from '../online/tracker';
import { PracticePanel, type PracticeProgress } from './PracticePanel';
import { PointerBeam } from './Pointer';
import { SKILL } from '../data/practice';
import { savePractice, type Assignment } from '../online/student';
import { CASE, CASE_BADGE, CASE_LINES, EVIDENCE, EVIDENCE_ITEM, DENIALS as DENIALS_TEXT, type EvidenceId } from '../data/case';
import { HINTS_ALL, HINT_DONE, type Cond, type Hint } from '../data/hints';
import { type Gender, PLAYER_NAME, THOUGHTS, PLAYER_PHONE, MILESTONES, contactsFor, CONTACTS_ART, type Contact, FRIEND_STUCK, ZONE_SCIENCE, ZONE_MATH } from '../data/story';
import { type WhaleMode, WHALE_FLAGS, WHALE_RECORDS, WHALE_REWARD, photoFlag } from '../data/whales';
import { WHALE_RADIO, TRUNK_UNLOCKED } from '../data/expedition';
import { ExpeditionPanel, type ExpMode } from './ExpeditionPanel';
import { DigPanel } from './DigPanel';
import { buildHandProc, thickCutout } from './handModels';
import { EXP, HINTS, SPECIMENS, BADGES } from '../data/expedition';

export interface GameState {
  zone: ZoneId;
  discovered: string[];
  inXR: boolean;
  inspecting: string | null;
  backpackOpen: boolean;
  voiceOn: boolean;
  /** Explorer tool in your hand. */
  tool: ToolKind | null;
  /** Treasure held in your hand. */
  item?: string | null;
  /** Short tip shown on screen (e.g. it's too dark). */
  hint: string | null;
  hearts: number;
  energy: number;
  energyBars: number;
  /** Deben (copper weights Egyptians traded with), earned by helping people and spent at the market. */
  deben: number;
  /** Things bought to keep, such as gifts. */
  pouch: Record<string, number>;
}

type Hit =
  | { kind: 'artifact'; artifact: Artifact; point: THREE.Vector3 }
  | { kind: 'portal'; target: ZoneId | 'mission'; point: THREE.Vector3 }
  | { kind: 'info'; info: InfoPoint; point: THREE.Vector3 }
  | { kind: 'panel'; object: THREE.Object3D; point: THREE.Vector3 }
  | { kind: 'club'; action: string; point: THREE.Vector3; box?: [number, number, number, number] }
  | { kind: 'character'; character: Character; point: THREE.Vector3 }
  | { kind: 'spot'; index: number; point: THREE.Vector3 }
  | { kind: 'mystery'; step: MysteryStep; point: THREE.Vector3 }
  | { kind: 'floor'; point: THREE.Vector3 };

const STORAGE_KEY = 'time-explorers-progress-v1';
const BASE = import.meta.env.BASE_URL;
const UP = new THREE.Vector3(0, 1, 0);

interface ControllerRig {
  target: THREE.XRTargetRaySpace;
  pointer: PointerBeam;
  /** The aim, smoothed so a shaky hand doesn't make the dot jitter. */
  aim: THREE.Quaternion;
  /** What was pointed at when the trigger went down: the click goes there, even if pressing tilts the controller. */
  pressHit?: Hit | null;
  reticle: THREE.Mesh;
  source: XRInputSource | null;
  hovered: Hit | null;
  grip: THREE.Group;
  /** A panel held with the grip button: it follows the pointer at this distance. */
  grab?: { group: THREE.Object3D; dist: number; offset: THREE.Vector3 } | null;
  /** Trigger held down (for brushing at the dig). */
  held?: boolean;
}

/** The "Can you give me a hint?" question every character answers. */
const HINT_TOPIC: Topic = { ask: 'Can you give me a hint?', say: '', game: 'hint' };

export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  rig = new THREE.Group();
  vrButton: HTMLElement;

  private zoneGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private floor: THREE.Mesh | null = null;
  private artifactNodes: { artifact: Artifact; node: THREE.Group; ring: THREE.Mesh; baseY: number }[] = [];
  private infoNodes: THREE.Object3D[] = [];
  private flames: THREE.Object3D[] = [];
  private backpack = new BackpackPanel();
  private missions = new MissionPanel();
  private chosenMission: ZoneId | null = null;
  private tools = new ToolKit();
  private mapMode = false;
  private pointerRay = new THREE.Ray();
  private baseLight = { hemi: 1, sun: 1 };
  private hintPlane = new CanvasPlane(1024, 300, 1.1);
  /** The player's thought bubble (self-talk), just below eye level. */
  private thoughtPlane = new CanvasPlane(1100, 220, 1.0);
  private thoughtQueue: { id: string; text: string }[] = [];
  private thoughtUntil = 0;
  private thoughtPlaying = false;
  private seenThoughts = new Set<string>((() => { try { return JSON.parse(localStorage.getItem('time-explorers-thoughts') ?? '[]') as string[]; } catch { return []; } })());
  /** Who the player is (chosen at the start): girl or boy, and a name. */
  private player: { gender: Gender; name: string } | null = (() => { try { const p = JSON.parse(localStorage.getItem('time-explorers-player') ?? 'null') as { gender: Gender } | null; return p ? { gender: p.gender, name: PLAYER_NAME[p.gender] } : null; } catch { return null; } })();
  private phoneMode: 'contacts' | 'call' | 'who' = 'contacts';
  private callWith: Contact | null = null;
  private milestoneOrder: string[] = (() => { try { return JSON.parse(localStorage.getItem('time-explorers-milestones') ?? '[]') as string[]; } catch { return []; } })();
  private phone = new DevicePanel('phone');
  private tablet = new DevicePanel('tablet');
  private tabletTab = 0;
  private lookPage = 0;
  private hubTargets: THREE.Object3D[] = [];
  private hubItems = new Map<string, THREE.Object3D>();
  /** Twinkles on the things you can pick up in the Clubhouse, so they stand out. */
  private hubGlows = new Map<string, THREE.Sprite>();
  private hubArt: HubArtPiece[] = [];
  private hubSwirl: THREE.Mesh | null = null;
  private bagPage = 0;
  private hubGroup: THREE.Group | null = null;
  private hubSize: { w: number; h: number; d: number } | null = null;
  private hubCalibrated = false;
  private hubBaseY = 1.6;
  /** Walking up close in a scene picture: zoom (s) about a point (cx, cy in picture units), eased from → to. */
  private zoomFrom = { s: 1, cx: 0, cy: 0 };
  private zoomGoal = { s: 1, cx: 0, cy: 0 };
  private zoomT0 = -1;
  private hudNodes: THREE.Object3D[] = [];
  private zoomNow() {
    if (this.zoomT0 < 0) return this.zoomGoal;
    const u = Math.min(1, (performance.now() / 1000 - this.zoomT0) / 0.45);
    if (u >= 1) { this.zoomT0 = -1; return this.zoomGoal; }
    const e = u * u * (3 - 2 * u), a = this.zoomFrom, b = this.zoomGoal;
    // ease the scale geometrically so the walk feels steady
    const sc = a.s * Math.pow(b.s / a.s, e);
    return { s: sc, cx: a.cx + (b.cx - a.cx) * e, cy: a.cy + (b.cy - a.cy) * e };
  }
  /** Walk up to a box in the picture (1920 × 1080 pixels). Returns false if already there. */
  private walkTo(box: [number, number, number, number] | null) {
    const sz = this.hubSize;
    if (!sz || !this.view) return false;
    let goal = { s: 1, cx: 0, cy: 0 };
    if (box) {
      let [x0, y0, x1, y1] = box;
      let bw = (x1 - x0) * 1.25, bh = (y1 - y0) * 1.25;
      if (bw / bh < 16 / 9) bw = (bh * 16) / 9; else bh = (bw * 9) / 16;
      const s = THREE.MathUtils.clamp(1920 / bw, 1, 2.2);
      const mx = (sz.w / 2) * (1 - 1 / s), my = (sz.h / 2) * (1 - 1 / s);
      const cx = THREE.MathUtils.clamp((((x0 + x1) / 2) / 1920 - 0.5) * sz.w, -mx, mx);
      const cy = THREE.MathUtils.clamp((0.5 - ((y0 + y1) / 2) / 1080) * sz.h, -my, my);
      goal = s < 1.08 ? goal : { s, cx, cy };
    }
    const g = this.zoomGoal;
    if (Math.abs(g.s - goal.s) < 0.03 && Math.abs(g.cx - goal.cx) < 0.05 && Math.abs(g.cy - goal.cy) < 0.05) return false;
    this.zoomFrom = this.zoomNow();
    this.zoomGoal = goal;
    this.zoomT0 = performance.now() / 1000;
    this.sfx.click();
    return true;
  }
  private chestReady = true;
  private thumbs = new Map<string, HTMLImageElement>();
  private dialogue = new DialoguePanel();
  private board = new MathBoard();
  private scale = new ScalePanel();
  private fishing = new FishingPanel();
  private journal = new JournalPanel();
  private exp = new ExpeditionPanel();
  private radio = new RadioPanel();
  private whale = new WhalePanel();
  private practice = new PracticePanel();
  /** Practice missions the teacher has sent (signed-in students only). */
  private assignments: Assignment[] = [];
  private practiceOpen: Assignment | null = null;
  private casePanel = new CasePanel();
  private dig = new DigPanel();
  private shop = new ShopPanel();
  private topicPage = 0;
  /** The buttons on screen right now: a topic, the gift, or 'more' (next page). */
  private shownTopics: ({ t: Topic; i: number } | 'more' | 'gift')[] = [];
  private pickups: EnergyPickup[] = [];
  /** Where the open conversation sits, so the math board and rewards can go in the free space beside it. */
  private talkLayout: { pos: THREE.Vector3; fwd: THREE.Vector3; right: THREE.Vector3; charX: number; offset: number; halfW: number; gap: number; visHalf: number; side: number; S: number } | null = null;
  private spotNodes: THREE.Object3D[] = [];
  private puzzle = new PuzzlePanel();
  /** Flat scene view (2D picture) currently shown, if this place uses pictures instead of 3D. */
  private view: { id: string; group: THREE.Group; mat: THREE.MeshBasicMaterial; img?: HTMLImageElement } | null = null;
  private viewImages = new Map<string, HTMLImageElement>();
  private artSparks: { id: string; flag?: string; node: THREE.Sprite }[] = [];
  private mysteryNodes: THREE.Object3D[] = [];
  private sparkles: { step: MysteryStep; node: THREE.Object3D }[] = [];
  private puzzleState: { step: MysteryStep; q: number; cartouche: SymbolId[] } | null = null;
  private currentSpot = 0;
  private glide: { from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number } | null = null;
  private characterNodes: THREE.Object3D[] = [];
  /** Animated stand-ups: redraw with the open or closed mouth, gentle breathing. */
  private charViews = new Map<string, { card: CanvasPlane; draw: (open: boolean) => void; open: boolean; phase: number }>();
  /** 3D characters: face shapes for talking and blinking, plus bones for idle motion. */
  private char3d = new Map<string, { root: THREE.Object3D; face: THREE.Mesh[]; jaw?: THREE.Bone; head?: THREE.Bone; spine?: THREE.Bone; jawRest?: THREE.Quaternion; headRest?: THREE.Quaternion; mixer?: THREE.AnimationMixer; acts?: Record<string, THREE.AnimationAction>; cur?: string; greetLen?: number; greetUntil?: number; talkCount?: number; talkIdx?: number; prop?: THREE.Object3D; propScale?: THREE.Vector3; propShow?: number; holdsProp?: boolean; talking?: boolean; hips?: THREE.Bone; hipsRest?: THREE.Vector3; hipsRestQ?: THREE.Quaternion; facing?: { bone: THREE.Bone; rest: THREE.Quaternion }[]; nextBlink: number; mouth: number; shape: number; nextShape: number }>();
  private speaking: { id: string; until: number; mouthUntil: number; boundaries: boolean; audio?: boolean } | null = null;
  private flags = new Set<string>(((f: string[]) => (f.includes('trunk-open') ? [...f, 'trunk-unlocked'] : f))(JSON.parse((() => { try { return localStorage.getItem('time-explorers-flags') ?? '[]'; } catch { return '[]'; } })()) as string[]));
  private asked = new Set<string>(JSON.parse((() => { try { return localStorage.getItem('time-explorers-asked') ?? '[]'; } catch { return '[]'; } })()) as string[]);
  /** Open task inside a conversation: which topic's answer choices are showing. */
  private pendingTask: number | null = null;
  private buttonWasDown = new Map<XRInputSource, boolean>();
  private portalNodes: { target: ZoneId; node: THREE.Group; swirl: THREE.Mesh }[] = [];
  private labels: CanvasPlane[] = [];
  private panel = new InfoPanel();
  private raycaster = new THREE.Raycaster();
  private controllers: ControllerRig[] = [];
  private clock = new THREE.Clock();
  private sfx = new Sfx();
  narrator = new Narrator();
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private textureLoader = new THREE.TextureLoader();
  private gltf = new GLTFLoader();
  private modelCache = new Map<string, Promise<THREE.Object3D>>();
  private backdrop = new PanoramaBackdrop(EYE_HEIGHT, SPAWN);
  private panoToken = 0;
  private panoTextures = new Map<string, THREE.Texture>();

  // desktop input
  private keys = new Set<string>();
  private yaw = 0;
  private pitch = 0;
  private dragging = false;
  private dragDist = 0;
  private mouse = new THREE.Vector2(-10, -10);
  private desktopHover: Hit | null = null;

  // xr locomotion
  private snapCooldown = 0;
  private portalCooldown = 1;

  state: GameState;
  private listeners = new Set<(s: GameState) => void>();

  constructor(private container: HTMLElement) {
    this.state = { zone: 'treehouse', discovered: this.loadProgress(), inXR: false, inspecting: null, backpackOpen: false, voiceOn: true, tool: null, hint: null, ...this.loadVitals() };

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType('local-floor');
    this.renderer.xr.setFoveation(1);
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(70, container.clientWidth / container.clientHeight, 0.05, 400);
    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(0, 1.6, 0);
    this.rig.add(this.camera);
    this.scene.add(this.backdrop.group);
    this.scene.add(this.rig, this.zoneGroup, this.dynamicGroup, this.panel.group, this.backpack.group, this.missions.group, this.phone.group, this.tablet.group, this.dialogue.group, this.puzzle.group, this.board.group, this.scale.group, this.shop.group, this.journal.group, this.exp.group, this.dig.group, this.radio.group, this.whale.group, this.casePanel.group, this.practice.group, this.fishing.group);
    window.addEventListener('pagehide', () => this.claimPickups()); // never lose an earned Energy Bar

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444422, 1.2);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    this.sun.position.set(8, 14, 6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
    this.scene.add(this.hemi, this.sun);

    this.vrButton = VRButton.createButton(this.renderer, {
      optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking', 'layers'],
    });

    this.state = { ...this.state, voiceOn: this.narrator.enabled };
    this.setupControllers();
    this.setupDesktopInput();
    this.loadZone('treehouse');

    this.renderer.xr.addEventListener('sessionstart', () => {
      this.camera.position.set(0, 0, 0);
      this.camera.rotation.set(0, 0, 0);
      this.hubCalibrated = false;
      this.panel.hide();
      this.backpack.hide();
      this.setState({ inXR: true, inspecting: null, backpackOpen: false });
      this.applyDarkness();
    });
    this.renderer.xr.addEventListener('sessionend', () => {
      this.camera.position.set(0, 1.6, 0);
      this.camera.rotation.set(this.pitch, this.yaw, 0);
      this.rig.rotation.set(0, 0, 0);
      this.setState({ inXR: false });
      this.onResize();
    });

    window.addEventListener('resize', this.onResize);
    this.renderer.setAnimationLoop(this.tick);
  }

  // ---------------- state ----------------
  subscribe(fn: (s: GameState) => void) {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }
  private setState(p: Partial<GameState>) {
    this.state = { ...this.state, ...p };
    this.listeners.forEach((l) => l(this.state));
  }
  private loadProgress(): string[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const ids = raw ? (JSON.parse(raw) as string[]) : [];
      return ids.filter((id) => ARTIFACTS.some((a) => a.id === id));
    } catch {
      return [];
    }
  }
  private saveProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state.discovered)); } catch { /* storage unavailable */ }
  }
  resetProgress() {
    this.tools.putAway();
    this.backpack.setHeld(null);
    this.flags.clear(); this.asked.clear(); this.seenThoughts.clear();
    this.milestoneOrder = []; this.chosenMission = null; this.chestReady = true; this.bagPage = 0;
    try {
      for (const k of ['flags', 'asked', 'thoughts', 'milestones', 'hints', 'mission', 'vitals']) localStorage.removeItem(`time-explorers-${k}`);
    } catch { /* storage unavailable */ }
    // a fresh start: full hearts and energy, 3 Energy Bars, no deben
    this.setVitals({ hearts: 5, energy: 5, energyBars: 3, deben: 0, pouch: {} });
    this.setState({ discovered: [], tool: null });
    this.saveProgress();
    this.refreshRings();
    if (this.state.zone === 'treehouse') this.loadZone('treehouse');
    else this.applyDarkness();
  }

  /** Volumes from the title screen's settings (voices and sound effects), or everything off when muted. */
  applySettings(st: { voice: number; sfx: number; muted: boolean }) {
    const v = st.muted ? 0 : st.voice;
    this.narrator.setVolume(v);
    this.voice.volume = Math.max(0, Math.min(1, v));
    this.sfx.setVolume(st.muted ? 0 : st.sfx);
  }

  toggleVoice() {
    this.narrator.setEnabled(!this.narrator.enabled);
    this.setState({ voiceOn: this.narrator.enabled });
  }

  // ---------------- zones ----------------
  travelTo(zone: ZoneId) {
    this.mapMode = false;
    this.narrator.stop();
    this.missions.hide();
    this.phone.hide(); this.sfx.stopRing();
    this.tablet.hide();
    this.dialogue.hide();
    this.board.hide();
    this.topicPage = 0;
    this.scale.hide();
    this.fishing.hide(); this.fishTopic = null;
    this.shop.hide();
    this.journal.hide();
    this.claimPickups();
    this.stopVoice();
    this.characterNodes = [];
    this.char3d.clear();
    this.spotNodes = [];
    this.mysteryNodes = [];
    this.sparkles = [];
    this.puzzle.hide();
    this.puzzleState = null;
    this.glide = null;
    this.charViews.clear();
    this.speaking = null;
    this.hubArt = [];
    this.hubSwirl = null;
    this.hubTargets = [];
    this.hubGroup = null;
    this.hubGlows.clear();
    this.hubItems.clear();
    this.panel.hide();
    this.backpack.hide();
    this.loadZone(zone);
    this.sfx.portal();
  }

  private disposeTree(obj: THREE.Object3D) {
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else if (mat) { (mat as THREE.MeshBasicMaterial).map?.dispose(); mat.dispose(); }
    });
  }

  private loadZone(id: ZoneId) {
    if (id === 'treehouse') this.maybeAskWho();
    this.disposeTree(this.zoneGroup);
    this.disposeTree(this.dynamicGroup);
    this.zoneGroup.clear();
    this.dynamicGroup.clear();
    this.labels = [];
    this.artifactNodes = [];
    this.portalNodes = [];
    this.infoNodes = [];

    const z = ZONES[id];
    this.view = null;
    if (ZONE_VIEWS[id]) { this.loadViewZone(id); return; }
    const pano = !!z.panorama;
    this.scene.background = new THREE.Color(z.sky);
    this.scene.fog = pano ? null : new THREE.Fog(z.fog, id === 'nile' ? 20 : 30, id === 'egypt' ? 160 : 90);
    const indoorDim = id === 'nile' && !pano;
    this.hemi.color.set(id === 'treehouse' && pano ? 0xffe2b8 : indoorDim ? 0xfff0dd : 0xffffff);
    this.hemi.intensity = indoorDim ? 1.0 : pano ? 2.6 : 1.3; // painted scenes are bright; light 3D models to match
    this.sun.intensity = indoorDim ? 0.6 : id === 'treehouse' && pano ? 1.4 : pano ? 2.6 : id === 'egypt' ? 3 : 2.4;
    this.baseLight = { hemi: this.hemi.intensity, sun: this.sun.intensity };
    this.setPanorama(z.panorama, z.panoramaYaw ?? 0, z.floorReach, z.room);

    const { group, floor } = buildZone(id, pano);
    this.floor = floor;
    this.zoneGroup.add(group);

    // Zone title sign
    if (!z.panorama) { // with a panorama the HUD shows the zone name; no floating title
      const title = makeLabel(z.name, 2.6);
      title.mesh.position.set(0, 3.5, -6.9);
      this.labels.push(title);
      this.dynamicGroup.add(title.mesh);
    }
    const lay = layoutPositions(id);
    const place = <T extends { position: [number, number, number] }>(o: T, key?: string): T => {
      const at = key ? lay.get(key) : undefined;
      return at ? { ...o, position: [at[0], o.position[1], at[1]] } : o;
    };
    for (const p0 of propsInZone(id)) {
      const p = place(p0, p0.id);
      const g = p.model
        ? this.model3d(p.model, p.height)
        : this.sprite(`props/${p.image}.png`, p.height, { flat: p.flat, billboard: !p.fixed && !p.flat, shadow: !p.fixed && !p.flat && p.position[1] === 0 });
      g.position.set(...p.position);
      if (p.fixed || p.model) g.lookAt(SPAWN.x, p.position[1], SPAWN.z);
      if (p.model && p.turn) g.rotateY(THREE.MathUtils.degToRad(p.turn));
      this.dynamicGroup.add(g);
    }

    if (id !== 'tomb') for (const a of artifactsInZone(id)) this.spawnArtifact(place(a, a.id)); // tomb treasures are earned by solving its mystery
    for (const p of PORTALS[id]) this.spawnPortal(p.target, p.position, id);
    if (id === 'treehouse') this.spawnHub();
    // Doorways painted in the panoramas: pyramid entrance straight ahead; tomb exit is the corridor behind you
    // A glowing portal in front of the pyramid's doorway leads into the tomb; the same portal waits behind you inside
    if (id === 'pyramid') this.spawnPortal('tomb', [SPAWN.x, 0, SPAWN.z - 6.2], 'pyramid', "Enter the Pharaoh's Tomb");
    if (id === 'tomb') this.spawnPortal('pyramid', [SPAWN.x - 1.75, 0, SPAWN.z + 5.4], 'tomb', 'Back outside to the Pyramid');
    for (const p of infoPointsInZone(id)) this.spawnInfoPoint(place(p, p.id));
    for (const c of charactersInZone(id)) this.spawnCharacter(c);
    this.spawnSpots(z.spots ?? [[0, 0]]);
    if (id === 'tomb') this.spawnMystery();
    this.flames = [];
    group.traverse((o) => { if (o.userData.flame) this.flames.push(o); });

    // reset player
    this.rig.position.copy(SPAWN);
    this.rig.rotation.set(0, 0, 0);
    if (!this.renderer.xr.isPresenting) {
      this.yaw = 0;
      this.pitch = id === 'treehouse' ? 0 : -0.08; // the hub picture lines up with the view at eye level
      this.camera.rotation.set(this.pitch, this.yaw, 0);
    }
    this.portalCooldown = 2;
    if (id === 'treehouse' && this.state.zone !== 'treehouse') { this.chestReady = true; this.setVitals({ hearts: 5 }); } // rest at home
    this.setState({ zone: id, inspecting: null, backpackOpen: false });
    this.applyDarkness();
    this.drawHub();
  }

  /**
   * 360° backdrop on a large inward-facing sphere centred on the play area at eye height.
   * The 3D floor and all interactive objects sit inside it, so WebXR depth and movement are preserved.
   */
  private setPanorama(path: string | undefined, yawDeg: number, reach?: number, room?: RoomShape) {
    const token = ++this.panoToken; // ignore loads that finish after the player has moved on
    this.backdrop.hide();
    if (!path) return;
    const cached = this.panoTextures.get(path);
    const show = (tex: THREE.Texture) => (room ? this.backdrop.showRoom(tex, yawDeg, room) : this.backdrop.show(tex, yawDeg, reach));
    if (cached) { show(cached); return; }
    this.textureLoader.load(`${BASE}assets/${path}`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      this.panoTextures.set(path, tex);
      if (token === this.panoToken) show(tex);
    });
  }



  /** A 3D museum model (public/assets/models/<slug>.glb) scaled to `height` metres, base at y=0. Fills in when loaded. */
  private model3d(slug: string, height: number, shadow = true): THREE.Group {
    const g = new THREE.Group();
    if (!this.modelCache.has(slug)) {
      this.modelCache.set(slug, this.gltf.loadAsync(`${BASE}assets/models/${slug}.glb`).then((res) => {
        res.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; }
        });
        return res.scene;
      }));
    }
    void this.modelCache.get(slug)!.then((scene) => {
      const inst = scene.clone(true);
      inst.scale.setScalar(height);
      g.add(inst);
    }).catch(() => { /* missing model: nothing shown */ });
    if (shadow) {
      const [ax, , az] = (MODEL_ASPECTS as Record<string, number[]>)[slug] ?? [0.5, 1, 0.5];
      const blob = this.blobShadow(Math.max(0.3, ax * height * 1.3), Math.max(0.25, az * height * 1.3));
      g.add(blob);
    }
    return g;
  }

  private blobShadow(w: number, d: number): THREE.Mesh {
    if (!this.blobTex) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const ctx = c.getContext('2d')!;
      const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, 'rgba(0,0,0,0.45)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      this.blobTex = new THREE.CanvasTexture(c);
    }
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.006;
    blob.scale.set(w, d, 1);
    blob.userData.noBillboard = true;
    return blob;
  }

  private blobTex: THREE.Texture | null = null;

  /** A transparent PNG standing on the floor (bottom-anchored), or lying flat. Keeps the image's aspect ratio. */
  private sprite(path: string, height: number, opts: { flat?: boolean; billboard?: boolean; shadow?: boolean; back?: number } = {}): THREE.Group {
    const g = new THREE.Group();
    if (opts.billboard) g.userData.billboard = true;
    if (opts.shadow) {
      if (!this.blobTex) {
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const ctx = c.getContext('2d')!;
        const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        grad.addColorStop(0, 'rgba(0,0,0,0.45)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
        this.blobTex = new THREE.CanvasTexture(c);
      }
      const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false }));
      blob.rotation.x = -Math.PI / 2;
      blob.position.y = 0.006;
      blob.scale.set(height * 0.8, height * 0.45, 1);
      blob.userData.noBillboard = true;
      g.add(blob);
    }
    this.textureLoader.load(`${BASE}assets/${path}`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const img = tex.image as HTMLImageElement;
      const aspect = img.width / img.height;
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, toneMapped: false });
      let plane: THREE.Mesh;
      if (opts.flat) {
        plane = new THREE.Mesh(new THREE.PlaneGeometry(height, height / aspect), mat);
        plane.rotation.x = -Math.PI / 2;
      } else {
        plane = new THREE.Mesh(new THREE.PlaneGeometry(height * aspect, height), mat);
        plane.position.set(0, height / 2, -(opts.back ?? 0));
      }
      plane.userData.infoPoint = g.userData.infoPoint;
      g.add(plane);
    });
    return g;
  }

  private spawnArtifact(a: Artifact) {
    if (a.tool && this.state.discovered.includes(a.id)) return; // already in the backpack
    if (a.hub) return; // placed on the hub picture by spawnHub
    if (a.earned) return; // given for solving a puzzle
    const node = new THREE.Group();
    node.position.set(...a.position);
    if (a.static || a.model) node.lookAt(SPAWN.x, a.position[1], SPAWN.z);
    const standH0 = a.standHeight ?? (a.zone === 'nile' ? 0.8 : 0.75);
    let model: THREE.Object3D;
    if (a.model) {
      // Solid 3D museum scan standing on its stand (or the floor)
      model = this.model3d(a.model, a.modelHeight ?? 0.5, standH0 === 0);
      model.position.y = (a.modelBase ?? standH0) - a.position[1];
      if (a.modelTurn) model.rotation.y = THREE.MathUtils.degToRad(a.modelTurn);
      model.userData.noSpin = !a.modelSpin;
      model.userData.spin = !!a.modelSpin;
    } else {
      model = buildArtifactModel(a.shape, a.color);
      if (a.zone !== 'treehouse') model.scale.setScalar(1.8); // stand-in models read too small next to the painted scenery
    }
    node.add(model);
    node.userData.artifact = a;

    // Swap in the transparent PNG cutout if it has been added to public/assets/cutouts/
    if (!a.model) this.textureLoader.load(
      `${BASE}assets/cutouts/${a.cutout}`,
      (tex) => {
        const img = tex.image as HTMLImageElement;
        if (!img?.width) return;
        tex.colorSpace = THREE.SRGBColorSpace;
        const h = a.cutoutHeight ?? 0.45;
        const w = (h * img.width) / img.height;
        const plane = new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide }),
        );
        plane.userData.billboard = !a.lieFlat;
        if (a.lieFlat) {
          plane.geometry.dispose();
          plane.geometry = new THREE.PlaneGeometry(h, (h * img.height) / img.width);
          plane.rotation.x = -Math.PI / 2;
          plane.userData.noSpin = true;
        }
        // Set pieces stand on their stand (or the ground) instead of floating
        if (a.static) plane.position.y = (a.standHeight ?? 0.75) + h / 2 - a.position[1];
        node.remove(model);
        this.disposeTree(model);
        node.add(plane);
      },
      undefined,
      () => { /* no cutout yet — keep the 3D stand-in */ },
    );

    // Stand under the artifact, styled per zone
    const standH = a.standHeight ?? (a.zone === 'nile' ? 0.8 : 0.75);
    if (standH > 0) {
      const style = { treehouse: [0x8e5a2b, 0.7, false], egypt: [0xc2a26a, 0.6, false], nile: [0x9a7a52, 0.6, true], camp: [0x9a7a52, 0.6, false], river: [0x7a4f2a, 0.55, false], pyramid: [0xd8c39a, 0.6, false], tomb: [0xc9a676, 0.6, false], whales: [0xc9a676, 0.6, false] } as const;
      const [color, width, glass] = style[a.zone];
      const stand =
        a.zone === 'treehouse' ? this.sprite('props/tree-stump.png', standH + 0.12, { billboard: true, shadow: true })
        : a.zone === 'egypt' || a.zone === 'pyramid' || a.zone === 'tomb' ? this.sprite('props/egypt-pedestal.png', standH + 0.06, { billboard: true, shadow: true, back: 0.12 })
        : a.zone === 'nile' ? this.sprite('props/nile-display-stand.png', standH * 2, { billboard: true, shadow: true, back: 0.18 })
        : pedestal(color, standH, width, glass && !a.static);
      stand.position.set(a.position[0], 0, a.position[2]);
      this.dynamicGroup.add(stand);
    }

    const onTable = a.zone === 'treehouse' && standH === 0;
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    if (a.model) {
      const [ax, , az] = (MODEL_ASPECTS as Record<string, number[]>)[a.model] ?? [0.5, 1, 0.5];
      const h = a.modelHeight ?? 0.5;
      size.set(ax * h, h, az * h);
    }
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(Math.max(0.32, Math.max(size.x, size.z) * 0.6), 0.015, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xf7c95c }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(a.position[0], onTable ? 0.815 : standH + 0.02, a.position[2]);
    ring.userData.base = onTable ? 0.4 : 1;

    const label = makeLabel(a.name, 0.85);
    const picH = a.cutoutHeight ?? 0.45;
    label.mesh.position.set(0,
      a.model ? (a.modelBase ?? standH) + (a.modelHeight ?? 0.5) - a.position[1] + 0.18
      : a.static ? standH + picH - a.position[1] + 0.15 : Math.max(box.max.y, picH / 2) + 0.12, 0);
    label.mesh.userData.billboard = true;
    if (!onTable) node.add(label.mesh); // tabletop items rely on their glow ring; the name shows when selected
    this.labels.push(label);

    this.dynamicGroup.add(node, ring);
    this.artifactNodes.push({ artifact: a, node, ring, baseY: a.position[1] });
    this.refreshRings();
  }

  private refreshRings() {
    for (const n of this.artifactNodes) {
      const locked = this.isLocked(n.artifact);
      (n.ring.material as THREE.MeshBasicMaterial).color.set(this.state.discovered.includes(n.artifact.id) ? 0x5be37a : locked ? 0x7f8fb0 : 0xf7c95c);
    }
  }

  /**
   * Clubhouse hub, built from separate painted pieces on the empty treehouse room: logo, status panel,
   * Tools & Menu board, Mission Jar, How to Play board, mission scroll, Time Portal, geocache chest,
   * backpack and the Adventure Loop. The game writes all the words, so they stay sharp and editable.
   * Everything is clickable and glows gold when you point at it. Laid out on a 1920 × 1080 picture.
   */
  private spawnHub() {
    const VW = 1920, VH = 1080, D = 5;
    const H = 2 * D * Math.tan(THREE.MathUtils.degToRad(35)); // fills the 70° desktop view vertically
    const W = (H * VW) / VH;
    const hub = new THREE.Group();
    hub.position.set(SPAWN.x, 1.6, SPAWN.z - D);
    this.dynamicGroup.add(hub);
    this.hubGroup = hub;
    this.hubSize = { w: W, h: H, d: D };
    this.hubCalibrated = false;
    this.hubArt = [];
    const P = (x: number, y: number) => new THREE.Vector2((x / VW - 0.5) * W, (0.5 - y / VH) * H);
    const S = (px: number) => (px / VW) * W;

    // the empty room, with soft edges so it blends into the treehouse all around
    const fade = document.createElement('canvas');
    fade.width = fade.height = 256;
    const fc = fade.getContext('2d')!;
    fc.fillStyle = '#000'; fc.fillRect(0, 0, 256, 256);
    const edge = 10;
    for (let i = 0; i < edge; i++) { const v = Math.round((i / edge) * 255); fc.strokeStyle = `rgb(${v},${v},${v})`; fc.strokeRect(i + 0.5, i + 0.5, 255 - i * 2, 255 - i * 2); }
    fc.fillStyle = '#fff'; fc.fillRect(edge, edge, 256 - edge * 2, 256 - edge * 2);
    const tex = this.textureLoader.load(`${BASE}assets/gui/hub-room.jpg`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, alphaMap: new THREE.CanvasTexture(fade), transparent: true, toneMapped: false, fog: false, depthWrite: false }));
    bg.renderOrder = 1;
    hub.add(bg);

    let z = 0.01;
    const place = (x0: number, y0: number, x1: number, y1: number, m: THREE.Object3D) => {
      const c = P((x0 + x1) / 2, (y0 + y1) / 2);
      m.position.set(c.x, c.y, (z += 0.003));
      m.renderOrder = 2;
      hub.add(m);
      return m;
    };
    const hit = (x0: number, y0: number, x1: number, y1: number, action: string, hoverDraw?: (h: boolean) => void) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(S(x1 - x0), S(y1 - y0)), new THREE.MeshBasicMaterial({ visible: false }));
      m.userData.clubAction = action;
      if (hoverDraw) m.userData.hoverDraw = hoverDraw;
      place(x0, y0, x1, y1, m);
      this.hubTargets.push(m);
      return m;
    };
    /** A painted piece: its picture is drawn into a canvas (with room for the hover glow) plus any words on it. */
    const art = (x0: number, y0: number, x1: number, y1: number, paint: HubPaint, opts: { action?: string; portal?: boolean; px?: number } = {}) => {
      const bw = x1 - x0, bh = y1 - y0, pad = Math.round(Math.min(bw, bh) * 0.08);
      const pw = bw + pad * 2, ph = bh + pad * 2;
      const cw = Math.min(opts.px ?? 1024, Math.round(pw * 1.6)), ch = Math.round((cw * ph) / pw);
      const plane = new CanvasPlane(cw, ch, S(pw));
      const a: HubArtPiece = { plane, paint, hov: false, row: -1, inner: { x: (pad / pw) * cw, y: (pad / ph) * ch, w: (bw / pw) * cw, h: (bh / ph) * ch } };
      place(x0 - pad, y0 - pad, x1 + pad, y1 + pad, plane.mesh);
      if (opts.action) plane.mesh.userData.clubAction = opts.action;
      if (opts.portal) plane.mesh.userData.portal = 'mission';
      if (opts.action || opts.portal) {
        plane.mesh.userData.hoverDraw = (h: boolean) => { a.hov = h; this.paintHubArt(a); };
        this.hubTargets.push(plane.mesh);
      }
      this.hubArt.push(a);
      this.labels.push(plane);
      return a;
    };

    // ---- top row: logo, hearts & energy, mission scroll ----
    art(14, 6, 344, 227, (ctx, r, hov) => this.guiDraw(ctx, 'logo', r, hov), { action: 'about' });
    art(356, 14, 886, 231, (ctx, r, hov) => {
      const st = this.state;
      const R = (fx: number, fy: number) => [r.x + fx * r.w, r.y + fy * r.h] as const;
      // the explorer's portrait sits in the frame's round window
      const [hx0, hy0] = R(0.086, 0.197), [hx1] = R(0.332, 0);
      const rad = (hx1 - hx0) / 2, cx = hx0 + rad, cy = hy0 + (0.799 - 0.197) * r.h / 2;
      const face = this.guiImg('portrait');
      if (face?.complete && face.width) {
        ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, rad * 1.06, 0, Math.PI * 2); ctx.clip();
        const fw = rad * 2.62, fh = (fw * face.height) / face.width;
        ctx.drawImage(face, cx - fw / 2, cy - fh * 0.5, fw, fh);
        ctx.restore();
      }
      this.guiDraw(ctx, 'status-panel', r, hov);
      // hearts in their carved slots
      const slots = [0.4118, 0.5193, 0.6253, 0.7313, 0.8373];
      slots.forEach((fx, i) => {
        const im = this.guiImg(i < st.hearts ? 'heart-full' : 'heart-empty');
        if (!im?.complete || !im.width) return;
        const sw = 0.078 * r.w, sh = 0.31 * r.h, s = Math.min(sw / im.width, sh / im.height) * 0.92;
        const [x, y] = R(fx + 0.0405, 0.41);
        ctx.drawImage(im, x - (im.width * s) / 2, y - (im.height * s) / 2, im.width * s, im.height * s);
      });
      // energy meter
      const [ex0, ey0] = R(0.47, 0.66), [ex1, ey1] = R(0.925, 0.765);
      const full = ((ex1 - ex0) * st.energy) / 5;
      if (full > 0) {
        const g = ctx.createLinearGradient(0, ey0, 0, ey1); g.addColorStop(0, '#b8f56a'); g.addColorStop(0.5, '#5ccf3a'); g.addColorStop(1, '#2f8f25');
        ctx.fillStyle = g; roundRect(ctx, ex0, ey0, full, ey1 - ey0, (ey1 - ey0) / 2); ctx.fill();
      }
      hubText(ctx, `${st.energy} / 5`, (ex0 + ex1) / 2, (ey0 + ey1) / 2, ex1 - ex0, (ey1 - ey0) * 0.75, '#fff8e1', true);
      // the word follows the ribbon's curve
      const [rx, ry] = R(0.213, 0.885);
      arcText(ctx, 'EXPLORER', rx, ry, -0.2 * r.w, 0.19 * r.w, 0.075 * r.h, '#fff3d0');
    }, { action: 'status' });
    art(600, 226, 886, 290, (ctx, r, hov) => {
      this.guiDraw(ctx, 'dialogue-box', r, hov);
      const st = this.state, cy = r.y + r.h / 2, ih = r.h * 0.62;
      const bar = this.guiImg('icon-energy-bar');
      if (bar?.complete && bar.width) ctx.drawImage(bar, r.x + r.w * 0.07, cy - ih / 2, (ih * bar.width) / bar.height, ih);
      hubText(ctx, `× ${st.energyBars}`, r.x + r.w * 0.3, cy, r.w * 0.16, r.h * 0.48, '#fff8e1', true);
      drawDeben(ctx, r.x + r.w * 0.5, cy, ih * 0.42);
      hubText(ctx, `${st.deben} deben`, r.x + r.w * 0.72, cy, r.w * 0.34, r.h * 0.48, '#ffd36b', true);
    }, { action: 'status' });
    art(1560, 10, 1906, 261, (ctx, r, hov) => {
      this.guiDraw(ctx, 'mission-scroll', r, hov);
      // this adventure's name and how far along the player is (the Mission Jar picks the next place)
      const got = this.state.discovered.length, all = ARTIFACTS.length;
      const cx = r.x + r.w * 0.48, M = r.w * 0.56;
      hubText(ctx, `${SERIES} Adventure`.toUpperCase(), cx, r.y + r.h * 0.2, M, r.h * 0.06, '#8a4a1a', true);
      hubWrap(ctx, ADVENTURE.title, cx - M / 2, r.y + r.h * 0.28, M, r.h * 0.13, '#7a2a10', 2, true, 'center');
      const bx = cx - M * 0.42, bw = M * 0.84, by = r.y + r.h * 0.63, bh = r.h * 0.07;
      ctx.fillStyle = 'rgba(90,46,12,0.25)'; roundRect(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
      if (got > 0) { ctx.fillStyle = '#c98a1c'; roundRect(ctx, bx, by, Math.max(bh, (bw * got) / all), bh, bh / 2); ctx.fill(); }
      hubText(ctx, `Treasures: ${got} of ${all}`, cx, r.y + r.h * 0.76, M, r.h * 0.07, '#3a5a1a', true);
      const solved = this.flags.has(CASE.solved);
      hubText(ctx, solved ? 'Mystery solved! ★' : 'Mystery: not solved yet', cx, r.y + r.h * 0.85, M, r.h * 0.06, solved ? '#3a5a1a' : '#6a3a12', true);
    }, { action: 'mission' });

    // ---- Tools & Menu board ----
    const MENU: [string, string, string, string][] = [
      ['menu:backpack', 'icon-backpack', 'Backpack', 'Your treasures'],
      ['menu:magnifier', 'icon-magnifier', 'Magnifying Glass', 'Inspect items'],
      ['menu:tablet', 'icon-tablet', 'Tablet', 'Look up info'],
      ['menu:phone', 'icon-phone', 'Phone', 'Call friends'],
      ['menu:energy', 'icon-energy-bar', 'Energy Bar', 'Restores energy'],
    ];
    const rowsY = [0.328, 0.446, 0.566, 0.684, 0.802];
    const BX0 = 14, BY0 = 248, BX1 = 284, BY1 = 671;
    const board = art(BX0, BY0, BX1, BY1, (ctx, r, hov) => {
      this.guiDraw(ctx, 'menu-board', r, hov);
      hubText(ctx, 'Tools & Menu', r.x + r.w / 2, r.y + r.h * 0.14, r.w * 0.66, r.h * 0.055, '#5a2e0c', true);
      MENU.forEach(([, icon, title, sub], i) => {
        const cy = r.y + rowsY[i] * r.h, x0 = r.x + 0.158 * r.w, x1 = r.x + 0.824 * r.w, hh = 0.09 * r.h;
        if (board.row === i) {
          ctx.save(); ctx.shadowColor = 'rgba(255,215,90,1)'; ctx.shadowBlur = hh * 0.5;
          ctx.strokeStyle = '#ffe28a'; ctx.lineWidth = hh * 0.09; roundRect(ctx, x0, cy - hh / 2, x1 - x0, hh, hh / 2); ctx.stroke();
          ctx.fillStyle = 'rgba(255,230,150,0.35)'; ctx.fill(); ctx.restore();
        }
        const im = this.guiImg(icon);
        const isz = hh * 0.86;
        if (im?.complete && im.width) { const s = isz / Math.max(im.width, im.height); ctx.drawImage(im, x0 + hh * 0.18, cy - (im.height * s) / 2, im.width * s, im.height * s); }
        const tx = x0 + hh * 0.18 + isz + hh * 0.12, tw = x1 - tx - hh * 0.2;
        const label = i === 4 ? `${title} ×${this.state.energyBars}` : title;
        hubText(ctx, label, tx, cy - hh * 0.14, tw, hh * 0.34, '#3a1f0a', true, 'left');
        hubText(ctx, sub, tx, cy + hh * 0.24, tw, hh * 0.24, '#6a4422', false, 'left');
      });
    });
    MENU.forEach(([action], i) => {
      const cy = BY0 + rowsY[i] * (BY1 - BY0), hh = 0.09 * (BY1 - BY0) * 1.15;
      hit(BX0 + 0.15 * (BX1 - BX0), cy - hh / 2, BX0 + 0.83 * (BX1 - BX0), cy + hh / 2, action, (h) => { board.row = h ? i : board.row === i ? -1 : board.row; this.paintHubArt(board); });
    });

    // ---- Mission Jar on the pedestal ----
    art(795, 268, 1125, 702, (ctx, r, hov) => {
      this.guiDraw(ctx, 'mission-jar', r, hov);
      hubText(ctx, 'Mission Jar', r.x + r.w / 2, r.y + r.h * 0.635, r.w * 0.7, r.h * 0.075, '#5a2e0c', true);
      hubText(ctx, 'Choose a Mission!', r.x + r.w / 2, r.y + r.h * 0.71, r.w * 0.66, r.h * 0.045, '#8a4a1a', true);
    }, { action: 'jar' });

    // ---- How to Play ----
    const HOW = ['Grab a mission from the jar.', 'Travel through the Time Portal.', 'Find clues & solve questions.', 'Collect treasures in your backpack!', 'Eat an Energy Bar when tired!'];
    art(1150, 215, 1450, 576, (ctx, r, hov) => {
      this.guiDraw(ctx, 'howto-board', r, hov);
      const a = this.assignments[0], sk = a && SKILL[a.skill];
      if (sk) {
        // a mission from the teacher takes over the board until it's done
        hubText(ctx, 'Teacher\u2019s Mission!', r.x + r.w * 0.5, r.y + r.h * 0.165, r.w * 0.62, r.h * 0.07, '#ffe7b0', true);
        const px = r.x + r.w * 0.12, pw = r.w * 0.76, py = r.y + r.h * 0.27, ph = r.h * 0.66;
        ctx.fillStyle = '#f7e9c6'; roundRect(ctx, px, py, pw, ph, r.w * 0.04); ctx.fill();
        ctx.strokeStyle = hov ? '#ffcc33' : '#b98a3a'; ctx.lineWidth = hov ? r.w * 0.02 : r.w * 0.008; ctx.stroke();
        hubText(ctx, sk.subject.toUpperCase(), r.x + r.w / 2, py + ph * 0.1, pw * 0.8, r.h * 0.035, sk.subject === 'Math' ? '#2b6cb0' : sk.subject === 'Science' ? '#2f7a2f' : '#9c4a12', true);
        hubWrap(ctx, sk.title, px + pw * 0.06, py + ph * 0.17, pw * 0.88, r.h * 0.052, '#5a2e0c', 2, true, 'center');
        const step = Math.min(4, a.progress?.step ?? 0);
        for (let i = 0; i < 4; i++) {
          const cx = r.x + r.w * (0.29 + i * 0.14), cy = py + ph * 0.55, rad = r.w * 0.045;
          ctx.fillStyle = i < step ? '#e2a52b' : i === step ? '#fff6d8' : '#d6c9ae';
          ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = i === step ? '#e2a52b' : '#9a7a4a'; ctx.lineWidth = r.w * 0.008; ctx.stroke();
          hubText(ctx, i < step ? '\u2713' : `${i + 1}`, cx, cy, rad * 1.4, rad * 1.1, i < step ? '#fff' : '#5a2e0c', true);
        }
        if (a.note) hubWrap(ctx, `\u201c${a.note}\u201d`, px + pw * 0.06, py + ph * 0.66, pw * 0.88, r.h * 0.03, '#6b4a2a', 2, false, 'center');
        ctx.fillStyle = hov ? '#3a8a3a' : '#2f7a2f'; roundRect(ctx, px + pw * 0.15, py + ph * 0.83, pw * 0.7, ph * 0.13, ph * 0.065); ctx.fill();
        hubText(ctx, step > 0 ? 'Keep going \u25B6' : 'Start \u25B6', r.x + r.w / 2, py + ph * 0.895, pw * 0.6, r.h * 0.04, '#ffffff', true);
        // a red "!" badge so it is noticed
        ctx.fillStyle = '#d32f2f'; ctx.beginPath(); ctx.arc(r.x + r.w * 0.9, r.y + r.h * 0.1, r.w * 0.06, 0, Math.PI * 2); ctx.fill();
        hubText(ctx, '!', r.x + r.w * 0.9, r.y + r.h * 0.1, r.w * 0.06, r.w * 0.08, '#fff', true);
        return;
      }
      hubText(ctx, 'How to Play', r.x + r.w * 0.5, r.y + r.h * 0.165, r.w * 0.6, r.h * 0.07, '#ffe7b0', true);
      [0.345, 0.474, 0.6, 0.725, 0.855].forEach((fy, i) => {
        const cy = r.y + fy * r.h;
        hubText(ctx, `${i + 1}`, r.x + 0.177 * r.w, cy, r.w * 0.08, r.h * 0.06, '#7a3a10', true);
        hubWrap(ctx, HOW[i], r.x + 0.265 * r.w, cy - r.h * 0.026, r.w * 0.58, r.h * 0.033, '#3a1f0a', 2, true);
      });
    }, { action: 'howto' });

    // ---- Time Portal: a slowly turning swirl inside the stone arch, and the Go! button ----
    const swirlTex = this.textureLoader.load(`${BASE}assets/gui/portal-swirl.webp`);
    swirlTex.colorSpace = THREE.SRGBColorSpace;
    const swirl = new THREE.Mesh(new THREE.CircleGeometry(S(150), 48), new THREE.MeshBasicMaterial({ map: swirlTex, transparent: true, toneMapped: false, fog: false, depthWrite: false }));
    swirl.userData.portal = 'mission';
    place(1520, 375, 1820, 675, swirl);
    this.hubTargets.push(swirl);
    this.hubSwirl = swirl;
    art(1440, 290, 1910, 776, (ctx, r, hov) => this.guiDraw(ctx, 'portal-arch', r, hov), { portal: true });
    // a small sign on the portal step says where it goes (choose the place in the Mission Jar)
    art(1545, 776, 1815, 846, (ctx, r, hov) => {
      this.guiDraw(ctx, 'dialogue-box', r, hov);
      hubText(ctx, 'This portal goes to:', r.x + r.w / 2, r.y + r.h * 0.33, r.w * 0.8, r.h * 0.24, '#ffe7b0', true);
      hubText(ctx, ZONES[this.currentMission()].name, r.x + r.w / 2, r.y + r.h * 0.64, r.w * 0.84, r.h * 0.32, '#fff3c4', true);
    }, { portal: true });

    // ---- geocache chest ----
    art(1310, 840, 1530, 1050, (ctx, r, hov) => {
      const ready = this.chestReady;
      const ch = { x: r.x, y: r.y + r.h * 0.22, w: r.w, h: r.h * 0.78 };
      this.guiDraw(ctx, ready ? 'chest-open' : 'chest-closed', ch, hov);
      ctx.fillStyle = 'rgba(40,24,12,0.88)'; roundRect(ctx, r.x + r.w * 0.12, r.y, r.w * 0.76, r.h * 0.17, r.h * 0.085); ctx.fill();
      hubText(ctx, 'Treasure Chest!', r.x + r.w / 2, r.y + r.h * 0.088, r.w * 0.7, r.h * 0.11, '#ffd36b', true);
      if (ready) { const b = this.guiImg('alert-badge'), bs = r.w * 0.2; if (b?.complete && b.width) ctx.drawImage(b, r.x + r.w * 0.8, r.y + r.h * 0.2, bs, bs); }
    }, { action: 'chest' });

    // ---- backpack with the latest finds ----
    art(14, 690, 314, 964, (ctx, r, hov) => {
      this.paintBag(ctx, r, hov, false);
    }, { action: 'backpack' });
    art(70, 966, 128, 1018, (ctx, r, hov) => this.guiDraw(ctx, 'arrow-left', r, hov), { action: 'bag:prev', px: 256 });
    art(200, 966, 258, 1018, (ctx, r, hov) => this.guiDraw(ctx, 'arrow-right', r, hov), { action: 'bag:next', px: 256 });

    // ---- The Adventure Loop ----
    const LOOP: [string, string][] = [['mission-jar', 'Choose'], ['portal-swirl', 'Travel'], ['icon-magnifier', 'Find Clues'], ['?', 'Answer'], ['icon-backpack', 'Collect'], ['icon-energy-bar', 'Energy'], ['★', 'Learn!']];
    art(560, 836, 1280, 1075, (ctx, r, hov) => {
      this.guiDraw(ctx, 'adventure-loop', r, hov);
      arcText(ctx, 'The Adventure Loop', r.x + r.w * 0.502, r.y + r.h * 0.21, 1.1 * r.w, r.w * 0.34, r.h * 0.12, '#5a2e0c');
      [0.1445, 0.263, 0.381, 0.499, 0.617, 0.734, 0.861].forEach((fx, i) => {
        const [icon, cap] = LOOP[i];
        const last = i === 6, cx = r.x + (last ? 0.866 : fx) * r.w, cy = r.y + (last ? 0.55 : 0.572) * r.h, rad = r.w * (last ? 0.05 : 0.04);
        if (last) { hubText(ctx, cap, cx, cy, rad * 1.55, r.h * 0.085, '#4a2a12', true); return; } // the big gold ring has its own star
        if (icon === '?') hubText(ctx, icon, cx, cy, rad * 1.6, rad * 1.4, '#b8741a', true);
        else { const im = this.guiImg(icon); if (im?.complete && im.width) { const s = (rad * 1.5) / Math.max(im.width, im.height); ctx.drawImage(im, cx - (im.width * s) / 2, cy - (im.height * s) / 2, im.width * s, im.height * s); } }
        // each word on its own little parchment tag, centred under its circle (the painted scroll can't hide it)
        const ty = r.y + r.h * 0.775, tw = r.w * 0.098, th = r.h * 0.085;
        ctx.fillStyle = 'rgba(250,232,190,0.96)'; roundRect(ctx, cx - tw / 2, ty - th / 2, tw, th, th / 2); ctx.fill();
        ctx.strokeStyle = 'rgba(150,100,40,0.7)'; ctx.lineWidth = Math.max(1, th * 0.06); ctx.stroke();
        hubText(ctx, cap, cx, ty, tw * 0.88, r.h * 0.06, '#4a2a12', true);
      });
    }, { action: 'loop' });

    // books on the shelf
    hit(544, 395, 738, 470, 'book');

    // ---- things to pick up, placed around the room (they disappear when collected) ----
    const SPOTS: Record<string, [number, number, number, number, string]> = {
      'oil-lantern': [335, 515, 412, 650, 'gui/icon-lantern.webp'],
      'explorer-compass': [425, 588, 498, 652, 'gui/icon-compass.webp'],
      'explorer-tablet': [508, 590, 636, 652, 'gui/icon-tablet.webp'],
      'hub-ammonite': [648, 596, 738, 652, 'props/hub/ammonite.png'],
      'hub-figurine': [598, 472, 655, 556, 'props/hub/idol.png'],
      'magnifying-glass': [400, 702, 500, 795, 'gui/icon-magnifier.webp'],
      'hub-coin': [700, 655, 768, 715, 'props/hub/coin.png'],
      'hub-key': [1146, 655, 1222, 712, 'props/hub/key.png'],
      'time-map': [1212, 588, 1330, 652, 'props/hub/mapfrag.png'],
    };
    for (const a of artifactsInZone('treehouse')) {
      const sp = SPOTS[a.id];
      if (!sp || this.state.discovered.includes(a.id)) continue;
      const [x0, y0, x1, y1, img] = sp;
      const t = this.textureLoader.load(`${BASE}assets/${img}`, (tt) => {
        // keep the picture's own shape inside its spot
        const im = tt.image as HTMLImageElement, bw = x1 - x0, bh = y1 - y0;
        const s = Math.min(bw / im.width, bh / im.height);
        m.scale.set((im.width * s) / bw, (im.height * s) / bh, 1);
        m.position.y = P(0, y1 - (im.height * s) / 2).y; // sits on the surface
      });
      t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(S(x1 - x0), S(y1 - y0)), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, fog: false, depthWrite: false }));
      m.userData.artifact = a;
      place(x0, y0, x1, y1, m);
      this.hubItems.set(a.id, m);
      const tw = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkTexture(), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
      { const q = P(x1 - (x1 - x0) * 0.2, y0 + (y1 - y0) * 0.25); tw.position.set(q.x, q.y, 0.3); }
      tw.userData.size = S(Math.max(60, Math.min(x1 - x0, y1 - y0) * 0.8));
      tw.renderOrder = 8;
      hub.add(tw);
      this.hubGlows.set(a.id, tw);
    }
    hub.traverse((o) => { o.userData.noBillboard = true; });

    try {
      const saved = localStorage.getItem('time-explorers-mission') as ZoneId | null;
      if (saved && MISSION_ORDER.includes(saved)) this.chosenMission = saved;
    } catch { /* storage unavailable */ }
    this.drawHub();
  }

  /**
   * Keep the hub picture a comfortable size: on a screen it fits the window exactly (nothing cut off);
   * in the headset it is a big painted wall about 75° wide at eye height, not wrapping around you.
   */
  private fitHub(head: THREE.Vector3) {
    const g = this.hubGroup, sz = this.hubSize;
    if (!g || !sz || !sz.w) return;
    let base: number;
    if (this.renderer.xr.isPresenting) {
      base = (2 * sz.d * Math.tan(THREE.MathUtils.degToRad(37.5))) / sz.w;
      if (!this.hubCalibrated && head.y > 0.5) { this.hubBaseY = head.y - 0.1; this.hubCalibrated = true; }
    } else {
      const vh = 2 * sz.d * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
      base = Math.min(vh / sz.h, (vh * this.camera.aspect) / sz.w);
      this.hubBaseY = 1.6;
    }
    // walking up to something: the picture grows around the place you walked to
    const z = this.zoomNow();
    g.scale.setScalar(base * z.s);
    g.position.x = SPAWN.x - z.cx * base * z.s;
    g.position.y = this.hubBaseY - z.cy * base * z.s;
    // arrows and the "step back" sign stay where they are on screen
    for (const n of this.hudNodes) {
      const at = n.userData.hudAt as THREE.Vector3;
      n.position.set(at.x / z.s + z.cx, at.y / z.s + z.cy, at.z);
      n.scale.setScalar(1 / z.s);
      if (n.userData.zoomedOnly) n.visible = this.zoomGoal.s > 1.05;
    }
  }

  /** Repaint every hub piece (hearts, energy, counts, mission, backpack...). */
  private drawHub() { for (const a of this.hubArt) this.paintHubArt(a); }

  private paintHubArt(a: HubArtPiece) {
    a.plane.draw((ctx) => a.paint(ctx, a.inner, a.hov));
  }

  /** The painted backpack with your finds: pages of 9 in the Clubhouse, the 9 latest everywhere else. */
  private paintBag(ctx: CanvasRenderingContext2D, r: HubBox, hov: boolean, latest: boolean) {
    const st = this.state;
    this.guiDraw(ctx, 'backpack-panel', r, hov);
    hubText(ctx, `Backpack (${st.discovered.length}/${ARTIFACTS.length})`, r.x + r.w / 2, r.y + r.h * 0.212, r.w * 0.44, r.h * 0.07, '#5a2e0c', true);
    const found = st.discovered.map((id) => ARTIFACTS.find((x) => x.id === id)).filter((x): x is Artifact => !!x);
    const pages = Math.max(1, Math.ceil(found.length / 9));
    this.bagPage = ((this.bagPage % pages) + pages) % pages;
    const page = latest ? found.slice(-9).reverse() : found.slice(this.bagPage * 9, this.bagPage * 9 + 9);
    [0.315, 0.5, 0.684].forEach((fx, c) => [0.388, 0.575, 0.755].forEach((fy, rr) => {
      const a = page[rr * 3 + c];
      const img = a && this.thumb(a);
      if (!img || !img.complete || !img.width) return;
      const sw = r.w * 0.14, sh = r.h * 0.15, s = Math.min(sw / img.width, sh / img.height);
      ctx.drawImage(img, r.x + fx * r.w - (img.width * s) / 2, r.y + fy * r.h - (img.height * s) / 2, img.width * s, img.height * s);
    }));
    if (!latest && pages > 1) hubText(ctx, `${this.bagPage + 1}/${pages}`, r.x + r.w / 2, r.y + r.h * 0.9, r.w * 0.2, r.h * 0.06, '#fff3d0', true);
  }

  private guiImgs = new Map<string, HTMLImageElement>();
  /** A GUI picture from assets/gui (loaded once; the hub repaints when it arrives). */
  private guiImg(name: string): HTMLImageElement | null {
    let img = this.guiImgs.get(name);
    if (!img) {
      img = new Image();
      img.onload = () => this.drawHub();
      img.src = `${BASE}assets/gui/${name}.webp`;
      this.guiImgs.set(name, img);
    }
    return img;
  }

  /** Draw a GUI picture to fill a box, with a gold glow around its shape when pointed at. */
  private guiDraw(ctx: CanvasRenderingContext2D, name: string, r: { x: number; y: number; w: number; h: number }, glow: boolean) {
    const im = this.guiImg(name);
    if (!im?.complete || !im.width) return;
    ctx.save();
    if (glow) { ctx.shadowColor = 'rgba(255,212,80,1)'; ctx.shadowBlur = Math.min(r.w, r.h) * 0.09; ctx.drawImage(im, r.x, r.y, r.w, r.h); }
    ctx.drawImage(im, r.x, r.y, r.w, r.h);
    ctx.restore();
  }

  private thumb(a: Artifact): HTMLImageElement {
    let img = this.thumbs.get(a.id);
    if (!img) {
      img = new Image();
      img.onload = () => this.drawHub();
      img.src = `${BASE}assets/${a.inspectImage ?? `cutouts/${a.cutout}`}`;
      this.thumbs.set(a.id, img);
    }
    return img;
  }

  // ---------------- hearts & energy ----------------
  private loadVitals() {
    try {
      const v = JSON.parse(localStorage.getItem('time-explorers-vitals') ?? '');
      return { hearts: v.hearts ?? 5, energy: v.energy ?? 5, energyBars: v.energyBars ?? 3, deben: v.deben ?? 0, pouch: (v.pouch ?? {}) as Record<string, number> };
    } catch { return { hearts: 5, energy: 5, energyBars: 3, deben: 0, pouch: {} as Record<string, number> }; }
  }

  private setVitals(v: Partial<Pick<GameState, 'hearts' | 'energy' | 'energyBars' | 'deben' | 'pouch'>>) {
    this.setState(v);
    const { hearts, energy, energyBars, deben, pouch } = this.state;
    try { localStorage.setItem('time-explorers-vitals', JSON.stringify({ hearts, energy, energyBars, deben, pouch })); } catch { /* storage unavailable */ }
    gameChanged();
    this.drawHub();
  }

  private say(title: string, body: string) {
    const { pos, dir } = this.headPose();
    this.missions.hide();
    this.panel.openInfo({ id: 'message', zone: this.state.zone, kind: 'sign', title, body, position: [0, 0, 0] });
    this.panel.placeInFront(pos, dir, false);
    this.setState({ inspecting: 'message', backpackOpen: false });
  }

  eatEnergyBar() {
    if (this.state.energyBars <= 0) { this.say('No Energy Bars left', 'Check the Treasure Chest in the Clubhouse. It has new Energy Bars after every trip through time.'); return; }
    if (this.state.energy >= 5) { this.say('Full of energy!', 'Your energy bar is already full. Save your Energy Bar for later.'); return; }
    this.sfx.correct();
    this.setVitals({ energy: 5, energyBars: this.state.energyBars - 1 });
    this.say('Yum! Energy restored', `Your energy is full again. Energy Bars left: ${this.state.energyBars}.`);
  }

  /** Clicks on the hub picture. */
  private clubAction(action: string) {
    const { pos, dir } = this.headPose();
    const has = (id: string) => this.state.discovered.includes(id);
    if (action.startsWith('artifact:')) {
      const a = ARTIFACTS.find((x) => x.id === action.slice(9));
      if (a) { this.levelDesktopView(); this.activate({ kind: 'artifact', artifact: a, point: new THREE.Vector3() }, null); }
      return;
    }
    if (action.startsWith('turn:')) { this.sfx.click(); this.showView(action.slice(5)); return; }
    if (action === 'journal') {
      // once the case is open, a letter falls out of Dr. Hassan's journal (the first time)
      if (this.flags.has(CASE.start) && !this.flags.has(CASE.letter)) { this.learn(CASE.letter); this.openCase('letter'); return; }
      this.openJournal(); return;
    }
    if (action === 'kit') {
      if (this.flags.has(KIT_FLAG)) { this.say('Dig tool kit', HUNT_LINES['hunt-kit-again']); this.narrator.play('hunt-kit-again'); return; }
      this.learn(KIT_FLAG);
      const kit = ARTIFACTS.find((x) => x.id === 'dig-kit');
      if (kit) this.discover(kit);
      this.refreshProps();
      this.sfx.fanfare();
      this.say('Dig tool kit', HUNT_LINES['hunt-kit']);
      this.narrator.play('hunt-kit');
      return;
    }
    if (action.startsWith('hunt:')) { this.digUp(action.slice(5)); return; }
    if (action === 'measure') { this.measureClick(); return; }
    if (action === 'finds-table') { this.findsTable(); return; }
    if (action === 'trunk') {
      if (!this.flags.has(EXP.key)) {
        this.say('A locked metal trunk', 'A heavy steel trunk stamped "Property of Dr. Selim, Nile Museum". It is locked tight. Dr. Hassan might know who has the key.');
        this.think('trunk-locked');
        this.narrator.play('trunk-locked'); this.sfx.wrong(); return;
      }
      if (this.flags.has(TRUNK_UNLOCKED)) { this.openExp('trunk'); return; }
      if (this.tools.item !== 'expedition-key') {
        this.say('A padlocked trunk', 'Dr. Selim\'s padlock has an ammonite spiral on it, just like the golden Expedition Key! Open your backpack and take out the key to hold it in your hand, then click the padlock.');
        this.narrator.play('trunk-need-key'); this.sfx.click(); return;
      }
      // the key turns: the padlock drops away and the lid opens
      this.tools.setItem(null, null); this.backpack.setHeldItem(null); this.setState({ item: null });
      this.sfx.padlock();
      this.learn(TRUNK_UNLOCKED);
      this.refreshProps();
      setTimeout(() => this.openExp('trunk'), 700);
      return;
    }
    if (action.startsWith('tablefind:')) { const f = this.allFinds().find((x) => x.id === action.slice(10)); if (f) { this.say(f.name, `${f.fact}\n\nTagged and laid out on the collection table, ready for Dr. Hassan's team to study.`); this.narrator.play(`hunt-${f.id}`); } return; }
    if (action.startsWith('exp:')) { this.expAction(action.slice(4)); return; }
    if (action.startsWith('case:')) { this.caseAction(action.slice(5)); return; }
    if (action.startsWith('whale:')) { this.openWhale(action.slice(6) as WhaleMode); return; }
    if (action.startsWith('photo:')) { this.openWhale('photos', action.slice(6)); return; }
    if (action.startsWith('talk:')) { const c = CHARACTERS.find((x) => x.id === action.slice(5)); if (c) this.talkTo(c); return; }
    if (action.startsWith('shop:')) { // goods on a stall: the seller greets you and shows the shop
      const c = CHARACTERS.find((x) => x.id === action.slice(5));
      const ti = c?.topics.findIndex((t) => t.shop) ?? -1;
      if (c && ti >= 0) { this.talkTo(c); this.openShop(c, c.topics[ti].shop!); }
      return;
    }
    if (action.startsWith('say:')) { const [t, b] = action.slice(4).split('|'); this.say(t, b); this.sfx.click(); this.narrator.play(sayKey(t, b)); return; }
    if (action.startsWith('item:')) {
      const a = ARTIFACTS.find((x) => x.id === action.slice(5));
      if (!a) return;
      if (!has(a.id)) { this.activate({ kind: 'artifact', artifact: a, point: new THREE.Vector3() }, null); return; }
      if (a.tool) { this.useTool(a.tool); return; }
    }
    const z = this.currentMission();
    switch (action) {
      case 'about':
        this.say('Time Explorers VR', 'Learn, explore and discover! Travel back in time, meet people from the past, solve science and math puzzles, and collect historical treasures for your backpack.');
        break;
      case 'sign':
        this.say('The Tree House Hub', 'Welcome to your base camp, Time Explorer! Every adventure starts and ends here. Tap anything in the room to see what it does.');
        break;
      case 'status':
        this.say('Hearts and Energy', `Hearts: ${this.state.hearts} of 5. A wrong answer costs a heart, and they all come back when you return to the Clubhouse.\n\nEnergy: ${this.state.energy} of 5. Each trip through the Time Portal uses 1. Energy Bars fill it back up (you have ${this.state.energyBars}).`);
        break;
      case 'mission': {
        const got = this.state.discovered.length;
        this.say(ADVENTURE.title, `A ${SERIES} adventure. ${ADVENTURE.blurb}\n\nTreasures found: ${got} of ${ARTIFACTS.length}. ${this.flags.has(CASE.solved) ? 'You solved the mystery!' : 'The mystery is not solved yet.'}\n\nNext stop: ${ZONES[z].name}. Tap the Mission Jar to choose a different place, then step into the Time Portal.`);
        break;
      }
      case 'loop':
        this.say('The Adventure Loop', '1) Choose a mission from the jar.\n2) Travel in time through the portal.\n3) Find clues and talk to people.\n4) Answer science and math questions.\n5) Collect and save treasures in your backpack.\n6) Restore energy if you need it.\n7) Complete the mission and learn!');
        break;
      case 'globe':
        this.say('The Globe', 'A globe is a model of Earth. Earth spins once a day, which gives us day and night, and it is tilted, which gives us the seasons. Egypt is in Africa, along the Nile River.');
        break;
      case 'book':
        this.say("Explorer's Handbook", 'Explorers observe carefully, ask questions, measure, and write down what they find. That is the scientific method! Your tablet keeps your notes and clues for you.');
        break;
      case 'jar':
        this.panel.hide();
        this.mapMode = false;
        this.missions.open(this.missionChoices(), this.currentMission(), pos, dir);
        this.setState({ inspecting: 'mission-jar' });
        break;
      case 'howto':
        if (this.assignments[0]) { this.openPractice(this.assignments[0]); break; }
        this.say('How to Play', '1) Grab a mission from the jar.\n2) Travel through the Time Portal.\n3) Find clues and solve questions. Some are science, some are math!\n4) Collect objects and save them in your backpack.\n5) Restore energy if you need it: each trip through time uses 1 energy, and an Energy Bar fills it back up.\n\nWrong answers cost a heart. Hearts refill when you come home to the Clubhouse.\n\nIn the headset: point at any panel and squeeze the grip button to pick it up and move it. Push the thumbstick forward or back to move it farther or closer.');
        break;
      case 'clues':
        this.say('Clues & Map Fragments', 'Pick up the glowing Time Map fragment on the desk. Then open your tablet to see your tasks and look up facts about every clue you find.');
        break;
      case 'chest':
        if (this.chestReady) {
          this.chestReady = false;
          this.sfx.fanfare();
          this.say('Treasure Chest!', 'You found 2 Energy Bars hidden in the treasure chest! Click them to put them in your backpack. The chest is restocked after every trip through time.');
          this.offerEnergyBars(2);
        } else this.say('The chest is empty', 'You already took the Energy Bars. Go on a mission and check again when you come back!');
        break;
      case 'bag:prev': this.bagPage--; this.drawHub(); break;
      case 'bag:next': this.bagPage++; this.drawHub(); break;
      case 'backpack':
      case 'menu:backpack':
        this.toggleBackpack();
        break;
      case 'menu:magnifier':
        if (has('magnifying-glass')) this.useTool('magnifier');
        else this.say('Magnifying Glass', 'Pick up the magnifying glass on the desk first, then use it here to inspect things up close.');
        break;
      case 'menu:tablet':
        if (has('explorer-tablet')) this.useTool('tablet');
        else this.say('Tablet', 'Pick up the tablet on the desk first. It holds your task list and a Look Up library.');
        break;
      case 'menu:phone':
        this.openPhone();
        break;
      case 'menu:energy':
        this.eatEnergyBar();
        break;
    }
    this.sfx.click();
  }

  // ---------------- the explorer: who you are, what you think, and your friends on the phone ----------------
  /** True when a saved condition holds (flags and treasures in the backpack). */
  private cond(c: Cond): boolean {
    const has = (id: string) => this.state.discovered.includes(id);
    return (!c.flag || this.flags.has(c.flag)) && (!c.flags || c.flags.every((f) => this.flags.has(f)))
      && (!c.artifact || has(c.artifact)) && (!c.artifacts || c.artifacts.every(has));
  }

  /** The hint for the next step in a place, or null when everything there is done. */
  private zoneHint(zone: ZoneId, skipCase = false): Hint | null {
    return HINTS_ALL.find((h) => h.zone === zone && !(skipCase && h.id.startsWith('case-')) && !this.cond(h.done) && (!h.after || this.cond(h.after))) ?? null;
  }

  /** Voice clip of a player line, in the chosen explorer's voice. */
  private playerClip(key: string) { return `player-${this.player?.gender ?? 'girl'}-${key}`; }

  /** Play recorded lines one after another (e.g. you, then your friend on the phone). */
  /** Plays voice clips one after another; done runs after the last one (or straight away with the voice off). */
  private playClips(keys: string[], done?: () => void) {
    this.stopVoice(); this.narrator.stop();
    if (!this.narrator.enabled || !keys.length) { done?.(); return; }
    const [first, ...rest] = keys;
    this.voice.src = `${BASE}assets/voice/characters/c-${first}.mp3`;
    this.voice.onplaying = null;
    this.voice.onended = () => this.playClips(rest, done);
    void this.voice.play().catch(() => { done?.(); /* missing clip */ });
  }

  /** Self-talk: a thought bubble and the explorer's own voice (each thought once; zone-done once per place). */
  private think(id: string, scope = '') {
    const t = THOUGHTS.find((x) => x.id === id);
    const key = scope ? `${id}:${scope}` : id;
    if (!t || this.seenThoughts.has(key)) return;
    this.seenThoughts.add(key);
    try { localStorage.setItem('time-explorers-thoughts', JSON.stringify([...this.seenThoughts])); } catch { /* storage unavailable */ }
    this.thoughtQueue.push({ id, text: t.text });
  }

  /** Thoughts wait until nobody else is talking, then show and speak. */
  private updateThoughts() {
    const now = this.clock.elapsedTime;
    if (this.thoughtPlaying && now > this.thoughtUntil) { this.thoughtPlaying = false; this.thoughtPlane.mesh.visible = false; }
    if (this.thoughtPlaying || !this.thoughtQueue.length) return;
    if (this.narrator.busy || this.speaking || (!this.voice.paused && !this.voice.ended)) return;
    const { id, text } = this.thoughtQueue.shift()!;
    // under your view normally; above a close-up while one is open, so it doesn't cover it
    const closeUp = this.exp.isOpen || this.dig.isOpen || this.radio.isOpen || this.whale.isOpen || this.casePanel.isOpen || this.practice.isOpen || this.puzzle.isOpen || this.panel.isOpen || this.dialogue.isOpen;
    this.thoughtPlane.mesh.position.y = closeUp ? 0.56 : -0.36;
    if (!this.thoughtPlane.mesh.parent) {
      this.camera.add(this.thoughtPlane.mesh);
      this.thoughtPlane.mesh.position.set(0, closeUp ? 0.56 : -0.36, -1.25);
      this.thoughtPlane.mesh.renderOrder = 26;
      const tm = this.thoughtPlane.mesh.material as THREE.Material; tm.depthTest = false; tm.transparent = true;
    }
    const name = this.player?.name ?? 'You';
    this.thoughtPlane.draw((ctx, w, h) => {
      ctx.fillStyle = 'rgba(255,252,240,0.96)'; roundRect(ctx, 40, 10, w - 80, h - 50, 60); ctx.fill();
      for (const [x, y, r] of [[120, h - 30, 16], [80, h - 12, 9]] as const) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#7a5a2a'; ctx.font = 'bold 28px system-ui, sans-serif'; ctx.textBaseline = 'top'; ctx.fillText(`💭 ${name} thinks...`, 90, 26);
      ctx.fillStyle = '#2a1a0c'; ctx.font = 'italic 36px system-ui, sans-serif';
      wrapText(ctx, text, w - 200).slice(0, 2).forEach((l, i) => ctx.fillText(l, 90, 68 + i * 44));
    });
    this.thoughtPlane.mesh.visible = true;
    this.thoughtPlaying = true;
    this.thoughtUntil = now + Math.max(3.5, text.length * 0.07) + 1;
    this.playClips([this.playerClip(`thought-${id}`)]);
  }

  /** Big moments, in the order they happened (the latest is what you tell friends about). */
  private latestMilestone() {
    for (const m of MILESTONES) if (m.done && this.cond(m.done) && !this.milestoneOrder.includes(m.id)) this.milestoneOrder.push(m.id);
    try { localStorage.setItem('time-explorers-milestones', JSON.stringify(this.milestoneOrder)); } catch { /* storage unavailable */ }
    const id = this.milestoneOrder[this.milestoneOrder.length - 1] ?? 'start';
    return MILESTONES.find((m) => m.id === id)!;
  }

  /** Ask who's playing the first time the Clubhouse opens. */
  private maybeAskWho() {
    if (this.player || this.phone.isOpen) return;
    setTimeout(() => { if (!this.player && this.state.zone === 'treehouse') { this.phoneMode = 'who'; this.openPhone(); } }, 1200);
  }

  private phoneContent(): DeviceContent {
    if (this.phoneMode === 'who') return { title: '🪪 Who are you?', rows: [{ icon: '👧', label: `${PLAYER_NAME.girl}, girl explorer`, sub: 'Play as Maya' }, { icon: '👦', label: `${PLAYER_NAME.boy}, boy explorer`, sub: 'Play as Sam' }], footer: 'You can change this later in Contacts' };
    // the painted Contacts screen (its best friend matches the explorer); the last spot changes who you are
    const rows = this.contacts().map((c) => ({ icon: c.icon, label: c.name, sub: `${c.role} · tap to call` }));
    return { title: '📱 Contacts', art: CONTACTS_ART[this.player?.gender ?? 'girl'], me: this.player ? `Me: ${this.player.name}` : 'Me', rows: [...rows, { icon: '🪪', label: 'Me', sub: 'Tap to change who you are' }], footer: 'Call a friend for help' };
  }

  private contacts() { return contactsFor(this.player?.gender); }

  /** A call: it rings, then the friend picks up and says hello. */
  private callToken = 0;
  private placeCall(c: Contact) {
    this.phoneMode = 'call'; this.callWith = c;
    this.stopVoice();
    const token = ++this.callToken;
    this.phone.set(this.callContent(c, 'Calling...'));
    const ringFor = this.sfx.ring(2);
    setTimeout(() => {
      if (token !== this.callToken || this.callWith !== c || !this.phone.isOpen) return;
      this.sfx.pickUp();
      this.phone.set(this.callContent(c, c.greet));
      this.playClips([`phone-${c.id}-greet`]);
    }, ringFor * 1000);
  }

  /** On a call: the friend's latest line and your replies (rows 3-5). */
  private callContent(c: Contact, line: string, you?: string): DeviceContent {
    const label = (k: string) => ({ hint: '💡 Can you give me a hint?', tell: '🎉 Guess what I did!', science: "🔬 What's the science here?", math: '➗ Help me with the math here', stuck: "😟 I'm stuck..." }[k] ?? k);
    const rows: (DeviceContent['rows'] extends (infer R)[] | undefined ? R | undefined : never)[] = [undefined, undefined, undefined, ...c.can.map((k) => ({ label: label(k) }))];
    return { title: '📞 On a call', call: { photo: c.photo, icon: c.icon, name: c.name, role: c.role, line, you }, rows: rows as DeviceContent['rows'], backLabel: '☎ Hang up' };
  }

  private phoneRow(i: number) {
    if (this.phoneMode === 'who') {
      if (i > 1) return;
      const gender: Gender = i === 0 ? 'girl' : 'boy';
      this.player = { gender, name: PLAYER_NAME[gender] };
      try { localStorage.setItem('time-explorers-player', JSON.stringify(this.player)); } catch { /* storage unavailable */ }
      this.sfx.correct();
      this.phoneMode = 'contacts'; this.phone.set(this.phoneContent());
      return;
    }
    if (this.phoneMode === 'contacts') {
      const list = this.contacts();
      if (i === list.length) { this.phoneMode = 'who'; this.phone.set(this.phoneContent()); return; }
      const c = list[i]; if (!c) return;
      this.placeCall(c);
      return;
    }
    const c = this.callWith; if (!c) return;
    if (this.sfx.ringing) return; // they haven't picked up yet
    const what = c.can[i - 3]; if (!what) return;
    const zone = this.state.zone;
    let line = '', key = '';
    if (what === 'hint') { const h = this.zoneHint(zone); this.trackHint(`phone:${h?.id ?? 'done'}`); line = h ? h.text : HINT_DONE; key = h ? `phone-${c.id}-hint-${h.id}` : `phone-${c.id}-hint-done`; }
    else if (what === 'tell') { const m = this.latestMilestone(); line = c.friend ? m.friend : m.leo; key = `phone-${c.id}-tell-${m.id}`; this.phone.set(this.callContent(c, line, m.tell)); this.playClips([this.playerClip(`tell-${m.id}`), key]); return; }
    else if (what === 'science') { line = ZONE_SCIENCE[zone]; key = `phone-ada-science-${zone}`; }
    else if (what === 'math') { line = ZONE_MATH[zone]; key = `phone-rivera-math-${zone}`; }
    else { line = FRIEND_STUCK; key = `phone-${c.id}-stuck`; }
    this.phone.set(this.callContent(c, line, PLAYER_PHONE[what]));
    this.playClips([this.playerClip(what), key]);
  }

  private phoneBack() {
    if (this.phoneMode === 'call' && this.callWith) {
      const c = this.callWith;
      this.callToken++;
      if (this.sfx.ringing) { this.sfx.stopRing(); this.stopVoice(); this.sfx.hangUp(); } // hung up before they answered
      else this.playClips([this.playerClip('bye'), `phone-${c.id}-bye`], () => this.sfx.hangUp());
    } else this.stopVoice();
    this.phoneMode = this.player ? 'contacts' : 'who';
    this.callWith = null;
    this.phone.set(this.phoneContent());
  }

  openPhone() {
    const { pos, dir } = this.headPose();
    this.backpack.hide();
    this.panel.hide();
    this.missions.hide();
    this.tablet.hide();
    this.levelDesktopView();
    if (!this.player) this.phoneMode = 'who';
    else if (this.phoneMode === 'call') this.phoneMode = 'contacts';
    const content = this.phoneContent();
    if (this.phone.isOpen) this.phone.set(content); else { this.releaseDevice(this.phone); this.phone.open(content, pos, dir); this.holdDevice(this.phone); }
    this.setState({ inspecting: 'phone', backpackOpen: false });
  }


  private speak(text: string, voiceIndex: number) {
    const synth = window.speechSynthesis;
    if (!synth || !this.narrator.enabled) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = [0.8, 1.15, 1.05, 1.5][voiceIndex] ?? 1;
    u.rate = 1;
    const voices = synth.getVoices().filter((v) => v.lang.startsWith('en'));
    if (voices.length) u.voice = voices[(voiceIndex * 3) % voices.length];
    synth.speak(u);
  }

  private tabletContent(detailIndex?: number): DeviceContent {
    const tabs = ['Tasks', 'Look Up', 'Clues'];
    const st = this.state;
    if (this.tabletTab === 0) {
      const z = this.currentMission();
      const zAll = artifactsInZone(z), zGot = zAll.filter((a) => st.discovered.includes(a.id)).length;
      const hub = artifactsInZone('treehouse'), hubGot = hub.filter((a) => st.discovered.includes(a.id)).length;
      if (z === 'tomb' || st.zone === 'tomb') {
        const met = this.flags.has(TOMB_MET);
        const tombRows = [
          { icon: met ? '✅' : '⬜', label: 'Talk to Meritamun by the sarcophagus', done: met },
          ...MYSTERY.map((m) => ({ icon: this.flags.has(m.flag) ? '✅' : '⬜', label: m.id === 'sarcophagus' ? 'Write the name in the cartouche' : `${m.title}: find a name sign (${m.subject})`, done: this.flags.has(m.flag) })),
        ];
        return { title: "📋 The Pharaoh's Secret Name", tabs, activeTab: 0, rows: tombRows, footer: `Next: ${this.tombNext()}` };
      }
      const rows = [
        { icon: hubGot === hub.length ? '✅' : '⬜', label: `Collect the Clubhouse objects (${hubGot}/${hub.length})`, done: hubGot === hub.length },
        { icon: this.chosenMission ? '✅' : '⬜', label: 'Grab a mission from the Mission Jar', done: !!this.chosenMission },
        { icon: zGot === zAll.length ? '✅' : '⬜', label: `Find the treasures in ${ZONES[z].name} (${zGot}/${zAll.length})`, done: zGot === zAll.length },
        ...(() => {
          const people = charactersInZone(z);
          if (!people.length) return [];
          const met = people.filter((c) => c.topics.some((_, i) => this.asked.has(`${c.id}:${i}`))).length;
          return [{ icon: met === people.length ? '✅' : '⬜', label: `Talk to ${people.map((c) => c.name).join(' and ')} (${met}/${people.length})`, done: met === people.length }];
        })(),
        ...(this.flags.has(HUNT_STARTED) ? [{ icon: this.flags.has('dig-hunt') ? '✅' : '⛏️', label: `Dig-site search for Dr. Hassan: ${HUNT_FINDS.filter((f) => this.flags.has(foundFlag(f.id))).length} of ${HUNT_FINDS.length} finds${this.flags.has(KIT_FLAG) ? '' : ' (get the dig tool kit first)'}`, done: this.flags.has('dig-hunt') }] : []),
        { icon: '🪙', label: `Help people to earn deben, then shop at the market (you have ${st.deben})`, done: false },
        { icon: st.energy > 0 ? '✅' : '⬜', label: `Keep your energy up (${st.energy}/5, 🍬×${st.energyBars})`, done: st.energy > 0 },
        { icon: st.discovered.length === ARTIFACTS.length ? '✅' : '⬜', label: `Fill the whole backpack (${st.discovered.length}/${ARTIFACTS.length})`, done: st.discovered.length === ARTIFACTS.length },
      ];
      return { title: '📋 Tablet', tabs, activeTab: 0, rows, footer: 'Your task list' };
    }
    if (this.tabletTab === 1) {
      const found = ARTIFACTS.filter((a) => st.discovered.includes(a.id));
      if (detailIndex !== undefined) {
        const a = found[this.lookPage * 5 + detailIndex];
        if (a) return { title: '🔎 Look Up', detail: { title: `${a.name} · ${ZONES[a.zone].name}`, body: a.fieldNote } };
      }
      const pages = Math.max(1, Math.ceil(found.length / 5));
      this.lookPage = Math.min(this.lookPage, pages - 1);
      const rows = found.slice(this.lookPage * 5, this.lookPage * 5 + 5).map((a) => ({ icon: a.tool ? '🧰' : '🏺', label: a.name, sub: ZONES[a.zone].name }));
      if (pages > 1) rows.push({ icon: '➡️', label: `More (page ${this.lookPage + 1} of ${pages})`, sub: 'tap for the next page' });
      if (!found.length) rows.push({ icon: '💡', label: 'Nothing yet', sub: 'Collect treasures to fill your library' });
      return { title: '🔎 Tablet', tabs, activeTab: 1, rows, footer: 'Tap an entry to read about it' };
    }
    const clues = Object.entries(CLUES).filter(([f]) => this.flags.has(f));
    if (detailIndex !== undefined && clues[detailIndex]) {
      const [, cl] = clues[detailIndex];
      return { title: '🧩 Clue', detail: { title: `${cl.subject} clue from ${cl.from}`, body: cl.text } };
    }
    const rows = clues.slice(0, 6).map(([, cl]) => ({ icon: cl.subject === 'Math' ? '➗' : cl.subject === 'Science' ? '🔬' : '📜', label: cl.text.split(' ').slice(0, 7).join(' ') + '…', sub: `${cl.subject} · from ${cl.from} · tap to read` }));
    if (!rows.length) rows.push({ icon: '💡', label: 'No clues yet', sub: 'Talk to the people you meet and ask them questions' });
    return { title: '🧩 Tablet', tabs, activeTab: 2, rows, footer: `Clues found: ${clues.length} of ${Object.keys(CLUES).length}` };
  }

  openTablet() {
    const { pos, dir } = this.headPose();
    this.backpack.hide();
    this.panel.hide();
    this.missions.hide();
    this.phone.hide(); this.sfx.stopRing();
    this.levelDesktopView();
    const c = this.tabletContent();
    if (this.tablet.isOpen) this.tablet.set(c); else { this.releaseDevice(this.tablet); this.tablet.open(c, pos, dir); this.holdDevice(this.tablet); }
    this.setState({ inspecting: 'tablet', backpackOpen: false });
  }

  private deviceAction(obj: THREE.Object3D) {
    const dev = this.phone.isOpen && this.phone.action(obj) && this.phone.group.getObjectById(obj.id) ? this.phone : this.tablet;
    const act = dev.action(obj);
    if (!act || act.type === 'none') return;
    this.sfx.click();
    if (act.type === 'close') { window.speechSynthesis?.cancel(); dev.hide(); this.setState({ inspecting: null }); return; }
    if (dev === this.phone) {
      if (act.type === 'row') this.phoneRow(act.index);
      else if (act.type === 'back') this.phoneBack();
      return;
    }
    if (act.type === 'tab') { this.tabletTab = act.index; this.lookPage = 0; this.tablet.set(this.tabletContent()); }
    else if (act.type === 'back') this.tablet.set(this.tabletContent());
    else if (act.type === 'row') {
      if (this.tabletTab === 1) {
        const found = ARTIFACTS.filter((a) => this.state.discovered.includes(a.id));
        const pages = Math.ceil(found.length / 5);
        if (act.index === 5 && pages > 1) { this.lookPage = (this.lookPage + 1) % pages; this.tablet.set(this.tabletContent()); }
        else this.tablet.set(this.tabletContent(act.index));
      } else if (this.tabletTab === 2) this.tablet.set(this.tabletContent(act.index));
    }
  }

  /** Invisible hit area over a doorway painted in the panorama. yawDeg: degrees right of straight ahead at spawn. */
  private spawnDoorway(target: ZoneId, yawDeg: number, dist: number, text: string) {
    const yaw = THREE.MathUtils.degToRad(yawDeg);
    const node = new THREE.Group();
    node.position.set(SPAWN.x + Math.sin(yaw) * dist, 0, SPAWN.z - Math.cos(yaw) * dist);
    node.lookAt(SPAWN.x, 0, SPAWN.z);
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 2;
    hit.userData.portal = target;
    const label = makeLabel(text, 1.6);
    label.mesh.position.y = 3.2;
    this.labels.push(label);
    node.add(hit, label.mesh);
    this.dynamicGroup.add(node);
    this.portalNodes.push({ target, node, swirl: hit });
  }

  /** Mission order: Egypt, then the Nile. Returns the zone the Time Portal sends the explorer to. */
  currentMission(): ZoneId {
    if (this.chosenMission) return this.chosenMission;
    for (const z of MISSION_ORDER) if (!this.zoneLock(z) && artifactsInZone(z).some((a) => !this.state.discovered.includes(a.id))) return z;
    return MISSION_ORDER[0];
  }

  private missionChoices(): MissionChoice[] {
    const blurbs: Partial<Record<ZoneId, string>> = {
      egypt: 'Explore a busy market beside the Nile',
      nile: 'Discover ancient fossils from the river',
      camp: 'Dig for fossils with a paleontologist',
      river: 'Sail the Nile on a wooden boat',
      pyramid: 'Learn how the Great Pyramid was built',
      tomb: "Step inside the pharaoh's secret tomb",
      whales: 'Find whale skeletons with legs in the desert',
    };
    return MISSION_ORDER.map((z) => {
      const all = artifactsInZone(z);
      const locked = this.zoneLock(z);
      return { zone: z, title: ZONES[z].name, blurb: blurbs[z] ?? '', found: all.filter((a) => this.state.discovered.includes(a.id)).length, total: all.length, locked };
    });
  }

  /** Why a destination cannot be picked yet, if it can't. */
  private zoneLock(z: ZoneId): string | undefined {
    if (z === 'whales' && !this.flags.has(WHALE_RADIO)) return "Call the camp on Dr. Selim's field radio first";
    return undefined;
  }

  private chooseMission(z: ZoneId) {
    const lock = this.zoneLock(z);
    if (lock) {
      this.sfx.wrong();
      this.missions.hide(); this.mapMode = false;
      this.say('Not yet!', 'The Valley of the Whales is far out in the desert, and the team there must know you are coming. Open Dr. Selim\'s expedition trunk in the Desert Dig Camp\'s finds tent and call them on his field radio.');
      this.narrator.play('mission-locked-whales');
      return;
    }
    if (this.mapMode) {
      this.mapMode = false;
      this.missions.hide();
      this.sfx.click();
      this.setState({ inspecting: null });
      this.travelTo(z);
      return;
    }
    this.chosenMission = z;
    try { localStorage.setItem('time-explorers-mission', z); } catch { /* storage unavailable */ }
    this.sfx.correct();
    this.narrator.play(`mission-${z}`);
    this.drawMissionBoard();
    this.setState({ inspecting: null });
  }

  private drawMissionBoard() { this.drawHub(); }

  private missionText(): string {
    const z = this.currentMission();
    const left = artifactsInZone(z).filter((a) => !this.state.discovered.includes(a.id)).length;
    const clubLeft = artifactsInZone('treehouse').filter((a) => !this.state.discovered.includes(a.id)).length;
    const allDone = this.state.discovered.length === ARTIFACTS.length;
    if (z === 'whales') return 'Your mission: step into the Time Portal to travel to the Valley of the Whales. Meet Dr. Nour, explore the excavation and the fossil cliff, and find out how whales once had legs! When you are done, head back through the portal to come home to the Clubhouse.';
    if (allDone) return 'Every mission is complete. You are a Master Time Explorer! Step into the Time Portal any time to visit Ancient Egypt again.';
    return `Your mission: step into the Time Portal to travel to ${ZONES[z === 'tomb' ? 'pyramid' : z].name}${z === 'tomb' ? ', then go through the doorway into the Pharaoh\'s Tomb' : ''}. Find the ${left} glowing artifact${left === 1 ? '' : 's'} still waiting there and answer each question to fill your backpack. When you are done, head back through the portal to come home to the Clubhouse.` +
      (clubLeft ? ` Before you go, check the explorer tools on this table: ${clubLeft} still to collect!` : '');
  }

  private spawnPortal(target: ZoneId, pos: [number, number, number], zone: ZoneId, text?: string) {
    const node = new THREE.Group();
    node.position.set(...pos);
    node.lookAt(SPAWN.x, 0, SPAWN.z);
    const frame = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.09, 12, 48),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.3, emissive: 0x3a2a00 }),
    );
    frame.position.y = 1.35;
    const swirlCanvas = document.createElement('canvas');
    swirlCanvas.width = swirlCanvas.height = 256;
    const c = swirlCanvas.getContext('2d')!;
    const grad = c.createRadialGradient(128, 128, 10, 128, 128, 128);
    const tint = '#b06cff'; // Clubhouse purple: every arch leads home
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, tint);
    grad.addColorStop(1, '#1a0f3a');
    c.fillStyle = grad;
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(255,255,255,0.45)';
    c.lineWidth = 6;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      for (let t = 0; t < 1; t += 0.02) {
        const ang = t * Math.PI * 3 + (i * Math.PI * 2) / 5;
        const r = t * 120;
        const x = 128 + Math.cos(ang) * r, y = 128 + Math.sin(ang) * r;
        t === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.stroke();
    }
    const tex = new THREE.CanvasTexture(swirlCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const swirl = new THREE.Mesh(new THREE.CircleGeometry(0.95, 48), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.9 }));
    swirl.position.y = 1.35;
    swirl.userData.portal = target;
    // Generous invisible hit area over the whole portal so a click anywhere on it works
    const hitArea = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.4), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
    hitArea.position.y = 1.4;
    hitArea.userData.portal = target;
    node.add(hitArea);
    const label = makeLabel(text ?? `Back to the ${ZONES[target].name}`, 1.8);
    label.mesh.position.y = 2.7;
    // Destination-themed stone arch (transparent PNG); the swirl shows through its opening
    const arch = ({
      egypt: { img: 'props/egypt-portal-arch.png', cy: 0.475, w: 0.49 * 0.92, h: 0.53 },
      nile: { img: 'props/nile-portal-arch.png', cy: 0.455, w: 0.52 * 0.87, h: 0.59 },
      treehouse: { img: 'props/egypt-portal-arch.png', cy: 0.475, w: 0.49 * 0.92, h: 0.53 },
    } as Partial<Record<ZoneId, { img: string; cy: number; w: number; h: number }>>)[zone];
    if (arch) {
      // Egypt's arch stands far back over the painted wall portal (scaled up to match), so it stays lined up as you walk
      const H = zone === 'egypt' ? 17.6 : zone === 'treehouse' ? 2.8 : 3.6;
      frame.visible = false;
      node.add(this.sprite(arch.img, H));
      swirl.position.set(0, arch.cy * H, -0.03);
      hitArea.scale.set((arch.w * H * 1.6) / 3.0, (H * 0.85) / 3.4, 1);
      hitArea.position.y = H * 0.45;
      swirl.scale.set((arch.w * H * 1.1) / 1.9, (arch.h * H * 1.08) / 1.9, 1);
      label.mesh.position.y = H + 0.2;
      if (zone === 'egypt') { label.mesh.scale.setScalar(2.6); label.mesh.position.y = H + 0.8; }
    }
    this.labels.push(label);
    node.add(frame, swirl, label.mesh);
    this.dynamicGroup.add(node);
    this.portalNodes.push({ target, node, swirl });
  }

  /** Welcome sign (painted parchment) or field-guide easel (flat reference image, aspect preserved). */
  private spawnInfoPoint(p: InfoPoint) {
    const node = new THREE.Group();
    node.position.set(...p.position);
    node.lookAt(SPAWN.x, 0, SPAWN.z);
    const wood = std(0x6b4423, { roughness: 0.95 });
    let face: THREE.Mesh;
    if (p.kind === 'jar') {
      // Round table in the middle of the room; the Mission Jar stands raised in its centre
      node.add(roundTable(0.9, 0.78));
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.16, 24), std(0x8e5a2b, { roughness: 0.9 }));
      riser.position.set(0, 0.86, -0.42);
      riser.castShadow = true;
      node.add(riser);
      const jar = this.sprite('props/mission-jar.png', 0.7, { billboard: true });
      jar.position.set(0, 0.94, -0.42);
      node.add(jar);
      const glow = new THREE.PointLight(0xc9a0ff, 1.5, 2.2);
      glow.position.set(0, 1.3, -0.42);
      node.add(glow);
      const tag = makeLabel('Choose a Mission!', 0.75);
      tag.mesh.position.set(0, 1.78, -0.42);
      tag.mesh.userData.billboard = true;
      this.labels.push(tag);
      node.add(tag.mesh);
      face = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 12), new THREE.MeshBasicMaterial({ visible: false }));
      face.position.set(0, 1.3, -0.42);
    } else if (p.kind === 'board') {
      // How to Play: the sign picture hanging between two wooden posts
      const wood = std(0x6b4423, { roughness: 0.95 });
      for (const x of [-0.55, 0.55]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.1, 8), wood);
        post.position.set(x, 1.05, -0.03);
        node.add(post);
      }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8), wood);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 2.05, -0.03);
      node.add(bar);
      const board = this.sprite(p.image!, 1.45);
      board.position.y = 0.55;
      node.add(board);
      face = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.45), new THREE.MeshBasicMaterial({ visible: false }));
      face.position.set(0, 1.28, 0.02);
    } else if (p.kind === 'sign' && !p.signImage) {
      // Parchment sign on two posts, drawn until a sign picture is supplied
      for (const x of [-0.5, 0.5]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.6, 8), wood);
        post.position.set(x, 0.8, 0);
        node.add(post);
      }
      const parchment = new CanvasPlane(768, 560, 1.1);
      parchment.draw((ctx, w, h) => {
        ctx.fillStyle = '#e9cf98'; roundRect(ctx, 0, 0, w, h, 24); ctx.fill();
        ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 14; roundRect(ctx, 7, 7, w - 14, h - 14, 20); ctx.stroke();
        ctx.fillStyle = '#2b1a0c'; ctx.textAlign = 'center';
        ctx.font = 'bold 72px Georgia, serif'; ctx.fillText(p.title, w / 2, 130);
        ctx.font = '40px Georgia, serif';
        wrapText(ctx, p.zone === 'pyramid' ? 'Already 1,000 years old in 1500 BCE! Select me to learn more.' : 'The Nile: about 6,650 km long. Select me to learn more!', w - 120).forEach((l, i) => ctx.fillText(l, w / 2, 250 + i * 54));
        ctx.font = 'bold 80px Georgia, serif'; ctx.fillText(p.zone === 'pyramid' ? '△' : '⛵', w / 2, 480);
      });
      this.labels.push(parchment);
      face = parchment.mesh;
      face.position.set(0, 1.3, 0.04);
    } else if (p.kind === 'sign') {
      if (p.signModel) {
        const m = this.model3d(p.signModel, 1.9);
        m.rotation.y = THREE.MathUtils.degToRad(p.signTurn ?? 0);
        node.add(m);
      } else node.add(this.sprite(p.signImage!, 1.9, { shadow: true }));
      face = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.9), new THREE.MeshBasicMaterial({ visible: false }));
      face.position.set(0, 0.95, 0.02);
    } else {
      // Easel with the reference picture
      for (const [x, rz] of [[-0.45, 0.08], [0.45, -0.08]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.0, 0.06), wood);
        leg.position.set(x, 1.0, 0);
        leg.rotation.z = rz;
        node.add(leg);
      }
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.9, 0.06), wood);
      back.position.set(0, 0.95, -0.35);
      back.rotation.x = -0.2;
      node.add(back);
      face = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.85), new THREE.MeshBasicMaterial({ color: 0x3a2a1a }));
      face.position.set(0, 1.35, 0.05);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.76, 0.04), std(0xd4af37, { metalness: 0.7, roughness: 0.35 }));
      frame.position.set(0, 1.35, 0.02);
      node.add(frame);
      this.textureLoader.load(`${BASE}assets/${p.image}`, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        const img = tex.image as HTMLImageElement;
        const w = 1.5, h = w / (img.width / img.height);
        face.geometry.dispose();
        face.geometry = new THREE.PlaneGeometry(w, h);
        frame.scale.set((w + 0.08) / 1.28, (h + 0.08) / 0.76, 1);
        (face.material as THREE.MeshBasicMaterial).dispose();
        face.material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
      });
      const tag = makeLabel(p.title.replace(' Field Guide', ''), 1.1);
      tag.mesh.position.set(0, 2.2, 0.05);
      this.labels.push(tag);
      node.add(tag.mesh);
    }
    face.userData.infoPoint = p;
    node.add(face);
    node.traverse((o) => { if (o !== node) o.userData.infoPoint = p; });
    this.dynamicGroup.add(node);
    this.infoNodes.push(node);
  }

  // ---------------- backpack ----------------
  toggleBackpack() {
    if (this.state.backpackOpen) { this.backpack.hide(); this.setState({ backpackOpen: false }); return; }
    this.panel.hide();
    // In the headset the backpack is a 3D board; on desktop the React HUD drawer shows it.
    if (this.renderer.xr.isPresenting) {
      const { pos, dir } = this.headPose();
      this.backpack.energyBars = this.state.energyBars;
      this.backpack.show(this.state.discovered, pos, dir);
    }
    this.sfx.click();
    this.setState({ backpackOpen: true, inspecting: null });
  }

  // ---------------- interaction ----------------
  private interactTargets(): THREE.Object3D[] {
    const t: THREE.Object3D[] = [...this.panel.interactiveMeshes, ...this.backpack.interactiveMeshes, ...this.missions.interactiveMeshes, ...this.phone.interactiveMeshes, ...this.tablet.interactiveMeshes, ...this.dialogue.interactiveMeshes, ...this.puzzle.interactiveMeshes, ...this.board.interactiveMeshes, ...this.scale.interactiveMeshes, ...this.fishing.interactiveMeshes, ...this.shop.interactiveMeshes, ...this.journal.interactiveMeshes, ...this.exp.interactiveMeshes, ...this.dig.interactiveMeshes, ...this.radio.interactiveMeshes, ...this.whale.interactiveMeshes, ...this.casePanel.interactiveMeshes, ...this.practice.interactiveMeshes, ...this.pickups.filter((p) => !p.collected).map((p) => p.plane.mesh)];
    if (!this.panel.isOpen && !this.backpack.isOpen && !this.missions.isOpen && !this.phone.isOpen && !this.tablet.isOpen && !this.dialogue.isOpen && !this.puzzle.isOpen && !this.scale.isOpen && !this.fishing.isOpen && !this.shop.isOpen && !this.journal.isOpen && !this.exp.isOpen && !this.dig.isOpen && !this.radio.isOpen && !this.whale.isOpen && !this.casePanel.isOpen && !this.practice.isOpen) {
      t.push(...this.hubItems.values(), ...this.hubTargets, ...this.characterNodes, ...this.spotNodes.filter((n) => n.visible), ...this.mysteryNodes);
      for (const n of this.artifactNodes) t.push(n.node);
      for (const p of this.portalNodes) t.push(p.node); // whole portal (swirl + hit area) is clickable
      t.push(...this.infoNodes);
    }
    if (this.floor && this.state.zone !== 'treehouse') t.push(this.floor); // the hub picture reaches below the floor line
    return t;
  }

  private castRay(origin: THREE.Vector3, dir: THREE.Vector3): Hit | null {
    this.raycaster.set(origin, dir);
    this.raycaster.far = 30;
    const hits = this.raycaster.intersectObjects(this.interactTargets(), true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      if (o.userData.panelAction || o.userData.backpackAction || o.userData.missionAction || o.userData.deviceAction) return { kind: 'panel', object: o, point: h.point };
      if (o.userData.dialogueAction || o.userData.puzzleAction || o.userData.boardAction || o.userData.pickupAction || o.userData.scaleAction || o.userData.fishAction || o.userData.shopAction || o.userData.journalAction || o.userData.expAction || o.userData.digAction || o.userData.radioAction || o.userData.whaleAction || o.userData.caseAction || o.userData.practiceAction) return { kind: 'panel', object: o, point: h.point };
      if (o.userData.mystery) return { kind: 'mystery', step: o.userData.mystery, point: h.point };
      if (o.userData.clubAction) return { kind: 'club', action: o.userData.clubAction, point: h.point, box: o.userData.walkBox };
      for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q.userData.spot !== undefined) return { kind: 'spot', index: q.userData.spot, point: h.point };
      // measuring with the tape at the dig, the pointer passes by people so you can reach every part of the grid
      let isChar = false;
      for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q.userData.character) { if (this.tools.held === 'tape' && this.measureOverlay) { isChar = true; break; } return { kind: 'character', character: q.userData.character, point: h.point }; }
      if (isChar) continue;
      for (let q: THREE.Object3D | null = o; q; q = q.parent) {
        if (q.userData.infoPoint) return { kind: 'info', info: q.userData.infoPoint, point: h.point };
      }
      if (o.userData.portal) return { kind: 'portal', target: o.userData.portal, point: h.point };
      while (o) {
        if (o.userData.artifact) return { kind: 'artifact', artifact: o.userData.artifact, point: h.point };
        o = o.parent;
      }
      if (h.object === this.floor) return { kind: 'floor', point: h.point };
    }
    return null;
  }

  private headPose() {
    const pos = new THREE.Vector3();
    const dir = new THREE.Vector3();
    this.camera.getWorldPosition(pos);
    this.camera.getWorldDirection(dir);
    return { pos, dir };
  }

  private levelDesktopView() {
    if (this.renderer.xr.isPresenting) return;
    this.pitch = 0;
    this.camera.rotation.set(0, this.yaw, 0);
  }

  private activate(hit: Hit | null, src: XRInputSource | null) {
    if (!hit) return;
    // in a scene picture, walk up to what you clicked first, then use it
    if (this.view && ZONE_VIEWS[this.state.zone]) {
      let box: [number, number, number, number] | undefined;
      if (hit.kind === 'club' && hit.action === 'stepback') { this.walkTo(null); return; }
      if (hit.kind === 'club') box = hit.box;
      if (hit.kind === 'club' && hit.action === 'measure' && this.tools.held === 'tape') box = undefined; // measuring: stay put so the reading doesn't jump
      if (hit.kind === 'character') {
        const vc = ZONE_VIEWS[this.state.zone]?.views[this.view.id]?.characters?.find((c) => c.id === hit.character.id);
        if (vc) box = [vc.x - vc.height * 0.42, vc.feet - vc.height * 1.2, vc.x + vc.height * 0.42, vc.feet + vc.height * 0.05];
        // a guide with a presentation board: keep the board in view too
        const board = ZONE_VIEWS[this.state.zone]?.views[this.view.id]?.props?.find((pr) => pr.screen?.for === hit.character.id);
        if (box && board) { const w = board.walk ?? board.box; box = [Math.min(box[0], w[0]), Math.min(box[1], w[1]), Math.max(box[2], w[2]), Math.max(box[3], w[3])]; }
      }
      if (box && this.walkTo(box)) { setTimeout(() => this.activate(hit, src), 470); return; }
    }
    if (hit.kind === 'artifact' || hit.kind === 'info') this.levelDesktopView();
    this.sfx.unlock();
    if (hit.kind === 'club') { this.clubAction(hit.action); return; }
    if (hit.kind === 'spot') { this.goToSpot(hit.index); return; }
    if (hit.kind === 'mystery') { this.levelDesktopView(); this.openStep(hit.step); return; }
    if (hit.kind === 'panel' && hit.object.userData.journalAction) {
      const r = this.journal.action(hit.object);
      if (r === 'close') { this.sfx.click(); this.journal.hide(); this.setState({ inspecting: null }); } else if (r === 'turn') this.sfx.click();
      return;
    }
    if (hit.kind === 'panel' && hit.object.userData.digAction) {
      if (this.dig.click(hit.object, hit.point) === 'close') { this.sfx.click(); this.dig.hide(); this.setState({ inspecting: null }); }
      return;
    }
    if (hit.kind === 'panel' && hit.object.userData.caseAction) {
      if (this.casePanel.click(hit.object, hit.point) === 'close') this.closeCase();
      return;
    }
    if (hit.kind === 'panel' && hit.object.userData.practiceAction) {
      if (this.practice.click(hit.object, hit.point) === 'close') this.closePractice();
      return;
    }
    if (hit.kind === 'panel' && hit.object.userData.whaleAction) {
      if (this.whale.click(hit.object, hit.point) === 'close') this.closeWhale();
      return;
    }
    if (hit.kind === 'panel' && hit.object.userData.radioAction) {
      if (this.radio.click(hit.object, hit.point) === 'close') { this.sfx.click(); this.radio.hide(); this.setState({ inspecting: null }); }
      return;
    }
    if (hit.kind === 'panel' && hit.object.userData.expAction) {
      const r = this.exp.click(hit.object, hit.point);
      if (r === 'radio') { this.openRadio(); return; }
      if (r === 'close') this.closeExp();
      return;
    }
    if (hit.kind === 'panel' && hit.object.userData.scaleAction) { this.scaleAction(hit.object); return; }
    if (hit.kind === 'panel' && hit.object.userData.fishAction) { this.fishAction(hit.object); return; }
    if (hit.kind === 'panel' && hit.object.userData.shopAction) { this.shopAction(hit.object); return; }
    if (hit.kind === 'panel' && hit.object.userData.pickupAction) { this.collectPickup(hit.object.userData.pickupAction as EnergyPickup); return; }
    if (hit.kind === 'panel' && hit.object.userData.boardAction) { if (hit.object.userData.boardAction === 'close') { this.sfx.click(); this.board.hide(); } return; }
    if (hit.kind === 'panel' && hit.object.userData.puzzleAction) { this.puzzleAction(hit.object); return; }
    if (hit.kind === 'character') { this.levelDesktopView(); this.talkTo(hit.character); return; }
    if (hit.kind === 'panel' && hit.object.userData.dialogueAction) { this.dialogueAction(hit.object); return; }
    if (hit.kind === 'panel' && hit.object.userData.deviceAction) { this.deviceAction(hit.object); return; }
    if (hit.kind === 'panel' && hit.object.userData.missionAction) {
      const r = this.missions.activate(hit.object);
      if (r === 'close') { this.mapMode = false; this.sfx.click(); this.setState({ inspecting: null }); }
      else if (r) this.chooseMission(r as ZoneId);
    } else if (hit.kind === 'panel' && hit.object.userData.backpackAction) {
      const act = hit.object.userData.backpackAction as string;
      if (act === 'close') this.toggleBackpack();
      else if (act.startsWith('tool:')) this.useTool(act.slice(5) as ToolKind);
      else if (act === 'phone') this.openPhone();
      else if (act === 'energy') { this.backpack.hide(); this.eatEnergyBar(); }
      else if (act === 'none') { const a = this.backpack.treasureAt(hit.point); if (a) this.holdItem(a); }
    } else if (hit.kind === 'panel') {
      const r = this.panel.activate(hit.object);
      if (r === 'correct') { const a = this.panel.artifact!; this.trackAnswer(`quiz:${a.id}`, true, undefined, a.quiz.question, { right: a.quiz.options[a.quiz.answerIndex] }); this.discover(a); this.narrator.correct(); }
      else if (r === 'wrong') {
        { const a = this.panel.artifact; if (a) this.trackAnswer(`quiz:${a.id}`, false, undefined, a.quiz.question, { chose: a.quiz.options[this.panel.lastIndex], right: a.quiz.options[a.quiz.answerIndex] }); }
        this.sfx.wrong(); this.pulse(src, 0.6, 120); this.narrator.wrong();
        this.setVitals({ hearts: Math.max(0, this.state.hearts - 1) });
        if (this.state.hearts === 0) setTimeout(() => this.say('Out of hearts!', 'Time for a rest, explorer. Go back through the portal to the Clubhouse and your hearts will fill right back up. Then come back and try again!'), 1600);
      }
      else if (r === 'close') { this.sfx.click(); this.narrator.stop(); this.setState({ inspecting: null }); }
    } else if (hit.kind === 'artifact' && hit.artifact.tool) {
      const a = hit.artifact;
      const { pos, dir } = this.headPose();
      this.discover(a);
      this.removeArtifactNode(a.id);
      this.panel.openInfo({ id: a.id, zone: a.zone, kind: 'sign', title: `${a.name} is in your backpack!`, body: `${a.fieldNote}\n\nHow to use it: open your backpack while exploring and tap the ${a.name}. ${TOOL_USE[a.tool!]}`, position: a.position });
      this.panel.placeInFront(pos, dir, false);
      this.pulse(src, 0.6, 120);
      this.setState({ inspecting: a.id });
    } else if (hit.kind === 'artifact' && this.isLocked(hit.artifact)) {
      const lock = LOCKS[hit.artifact.id];
      this.sfx.wrong();
      this.say(`🔒 ${hit.artifact.name}`, `${lock.hint}\n\nLook for ${lock.who} nearby and ask them about it.`);
    } else if (hit.kind === 'artifact' && this.state.hearts === 0 && !this.state.discovered.includes(hit.artifact.id)) {
      this.say('Out of hearts!', 'Go back through the portal to the Clubhouse to rest. Your hearts refill there, then you can answer more questions.');
    } else if (hit.kind === 'artifact') {
      const { pos, dir } = this.headPose();
      const found = this.state.discovered.includes(hit.artifact.id);
      this.panel.open(hit.artifact, found);
      this.narrator.play(found ? 'already' : `artifact-${hit.artifact.id}`);
      this.panel.placeInFront(pos, dir, !!(hit.artifact.inspectImage || hit.artifact.cutout));
      this.sfx.click();
      this.pulse(src, 0.4, 60);
      this.setState({ inspecting: hit.artifact.id });
    } else if (hit.kind === 'info') {
      const { pos, dir } = this.headPose();
      if (hit.info.kind === 'jar') {
        this.panel.hide();
        this.mapMode = false;
        this.missions.open(this.missionChoices(), this.currentMission(), pos, dir);
        this.sfx.click();
        this.setState({ inspecting: hit.info.id });
        return;
      }
      this.panel.openInfo(hit.info);
      this.narrator.play(`info-${hit.info.id}`);
      this.panel.placeInFront(pos, dir, !!hit.info.image);
      this.sfx.click();
      this.pulse(src, 0.4, 60);
      this.setState({ inspecting: hit.info.id });
    } else if (hit.kind === 'portal') {
      const dest = hit.target === 'mission' ? this.currentMission() : hit.target;
      if (hit.target === 'mission') {
        // Each trip back in time uses 1 energy
        if (this.state.energy <= 0) { this.say('Too tired to time travel!', `You're out of energy. Eat an Energy Bar from the Tools & Menu board (you have ${this.state.energyBars}), or find more in the Treasure Chest in the Clubhouse.`); return; }
        this.setVitals({ energy: this.state.energy - 1 });
      }
      this.travelTo(hit.target === 'mission' && dest === 'tomb' ? 'pyramid' : dest); // the tomb is reached through the pyramid
    } else if (hit.kind === 'floor' && this.renderer.xr.isPresenting && !this.panel.isOpen && !this.backpack.isOpen) {
      this.teleportTo(hit.point);
    }
  }

  // ---------------- flat scene views (2D pictures) ----------------
  private loadViewZone(id: ZoneId) {
    const zv = ZONE_VIEWS[id]!;
    this.scene.background = new THREE.Color(0x120b06);
    this.scene.fog = null;
    this.backdrop.hide();
    this.floor = null;
    this.hemi.intensity = 2.2; this.sun.intensity = 1.2;
    this.baseLight = { hemi: this.hemi.intensity, sun: this.sun.intensity };
    this.rig.position.copy(SPAWN);
    this.rig.rotation.set(0, 0, 0);
    if (!this.renderer.xr.isPresenting) { this.yaw = 0; this.pitch = 0; this.camera.rotation.set(0, 0, 0); }
    this.setState({ zone: id, inspecting: null, backpackOpen: false });
    this.showView(zv.start);
    this.applyDarkness();
  }

  /** Shows one picture of the place, fitted to the screen (or a big wall in the headset), with its clickable spots. */
  showView(viewId: string) {
    const zv = ZONE_VIEWS[this.state.zone];
    const v = zv?.views[viewId];
    if (!v) return;
    this.closePanel();
    this.claimPickups();
    // clear the previous view
    this.disposeTree(this.dynamicGroup);
    this.dynamicGroup.clear();
    this.labels = [];
    this.hubTargets = [];
    this.characterNodes = [];
    this.charViews.clear();
    this.sparkles = [];
    this.artSparks = [];
    this.mysteryNodes = [];
    for (const k of this.kiosks) k.dispose();
    this.kiosks = [];
    this.openables = [];

    const D = 5, H = 2 * D * Math.tan(THREE.MathUtils.degToRad(35)), W = (H * 1920) / 1080;
    this.zoomGoal = { s: 1, cx: 0, cy: 0 }; this.zoomT0 = -1;
    this.talkSpot = null;
    // saved games from before the key had to be taken: it is already in the backpack
    if (this.state.discovered.includes(BADGES.key) && !this.flags.has(EXP.key)) this.learn(EXP.key);
    this.hudNodes = [];
    const g = new THREE.Group();
    g.position.set(SPAWN.x, 1.6, SPAWN.z - D);
    this.dynamicGroup.add(g);
    this.hubGroup = g;
    this.hubSize = { w: W, h: H, d: D };
    this.hubCalibrated = false;
    const P = (x: number, y: number) => new THREE.Vector3((x / 1920 - 0.5) * W, (0.5 - y / 1080) * H, 0);
    const S = (px: number) => (px / 1920) * W;

    const mat = new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, depthWrite: false });
    const tex = this.textureLoader.load(`${BASE}assets/${v.image}`, (t) => { this.view && (this.view.img = t.image as HTMLImageElement); this.viewImages.set(v.image, t.image as HTMLImageElement); for (const f of this.huntRedraws) f(); });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    mat.map = tex;
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
    bg.renderOrder = 1;
    g.add(bg);
    this.view = { id: viewId, group: g, mat, img: this.viewImages.get(v.image) };

    let z = 0.01;
    const addSpot = (sp: ViewSpot) => {
      const [x0, y0, x1, y1] = sp.box;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(S(x1 - x0), S(y1 - y0)), new THREE.MeshBasicMaterial({ visible: false }));
      m.position.copy(P((x0 + x1) / 2, (y0 + y1) / 2)).setZ((z += 0.002));
      if (sp.action.startsWith('mystery:')) {
        const step = MYSTERY.find((s) => s.id === sp.action.slice(8));
        if (step) {
          m.userData.mystery = step;
          this.mysteryNodes.push(m);
          const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkTexture(), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
          spark.position.copy(P((x0 + x1) / 2, (y0 + y1) / 2)).setZ(0.2);
          spark.renderOrder = 6;
          g.add(spark);
          this.sparkles.push({ step, node: spark });
        }
      } else if (sp.action.startsWith('portal:')) {
        m.userData.portal = sp.action.slice(7);
      } else m.userData.clubAction = sp.action;
      if (!sp.action.startsWith('portal:') && !sp.action.startsWith('turn:')) m.userData.walkBox = sp.box;
      if (sp.action.startsWith('artifact:')) {
        const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkTexture(), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
        spark.position.copy(P(x1 - (x1 - x0) * 0.25, y0 + (y1 - y0) * 0.3)).setZ(0.2);
        spark.renderOrder = 6;
        spark.userData.size = S(Math.max(70, Math.min(140, Math.min(x1 - x0, y1 - y0) * 0.8)));
        // a soft dark halo behind it, so it still shows on white or sunlit things (like the casing stone)
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.haloTexture(), transparent: true, depthWrite: false, depthTest: false }));
        halo.scale.setScalar(1.9); halo.renderOrder = 5;
        spark.add(halo);
        g.add(spark);
        this.artSparks.push({ id: sp.action.slice(9), node: spark });
      }
      // a sign over every way out, so exits are easy to find
      if (sp.label && (sp.action.startsWith('portal:') || sp.action.startsWith('turn:'))) {
        const tag = makeLabel(sp.label, S(300));
        tag.mesh.position.copy(P(THREE.MathUtils.clamp((x0 + x1) / 2, 360, 1560), Math.max(280, y0 + 40))).setZ(0.25);
        tag.mesh.renderOrder = 7;
        tag.mesh.userData.noBillboard = true;
        if (sp.action.startsWith('portal:')) tag.mesh.userData.portal = sp.action.slice(7); else tag.mesh.userData.clubAction = sp.action;
        g.add(tag.mesh);
        this.labels.push(tag);
        this.hubTargets.push(tag.mesh);
      }
      g.add(m);
      this.hubTargets.push(m);
    };
    v.spots.forEach(addSpot);
    // dig-site search: finds poke out of the sand until you dig them up
    this.huntNodes.clear();
    this.huntRedraws = [];
    this.addFindNode = null;
    this.measureOverlay = null; this.measureAt = null;
    if (this.state.zone === 'camp' && viewId === 'outside') {
      const addFind = (f: HuntFind) => {
          const [cx, by, hgt] = f.at;
          const plane = new CanvasPlane(320, 320, S(hgt * 1.4));
          const img = new Image();
          const paint = () => img.complete && img.width && plane.draw((ctx, w, h) => {
            // the find, tilted and half sunk in a little mound of sand
            const s = Math.min((w * 0.8) / img.width, (h * 0.8) / img.height);
            ctx.save(); ctx.translate(w / 2, h * 0.62); ctx.rotate(((cx % 7) - 3) * 0.06);
            ctx.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s); ctx.restore();
            const [sr, sg, sb] = this.sandColor(v.image, cx, by);
            const g2 = ctx.createRadialGradient(w / 2, h * 0.86, 4, w / 2, h * 0.86, w * 0.48);
            g2.addColorStop(0, `rgba(${sr},${sg},${sb},1)`); g2.addColorStop(0.6, `rgba(${sr},${sg},${sb},0.92)`); g2.addColorStop(1, `rgba(${sr},${sg},${sb},0)`);
            ctx.fillStyle = g2; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.88, w * 0.48, h * 0.17, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(120,70,30,0.35)'; for (let d = 0; d < 9; d++) { ctx.beginPath(); ctx.arc(w * (0.2 + d * 0.075), h * (0.84 + ((d * 37) % 7) * 0.012), 3, 0, Math.PI * 2); ctx.fill(); }
          });
          img.onload = paint;
          this.huntRedraws.push(paint);
          img.src = `${BASE}assets/props/camp/${f.img}`;
          plane.mesh.position.copy(P(cx, by - hgt * 0.62)).setZ((z += 0.002));
          plane.mesh.userData.clubAction = `hunt:${f.id}`;
          plane.mesh.userData.walkBox = [cx - hgt * 2.2, by - hgt * 1.8, cx + hgt * 2.2, by + hgt * 0.5];
          plane.mesh.renderOrder = 3;
          g.add(plane.mesh);
          this.labels.push(plane);
          this.hubTargets.push(plane.mesh);
          this.huntNodes.set(f.id, plane.mesh);
      };
      for (const f of HUNT_FINDS) if (!this.flags.has(foundFlag(f.id))) addFind(f);
      // buried finds show only once measured and found
      for (const f of BURIED) if (this.flags.has(revealedFlag(f.id)) && !this.flags.has(foundFlag(f.id))) addFind(f);
      this.addFindNode = addFind;
      // the tape measure's readout over the dig grid (drawn while the tape measure is in hand)
      const ov = new CanvasPlane(960, 540, W);
      ov.mesh.position.set(0, 0, 0.17);
      ov.mesh.renderOrder = 6;
      g.add(ov.mesh);
      this.labels.push(ov);
      this.measureOverlay = ov;
    }
    if (this.state.zone === 'camp' && viewId === 'tent') {
      // finds you dug up, laid out with numbered tags on the collection table
      const slots = [[1435, 702], [1531, 707], [1628, 712], [1727, 716], [1829, 722], [1404, 737], [1507, 743], [1611, 748], [1719, 754], [1829, 760]];
      this.allFinds().filter((f) => this.flags.has(foundFlag(f.id))).forEach((f, i) => {
        const [sx, sy] = slots[i] ?? slots[slots.length - 1];
        const pl = new CanvasPlane(200, 200, S(84));
        const im = new Image();
        im.onload = () => pl.draw((ctx, w, h) => {
          const sc = Math.min((w * 0.86) / im.width, (h * 0.7) / im.height);
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.86, w * 0.36, h * 0.06, 0, 0, 7); ctx.fill();
          ctx.drawImage(im, (w - im.width * sc) / 2, h * 0.86 - im.height * sc, im.width * sc, im.height * sc);
          ctx.fillStyle = '#f4ead2'; ctx.fillRect(w * 0.62, h * 0.74, 58, 30); ctx.strokeStyle = '#7a5a2a'; ctx.lineWidth = 2; ctx.strokeRect(w * 0.62, h * 0.74, 58, 30);
          ctx.fillStyle = '#3b2412'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.fillText(`#${i + 1}`, w * 0.62 + 8, h * 0.74 + 23);
        });
        im.src = `${BASE}assets/${f.id === 'ammonite' ? 'cutouts/ammonite.png' : `props/camp/${f.img}`}`;
        pl.mesh.position.copy(P(sx, sy - 30)).setZ(0.14 + i * 0.001);
        pl.mesh.renderOrder = 4;
        pl.mesh.userData.clubAction = `tablefind:${f.id}`;
        pl.mesh.userData.walkBox = [1290, 560, 1910, 1020];
        g.add(pl.mesh);
        this.labels.push(pl);
        this.hubTargets.push(pl.mesh);
      });

      const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkTexture(), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
      spark.position.copy(P(910, 900)).setZ(0.2); // on the dig kit
      spark.renderOrder = 6;
      spark.userData.size = S(110);
      g.add(spark);
      this.artSparks.push({ id: '', flag: KIT_FLAG, node: spark });
      const jspark = spark.clone(); jspark.material = spark.material.clone(); jspark.position.copy(P(640, 560)).setZ(0.2); jspark.userData.size = S(90);
      g.add(jspark);
      this.artSparks.push({ id: '', flag: 'journal-read', node: jspark });
    }

    // turn arrows at the edges, like a point-and-click adventure
    for (const side of ['left', 'right'] as const) {
      const to = v[side];
      if (!to) continue;
      const arrow = new CanvasPlane(160, 240, S(110));
      const draw = (hov: boolean) => arrow.draw((ctx, w, h) => {
        ctx.fillStyle = hov ? 'rgba(247,201,92,0.95)' : 'rgba(30,18,8,0.55)';
        ctx.beginPath();
        if (side === 'left') { ctx.moveTo(w - 30, 20); ctx.lineTo(30, h / 2); ctx.lineTo(w - 30, h - 20); }
        else { ctx.moveTo(30, 20); ctx.lineTo(w - 30, h / 2); ctx.lineTo(30, h - 20); }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#f7c95c'; ctx.lineWidth = 8; ctx.stroke();
      });
      draw(false);
      arrow.mesh.userData.clubAction = `turn:${to}`;
      arrow.mesh.userData.hoverDraw = draw;
      arrow.mesh.position.copy(P(side === 'left' ? 70 : 1850, 540)).setZ(0.15);
      arrow.mesh.userData.hudAt = arrow.mesh.position.clone();
      this.hudNodes.push(arrow.mesh);
      arrow.mesh.renderOrder = 7;
      g.add(arrow.mesh);
      this.labels.push(arrow);
      this.hubTargets.push(arrow.mesh);
    }

    // a sign at the bottom to turn straight around (the view behind is otherwise two turns away)
    if (v.behind) {
      const turn = makeLabel(`⟲ Turn around: ${v.behindLabel ?? 'behind you'}`, S(420));
      turn.mesh.position.copy(P(960, 950)).setZ(0.3);
      turn.mesh.userData.hudAt = turn.mesh.position.clone();
      turn.mesh.userData.clubAction = `turn:${v.behind}`;
      turn.mesh.userData.noBillboard = true;
      turn.mesh.renderOrder = 8;
      g.add(turn.mesh);
      this.labels.push(turn);
      this.hubTargets.push(turn.mesh);
      this.hudNodes.push(turn.mesh);
    }

    // the backpack with your latest finds, in the corner of every place (like in the Clubhouse)
    this.hubArt = [];
    {
      const bw = 210, bh = 192, pad = 12, pw = bw + pad * 2, ph = bh + pad * 2;
      const plane = new CanvasPlane(Math.round(pw * 1.6), Math.round(ph * 1.6), S(pw));
      const cw = plane.canvas.width, chh = plane.canvas.height;
      const bag: HubArtPiece = { plane, paint: (ctx, r, hov) => this.paintBag(ctx, r, hov, true), hov: false, row: -1, inner: { x: (pad / pw) * cw, y: (pad / ph) * chh, w: (bw / pw) * cw, h: (bh / ph) * chh } };
      plane.mesh.position.copy(P(48 + pw / 2, 1068 - 80 - ph / 2)).setZ(0.32);
      plane.mesh.userData.hudAt = plane.mesh.position.clone();
      plane.mesh.userData.clubAction = 'backpack';
      plane.mesh.userData.noBillboard = true;
      plane.mesh.userData.hoverDraw = (h: boolean) => { bag.hov = h; this.paintHubArt(bag); };
      plane.mesh.renderOrder = 8;
      g.add(plane.mesh);
      this.labels.push(plane);
      this.hubTargets.push(plane.mesh);
      this.hudNodes.push(plane.mesh);
      this.hubArt.push(bag);
      this.paintHubArt(bag);
    }

    // after walking up to something: a sign to step back and see the whole room again
    {
      const back = makeLabel('⤺ Step back', S(300));
      back.mesh.position.copy(P(960, 64)).setZ(0.3);
      back.mesh.userData.hudAt = back.mesh.position.clone();
      back.mesh.userData.zoomedOnly = true;
      back.mesh.userData.clubAction = 'stepback';
      back.mesh.renderOrder = 8;
      back.mesh.visible = false;
      g.add(back.mesh);
      this.labels.push(back);
      this.hubTargets.push(back.mesh);
      this.hudNodes.push(back.mesh);
    }

    // people standing in the picture
    for (const vc of v.characters ?? []) {
      const c = CHARACTERS.find((x) => x.id === vc.id);
      if (!c) continue;
      this.spawnCharacter(c);
      const node = this.characterNodes[this.characterNodes.length - 1];
      this.dynamicGroup.remove(node);
      node.position.copy(P(vc.x, vc.feet)).setZ(0.1);
      node.scale.setScalar(S(vc.height) / (c.model ? 1.7 : (0.95 * 1000) / 512));
      node.rotation.set(0, 0, 0);
      node.traverse((o) => {
        o.userData.billboard = false;
        if ((o as THREE.Mesh).geometry?.type === 'CircleGeometry') o.visible = false;
        if ((o as THREE.Mesh).isMesh && o.renderOrder < 2) o.renderOrder = 2; // over their shadow
      });
      g.add(node);
      // feet on the floor: a soft contact shadow, and a fainter one falling away from the light
      const sw = S(vc.height) * 0.46;
      const contact = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * 0.2), new THREE.MeshBasicMaterial({ map: this.shadowTexture(), transparent: true, depthWrite: false, opacity: 0.85, toneMapped: false, fog: false }));
      contact.position.copy(P(vc.x, vc.feet - 4)).setZ(0.05);
      contact.renderOrder = 1.5;
      g.add(contact);
      if (vc.light) {
        const cast = new THREE.Mesh(new THREE.PlaneGeometry(sw * 1.7, sw * 0.26), new THREE.MeshBasicMaterial({ map: this.shadowTexture(), transparent: true, depthWrite: false, opacity: 0.4, toneMapped: false, fog: false }));
        cast.position.copy(P(vc.x - vc.light * vc.height * 0.3, vc.feet - 2)).setZ(0.04);
        cast.renderOrder = 1.4;
        g.add(cast);
      }
      if (c.model) { // 3D people turn to face you
        g.updateMatrixWorld(true);
        const np = node.getWorldPosition(new THREE.Vector3());
        const cp = this.camera.getWorldPosition(new THREE.Vector3()).setY(np.y);
        node.lookAt(cp);
      }
    }
    // things standing in front of the people (a guide's kiosk), with any lit screen on them
    for (const pr of v.props ?? []) {
      if (this.propGone(pr) && !pr.showWhen) continue;
      const [x0, y0, x1, y1] = pr.box;
      const ptex = this.textureLoader.load(`${BASE}assets/${this.propImage(pr)}`);
      ptex.colorSpace = THREE.SRGBColorSpace;
      ptex.anisotropy = 8;
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(S(x1 - x0), S(y1 - y0)), new THREE.MeshBasicMaterial({ map: ptex, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
      pm.position.copy(P((x0 + x1) / 2, (y0 + y1) / 2)).setZ(0.12);
      pm.renderOrder = 3;
      if (pr.action) pm.userData.clubAction = pr.action;
      pm.userData.walkBox = pr.walk ?? pr.box;
      if (pr.stages || pr.hideWhen || pr.hideFound || pr.showWhen) this.openables.push({ mesh: pm, prop: pr, shown: this.propImage(pr) });
      g.add(pm);
      if (this.propGone(pr)) pm.visible = false; else this.hubTargets.push(pm);
      if (pr.screen) {
        const who = CHARACTERS.find((x) => x.id === pr.screen!.for);
        const k = new KioskScreen(pr.screen.corners.map(([x, y]) => P(x, y).setZ(0.13)), pr.screen.for, who?.name ?? 'Guide');
        k.mesh.renderOrder = 3.5;
        if (pr.action) k.mesh.userData.clubAction = pr.action;
        k.mesh.userData.walkBox = pr.walk ?? pr.box;
        g.add(k.mesh);
        this.hubTargets.push(k.mesh);
        this.kiosks.push(k);
      }
    }
    this.refreshKiosks();
    g.traverse((o) => { o.userData.noBillboard = true; });
    this.applyDarkness();
    if (this.flags.has(TOMB_OPEN) && this.state.zone === 'tomb' && viewId === 'hall') {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
      glow.position.copy(P(960, 300)).setZ(0.05); glow.scale.setScalar(S(900));
      g.add(glow);
    }
  }

  private haloTex: THREE.Texture | null = null;
  /** A soft dark disc that sits behind a sparkle for contrast. */
  private haloTexture() {
    if (this.haloTex) return this.haloTex;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    const gr = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
    gr.addColorStop(0, 'rgba(40,18,0,0.7)'); gr.addColorStop(0.45, 'rgba(40,18,0,0.5)'); gr.addColorStop(1, 'rgba(40,18,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128);
    this.haloTex = new THREE.CanvasTexture(c); this.haloTex.colorSpace = THREE.SRGBColorSpace;
    return this.haloTex;
  }

  private sparkTex: THREE.Texture | null = null;
  private shadowTex: THREE.Texture | null = null;
  /** Soft dark oval for shadows under people standing in the pictures. */
  private shadowTexture() {
    if (this.shadowTex) return this.shadowTex;
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.translate(128, 32); ctx.scale(1, 0.25);
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, 126);
    gr.addColorStop(0, 'rgba(25,12,4,0.75)'); gr.addColorStop(0.45, 'rgba(25,12,4,0.45)'); gr.addColorStop(1, 'rgba(25,12,4,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, 126, 0, Math.PI * 2); ctx.fill();
    this.shadowTex = new THREE.CanvasTexture(c);
    this.shadowTex.colorSpace = THREE.SRGBColorSpace;
    return this.shadowTex;
  }

  private sparkTexture() {
    if (this.sparkTex) return this.sparkTex;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d')!;
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.25, 'rgba(255,220,120,0.8)'); gr.addColorStop(1, 'rgba(255,200,80,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = 'rgba(255,255,240,0.95)'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(64, 8); x.lineTo(64, 120); x.moveTo(8, 64); x.lineTo(120, 64); x.stroke();
    this.sparkTex = new THREE.CanvasTexture(c);
    return this.sparkTex;
  }

  // ---------------- the tomb mystery: The Pharaoh's Secret Name ----------------
  private symbolsFound(): SymbolId[] {
    return MYSTERY.filter((m) => m.symbol && this.flags.has(m.flag)).map((m) => m.symbol!) as SymbolId[];
  }

  /** Clickable spots on the painted wall, jars, table and sarcophagus, each marked with a sparkle. */
  private spawnMystery() {
    const z = ZONES.tomb;
    if (!z.room) return;
    const eye = new THREE.Vector3(SPAWN.x, EYE_HEIGHT, SPAWN.z);
    const sparkTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const x = c.getContext('2d')!;
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.25, 'rgba(255,220,120,0.8)'); g.addColorStop(1, 'rgba(255,200,80,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      x.strokeStyle = 'rgba(255,255,240,0.95)'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(64, 8); x.lineTo(64, 120); x.moveTo(8, 64); x.lineTo(120, 64); x.stroke();
      return new THREE.CanvasTexture(c);
    })();
    for (const step of MYSTERY) {
      const [x0, y0, x1, y1] = step.box;
      const c = roomPoint(z.room, EYE_HEIGHT, z.panoramaYaw ?? 0, (x0 + x1) / 2, (y0 + y1) / 2, 1774, 887);
      const wAng = ((x1 - x0) / 1774) * Math.PI * 2, hAng = ((y1 - y0) / 887) * Math.PI;
      const d = c.dist * 0.94;
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.6, wAng * d * Math.cos(c.el)), Math.max(0.6, hAng * d)), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
      plane.position.copy(eye).addScaledVector(c.dir, d);
      plane.lookAt(eye);
      plane.userData.mystery = step;
      this.dynamicGroup.add(plane);
      this.mysteryNodes.push(plane);
      const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      spark.position.copy(eye).addScaledVector(c.dir, d * 0.97);
      spark.scale.setScalar(0.5);
      spark.renderOrder = 6;
      spark.userData.mystery = step;
      this.dynamicGroup.add(spark);
      this.sparkles.push({ step, node: spark });
    }
    if (this.flags.has(TOMB_OPEN)) this.spawnTreasury();
  }

  /**
   * After the lid opens, the treasures appear where a real royal tomb kept them (based on Tutankhamun's tomb, KV62):
   * the burial goods stand against the walls beside the matching painted furniture, a guardian statue
   * stands beside the doorway to the burial niche, and the coffin rests in the niche. The middle of the floor stays clear.
   */
  private spawnTreasury() {
    const at = (right: number, fwd: number) => new THREE.Vector3(SPAWN.x + right, 0, SPAWN.z - fwd);
    const face = (o: THREE.Object3D, right: number, fwd: number) => { o.position.copy(at(right, fwd)); o.lookAt(SPAWN.x, o.position.y, SPAWN.z); };
    // guardian statue beside the niche doorway (like the two guardian statues at Tutankhamun's burial chamber door)
    const statue = this.model3d('amenhotep-ii', 1.75);
    face(statue, 2.2, 6.6);
    // treasure chest against the left wall, next to the painted chest of gold
    const chest = this.sprite('cutouts/treasure-chest.png', 0.7, { shadow: true });
    face(chest, -5.2, -2.4);
    // small burial goods on stands along the right wall, beside the painted table of scrolls
    for (const [slug, hgt, r, f] of [['ushabti-figures-1', 0.45, 5.2, 0.6], ['mummy-of-a-cat', 0.5, 5.2, 2.0]] as const) {
      const ped = this.sprite('props/egypt-pedestal.png', 0.8, { shadow: true });
      face(ped, r, f);
      const m = this.model3d(slug, hgt);
      face(m, r, f);
      m.position.y = 0.78;
      this.dynamicGroup.add(ped, m);
    }
    const glow = new THREE.PointLight(0xffd27a, 4, 6);
    glow.position.copy(at(0, 7.2)).setY(1.6);
    this.dynamicGroup.add(chest, statue, glow);
  }

  private puzzleView(step: MysteryStep, extra: Partial<PuzzleView> = {}): PuzzleView {
    // close-up: the part of the scene picture where this clue is
    let image: PuzzleView['image'];
    const zv = ZONE_VIEWS.tomb;
    for (const v of Object.values(zv?.views ?? {})) {
      const sp = v.spots.find((s) => s.action === `mystery:${step.id}`);
      const img = this.viewImages.get(v.image);
      if (sp && img) { const [x0, y0, x1, y1] = sp.box; image = { img, sx: x0, sy: y0, sw: x1 - x0, sh: y1 - y0 }; break; }
    }
    return { title: step.title, subject: step.subject, text: step.intro, collected: this.symbolsFound(), image, ...extra };
  }

  private openStep(step: MysteryStep) {
    if (this.tools.held !== 'lantern' && this.state.zone === 'tomb') {
      this.say("It's too dark to see", 'Take the Oil Lantern out of your backpack so you can look closely.');
      return;
    }
    if (!this.flags.has(TOMB_MET)) {
      this.say(step.title, 'Something about this looks important... Talk to Meritamun first. She is standing beside the golden sarcophagus.');
      return;
    }
    const { pos, dir } = this.headPose();
    this.panel.hide();
    let view: PuzzleView;
    if (step.id === 'sarcophagus') {
      const found = this.symbolsFound();
      if (this.flags.has(TOMB_OPEN)) view = this.puzzleView(step, { text: NAME_REVEAL, cartouche: [...NAME_ORDER] });
      else if (found.length < 3) {
        const missing = MYSTERY.filter((m) => m.symbol && !this.flags.has(m.flag)).map((m) => m.title).join(', ');
        view = this.puzzleView(step, { cartouche: [], note: { text: `You have ${found.length} of 3 name signs. Still to find: ${missing}.`, good: false } });
      } else {
        this.puzzleState = { step, q: 0, cartouche: [] };
        view = this.puzzleView(step, { cartouche: [], symbols: ['su', 'ra', 'mes'], text: step.intro + ' Tap the signs in order.' });
      }
    } else if (this.flags.has(step.flag)) {
      const last = step.questions[step.questions.length - 1];
      view = this.puzzleView(step, { note: { text: `Solved! ${last.right}`, good: true } });
    } else {
      this.puzzleState = { step, q: 0, cartouche: [] };
      const q = step.questions[0];
      view = this.puzzleView(step, { text: `${step.intro} ${q.text}`, options: q.options });
    }
    this.puzzle.open(view, pos, dir);
    this.narrator.play(`tomb-${step.id}`);
    this.sfx.click();
    this.setState({ inspecting: `puzzle:${step.id}`, backpackOpen: false });
  }

  private puzzleAction(obj: THREE.Object3D) {
    const act = this.puzzle.action(obj);
    if (!act || act.type === 'none') return;
    if (act.type === 'close') { this.sfx.click(); this.closePanel(); this.setState({ inspecting: null }); return; }
    const ps = this.puzzleState;
    if (!ps) return;
    const step = ps.step;
    if (step.id === 'sarcophagus') {
      const order: SymbolId[] = ['su', 'ra', 'mes'];
      const sym = order[act.index];
      if (ps.cartouche.includes(sym)) return;
      ps.cartouche.push(sym);
      this.sfx.click();
      if (ps.cartouche.length < 3) { this.puzzle.set(this.puzzleView(step, { cartouche: [...ps.cartouche], symbols: order, text: step.intro + ' Tap the signs in order.' })); return; }
      this.trackAnswer('tomb:cartouche', ps.cartouche.every((s, i) => s === NAME_ORDER[i]), 'History', 'Write the pharaoh\'s name in the cartouche');
      if (ps.cartouche.every((s, i) => s === NAME_ORDER[i])) {
        this.learn(TOMB_OPEN);
        for (const id of step.rewards) { const a = ARTIFACTS.find((x) => x.id === id); if (a) this.discover(a); }
        this.sfx.fanfare();
        this.puzzleState = null;
        this.puzzle.set(this.puzzleView(step, { cartouche: [...NAME_ORDER], text: NAME_REVEAL, note: { text: `Mission complete! ${step.rewards.length} treasures were added to your backpack.`, good: true } }));
        this.spawnTreasury();
        this.narrator.play('tomb-reveal');
      } else {
        this.sfx.wrong();
        ps.cartouche = [];
        this.puzzle.set(this.puzzleView(step, { cartouche: [], symbols: order, text: step.intro + ' Tap the signs in order.', note: { text: 'The lid does not move. Try a different order. Hint: ask Meritamun which part of a royal name comes first.', good: false } }));
        this.narrator.play('tomb-cartouche-wrong');
      }
      return;
    }
    const q = step.questions[ps.q];
    this.trackAnswer(`tomb:${step.id}:q${ps.q}`, act.index === q.answer, step.flag && CLUES[step.flag] ? CLUES[step.flag].subject : undefined, q.text, { chose: q.options[act.index ?? -1], right: q.options[q.answer] });
    if (act.index === q.answer) {
      this.sfx.correct();
      if (ps.q + 1 < step.questions.length) {
        ps.q++;
        const nq = step.questions[ps.q];
        this.puzzle.set(this.puzzleView(step, { text: nq.text, options: nq.options, note: { text: q.right, good: true } }));
        this.narrator.play(`tomb-${step.id}-q${ps.q}`);
        return;
      }
      this.learn(step.flag);
      for (const id of step.rewards) { const a = ARTIFACTS.find((x) => x.id === id); if (a) this.discover(a); }
      this.puzzleState = null;
      this.puzzle.set(this.puzzleView(step, { text: step.intro, note: { text: q.right + (step.rewards.length ? ' A treasure was added to your backpack.' : ''), good: true } }));
      this.narrator.play(`tomb-${step.id}-done`);
    } else {
      this.sfx.wrong();
      this.setVitals({ hearts: Math.max(0, this.state.hearts - 1) });
      this.puzzle.set(this.puzzleView(step, { text: q.text, options: q.options, note: { text: q.wrong, good: false } }));
      this.narrator.play(`tomb-${step.id}-wrong${ps.q}`);
    }
  }

  /** Next thing to do in the tomb (for the tablet and the phone). */
  private tombNext(): string {
    if (!this.flags.has(TOMB_MET)) return 'Talk to Meritamun beside the golden sarcophagus.';
    const s = MYSTERY.find((m) => !this.flags.has(m.flag));
    return s ? `Look closely at ${s.title.replace(/^The /, 'the ')}.` : 'All done! The sarcophagus is open.';
  }

  // ---------------- point-and-click spots ----------------
  private spotWorld([right, fwd]: [number, number]) { return new THREE.Vector3(SPAWN.x + right, 0, SPAWN.z - fwd); }

  private spawnSpots(spots: [number, number][]) {
    this.currentSpot = 0;
    if (spots.length < 2) return;
    spots.forEach((sp, i) => {
      const g = new THREE.Group();
      g.position.copy(this.spotWorld(sp)).setY(0.03);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 40), new THREE.MeshBasicMaterial({ color: 0x9df0ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.32, 40), new THREE.MeshBasicMaterial({ color: 0x9df0ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
      disc.rotation.x = -Math.PI / 2;
      // footprints
      const fp = new THREE.Group();
      for (const [x, z] of [[-0.07, 0.05], [0.07, -0.08]]) {
        const f = new THREE.Mesh(new THREE.CircleGeometry(0.055, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
        f.scale.set(1, 1.7, 1); f.rotation.x = -Math.PI / 2; f.position.set(x, 0.002, z);
        fp.add(f);
      }
      const hitArea = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.25, 16), new THREE.MeshBasicMaterial({ visible: false }));
      g.add(ring, disc, fp, hitArea);
      g.userData.spot = i;
      g.traverse((o) => { o.userData.spot = i; o.renderOrder = 5; });
      g.visible = i !== 0;
      this.dynamicGroup.add(g);
      this.spotNodes.push(g);
    });
  }

  private goToSpot(i: number) {
    const spots = ZONES[this.state.zone].spots;
    if (!spots?.[i] || i === this.currentSpot) return;
    this.closePanel();
    const target = this.spotWorld(spots[i]);
    const { pos } = this.headPose();
    // move the rig so the head lands on the spot (keeps your real-world offset in the headset)
    const to = this.rig.position.clone().add(new THREE.Vector3(target.x - pos.x, 0, target.z - pos.z));
    this.glide = { from: this.rig.position.clone(), to, t: 0, dur: this.renderer.xr.isPresenting ? 0.25 : 0.8 };
    this.currentSpot = i;
    this.spotNodes.forEach((n, k) => (n.visible = k !== i));
    this.sfx.click();
  }

  private updateGlide(dt: number, t: number) {
    for (const n of this.spotNodes) n.children[0].scale.setScalar(1 + Math.sin(t * 3) * 0.06);
    const g = this.glide;
    if (!g) return;
    g.t = Math.min(1, g.t + dt / g.dur);
    const e = g.t < 0.5 ? 2 * g.t * g.t : 1 - Math.pow(-2 * g.t + 2, 2) / 2;
    this.rig.position.lerpVectors(g.from, g.to, e);
    if (g.t >= 1) this.glide = null;
  }

  // ---------------- characters & conversations ----------------
  private isLocked(a: Artifact) {
    const lock = LOCKS[a.id];
    return !!lock && !this.flags.has(lock.flag) && !this.state.discovered.includes(a.id);
  }

  /** A 3D character with a talking face (arms lowered from the T-pose, feet on the floor, facing you). */
  private spawn3dCharacter(c: Character, node: THREE.Group) {
    const entry = { root: node, face: [] as THREE.Mesh[], nextBlink: 2, mouth: 0, shape: 0, nextShape: 0 } as Parameters<typeof this.char3d.set>[1];
    this.char3d.set(c.id, entry);
    // invisible column so the whole person is easy to click
    const hitBox = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.7, 12), new THREE.MeshBasicMaterial({ visible: false }));
    hitBox.position.y = 0.85;
    node.add(hitBox, this.blobShadow(0.7, 0.5));
    void this.gltf.loadAsync(`${BASE}assets/models/${c.model}.glb`).then((res) => {
      const m = res.scene;
      const bones: Record<string, THREE.Bone> = {};
      m.traverse((o) => {
        if ((o as THREE.Bone).isBone) bones[o.name] = o as THREE.Bone;
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.frustumCulled = false;
          mesh.renderOrder = 2; // after the scene picture, so feet stepping back are never painted over
          if (mesh.morphTargetDictionary && 'Open' in mesh.morphTargetDictionary) entry.face.push(mesh);
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mt of mats) { const sm = mt as THREE.MeshStandardMaterial; if (sm.alphaMap || sm.transparent) { sm.alphaTest = 0.12; sm.transparent = false; sm.depthWrite = true; sm.side = THREE.DoubleSide; } }
        }
        o.userData.character = c;
      });
      node.add(m);
      // body animations from the model (idle standing, talking with hands)
      if (res.animations.length) {
        entry.mixer = new THREE.AnimationMixer(m);
        const clip = (...keys: string[]) => keys.map((k) => res.animations.find((a) => a.name.toLowerCase().includes(k))).find((a) => a);
        // idle: holding a clipboard if the model has it; greeting when you start talking; a few talking clips to vary
        // a "hold" clip keeps one arm holding a prop (the clipboard) through every other animation
        const hold = res.animations.find((a) => /^hold_/i.test(a.name));
        if (hold) {
          // only that arm (e.g. Hold_Clipboard_Left: the left arm, forearm and hand)
          const side = /right$/i.test(hold.name) ? 'Right' : 'Left';
          hold.tracks = hold.tracks.filter((t) => new RegExp(`${side}(Arm|ForeArm|Hand)\\.quaternion$`).test(t.name));
          const held = new Set(hold.tracks.map((t) => t.name));
          for (const a of res.animations) if (a !== hold) a.tracks = a.tracks.filter((t) => !held.has(t.name));
        }
        const idle = clip('clip_board', 'idle'), greet = clip('welcom', 'wave');
        const talks = res.animations.filter((a) => /explain|chat|talk/i.test(a.name));
        entry.acts = {};
        if (hold) { entry.holdsProp = true; entry.mixer.clipAction(hold).play(); }
        if (idle) entry.acts.idle = entry.mixer.clipAction(idle);
        if (greet) { const g = entry.mixer.clipAction(greet); g.setLoop(THREE.LoopOnce, 1); g.clampWhenFinished = true; entry.acts.greet = g; entry.greetLen = greet.duration; }
        talks.forEach((c2, i) => { entry.acts![`talk${i}`] = entry.mixer!.clipAction(c2); });
        entry.talkCount = talks.length;
        entry.cur = 'idle';
        entry.acts.idle?.play();
        // a prop in the hand (clipboard) is put away while they talk with their hands
        const prop = m.getObjectByName('Clipboard');
        if (prop) { entry.prop = prop; entry.propScale = prop.scale.clone(); entry.propShow = 1; }
        // keep them on their spot: some clips drift the hips around the floor
        const hips = Object.values(bones).find((b) => /hips$/i.test(b.name));
        if (hips) { entry.hips = hips; entry.hipsRest = hips.position.clone(); entry.hipsRestQ = hips.quaternion.clone(); }
        // hips, spine, neck and head keep facing forward (gestures stay, turning away does not)
        entry.facing = Object.values(bones).filter((b) => /(hips|spine\d*|neck|head)$/i.test(b.name)).map((b) => ({ bone: b, rest: b.quaternion.clone() }));
      }
      m.updateMatrixWorld(true);
      // lower the arms from the T-pose
      const lower = (b: THREE.Bone | undefined, angle: number) => {
        if (!b?.parent) return;
        const pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
        const wq = b.getWorldQuaternion(new THREE.Quaternion());
        const axis = new THREE.Vector3(0, 0, 1).applyQuaternion(node.getWorldQuaternion(new THREE.Quaternion()));
        const nw = new THREE.Quaternion().setFromAxisAngle(axis, angle).multiply(wq);
        b.quaternion.copy(pq.invert().multiply(nw));
        b.updateMatrixWorld(true);
      };
      lower(bones.CC_Base_L_Upperarm, -1.2);
      lower(bones.CC_Base_R_Upperarm, 1.2);
      // feet on the floor
      node.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(m).applyMatrix4(node.matrixWorld.clone().invert()); // in the person's own space
      m.position.y -= box.min.y;
      entry.jaw = bones.CC_Base_JawRoot;
      entry.head = bones.CC_Base_Head;
      entry.spine = bones.CC_Base_Spine02;
      entry.jawRest = entry.jaw?.quaternion.clone();
      entry.headRest = entry.head?.quaternion.clone();
    }).catch(() => { /* model missing */ });
  }

  /** Face and idle animation for 3D characters. `loud` is how loud their voice is right now (0 when quiet). */
  private animate3dCharacter(id: string, t: number, dt: number, talking: boolean, loud: number) {
    const e = this.char3d.get(id);
    if (!e) return;
    // mouth: open with the voice, switching between talking shapes
    const target = talking ? Math.min(1, loud * 14) * (0.55 + 0.45 * Math.abs(Math.sin(t * 17))) : 0;
    e.mouth += (target - e.mouth) * Math.min(1, dt * 18);
    if (t > e.nextShape) { e.shape = Math.floor(Math.random() * 4); e.nextShape = t + 0.12 + Math.random() * 0.12; }
    const shapes = ['Open', 'Wide', 'Tight_O', 'Lip_Open'];
    // blink every few seconds
    if (t > e.nextBlink + 0.15) e.nextBlink = t + 2.5 + Math.random() * 3;
    const blink = t > e.nextBlink ? Math.sin(((t - e.nextBlink) / 0.15) * Math.PI) : 0;
    for (const f of e.face) {
      const d = f.morphTargetDictionary!, inf = f.morphTargetInfluences!;
      shapes.forEach((sname, i) => { if (d[sname] !== undefined) inf[d[sname]] = i === e.shape ? e.mouth : 0; });
      if (d.Open !== undefined) inf[d.Open] = Math.max(inf[d.Open], e.mouth * 0.7);
      if (d.Eye_Blink !== undefined) inf[d.Eye_Blink] = blink;
      if (d.Mouth_Smile !== undefined) inf[d.Mouth_Smile] = talking ? 0.15 : 0.3;
    }
    if (e.jaw && e.jawRest) e.jaw.quaternion.copy(e.jawRest).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), e.mouth * 0.22));
    if (e.head && e.headRest) e.head.quaternion.copy(e.headRest).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 0.7) * 0.03, Math.sin(t * 0.5) * 0.05, talking ? Math.sin(t * 2.3) * 0.03 : 0)));
    if (e.spine) e.spine.scale.setScalar(1 + Math.sin(t * 1.6) * 0.006);
    // switch between the idle and talking body animations
    if (e.mixer) {
      if (talking && !e.talking) e.talkIdx = (e.talkIdx ?? -1) + 1; // a different talking clip each time they speak
      e.talking = talking;
      const now = performance.now() / 1000;
      const want = (e.greetUntil ?? 0) > now && e.acts?.greet ? 'greet' : talking && e.talkCount ? `talk${(e.talkIdx ?? 0) % e.talkCount}` : 'idle';
      if (e.acts && want !== e.cur && e.acts[want]) {
        const from = e.cur ? e.acts[e.cur] : undefined, to = e.acts[want];
        to.reset().setEffectiveWeight(1).fadeIn(0.35).play();
        from?.fadeOut(0.35);
        e.cur = want;
      }
      if (e.prop && e.propScale) {
        e.propShow = THREE.MathUtils.clamp((e.propShow ?? 1) + (e.cur === 'idle' || e.holdsProp ? dt : -dt) * 3, 0, 1);
        e.prop.visible = e.propShow > 0.02;
        e.prop.scale.copy(e.propScale).multiplyScalar(e.propShow);
      }
      e.mixer.update(dt);
      if (e.hips && e.hipsRest) { e.hips.position.x = e.hipsRest.x; e.hips.position.z = e.hipsRest.z; }
      for (const { bone, rest } of e.facing ?? []) { // take out any turn around the vertical axis
        if (!bone.parent) continue;
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
        const d = bone.quaternion.clone().multiply(rest.clone().invert());
        const p = up.multiplyScalar(up.x * d.x + up.y * d.y + up.z * d.z);
        bone.quaternion.premultiply(new THREE.Quaternion(p.x, p.y, p.z, d.w).normalize().invert());
        bone.updateMatrixWorld(true);
      }
    } else if (!e.head) { // model without bones: gentle sway of the whole person
      const m = e.root.children[e.root.children.length - 1];
      if (m) { m.rotation.y = Math.sin(t * 0.5) * 0.04; m.scale.y = 1 + Math.sin(t * 1.6) * 0.004; }
    }
  }

  private spawnCharacter(c: Character) {
    if (c.model) {
      const node = new THREE.Group();
      let x: number, z: number;
      if (c.at) [x, z] = c.at;
      else { const [deg, r] = c.polar ?? [0, 3]; const a = THREE.MathUtils.degToRad(deg); x = SPAWN.x + Math.sin(a) * r; z = SPAWN.z - Math.cos(a) * r; }
      node.position.set(x, 0, z);
      node.lookAt(SPAWN.x, 0, SPAWN.z);
      node.userData.character = c;
      this.dynamicGroup.add(node);
      this.characterNodes.push(node);
      this.spawn3dCharacter(c, node);
      return;
    }
    const node = new THREE.Group();
    let x: number, z: number;
    if (c.at) [x, z] = c.at;
    else {
      const [deg, r] = c.polar ?? [0, 3];
      const a = THREE.MathUtils.degToRad(deg);
      x = SPAWN.x + Math.sin(a) * r; z = SPAWN.z - Math.cos(a) * r;
    }
    node.position.set(x, 0, z);
    // Placeholder standee (swap for a picture in public/assets/characters/ via `image`)
    const card = new CanvasPlane(512, 1000, 0.95);
    const drawCard = (img?: HTMLImageElement) => card.draw((ctx, w, h) => {
      if (img) {
        const s = Math.min(w / img.width, (h - 120) / img.height);
        ctx.drawImage(img, (w - img.width * s) / 2, h - img.height * s, img.width * s, img.height * s); // feet at the bottom edge
      } else {
        // simple robed figure with an emoji face
        ctx.fillStyle = c.robe;
        ctx.beginPath(); ctx.moveTo(w / 2 - 70, 300); ctx.lineTo(w / 2 + 70, 300); ctx.lineTo(w / 2 + 170, h - 130); ctx.lineTo(w / 2 - 170, h - 130); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(w / 2 - 6, 320, 12, h - 460);
        // drawn face (works everywhere, no emoji font needed)
        const cx = w / 2, cy = 190;
        ctx.fillStyle = '#2b1a10'; ctx.beginPath(); ctx.arc(cx, cy - 18, 112, Math.PI, 0); ctx.fill(); // hair
        ctx.fillStyle = '#b97a4f'; ctx.beginPath(); ctx.arc(cx, cy, 100, 0, Math.PI * 2); ctx.fill(); // face
        ctx.fillStyle = '#2b1a10'; ctx.fillRect(cx - 112, cy - 40, 30, 120); ctx.fillRect(cx + 82, cy - 40, 30, 120);
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx - 36, cy - 6, 17, 0, Math.PI * 2); ctx.arc(cx + 36, cy - 6, 17, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2b1a10'; ctx.beginPath(); ctx.arc(cx - 34, cy - 4, 9, 0, Math.PI * 2); ctx.arc(cx + 38, cy - 4, 9, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#6b2f22'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy + 28, 34, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
        ctx.fillStyle = '#d4a640'; ctx.fillRect(cx - 110, cy + 112, 220, 22); // collar
        ctx.font = '90px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c.emoji, w - 80, 80);
      }
      // name tag above the head
      const ty = img ? 8 : h - 112;
      ctx.fillStyle = 'rgba(40,26,14,0.9)'; roundRect(ctx, 30, ty, w - 60, 100, 40); ctx.fill();
      ctx.fillStyle = '#ffd36b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 44px system-ui, sans-serif'; ctx.fillText(`💬 ${c.name}`, w / 2, ty + 36);
      ctx.fillStyle = '#e8d8b8'; ctx.font = '28px system-ui, sans-serif'; ctx.fillText(c.role, w / 2, ty + 76);
    });
    const imgs: { closed?: HTMLImageElement; open?: HTMLImageElement } = {};
    const view = { card, open: false, phase: Math.random() * 6, draw: (open: boolean) => drawCard((open && imgs.open) || imgs.closed) };
    view.draw(false);
    const CARD_H = (0.95 * 1000) / 512;
    if (c.image) {
      const img = new Image();
      img.onload = () => {
        imgs.closed = img; view.draw(view.open);
        // stand on the feet: lower the card by the name-tag strip and any empty rows under the feet in the picture
        const sc = Math.min(512 / img.width, 880 / img.height);
        card.mesh.position.y = CARD_H / 2 - ((emptyRowsBelow(img) * sc) / 1000) * CARD_H;
      };
      img.src = `${BASE}assets/characters/${c.image}`;
    }
    if (c.talkImage) { const img = new Image(); img.onload = () => { imgs.open = img; }; img.src = `${BASE}assets/characters/${c.talkImage}`; }
    this.charViews.set(c.id, view);
    card.mesh.position.y = CARD_H / 2;
    card.mesh.userData.billboard = true;
    this.labels.push(card);
    node.add(card.mesh, this.blobShadow(0.7, 0.5));
    node.userData.character = c;
    node.traverse((o) => { o.userData.character = c; });
    this.dynamicGroup.add(node);
    this.characterNodes.push(node);
  }

  private visibleTopics(c: Character) {
    return c.topics.map((t, i) => ({ t, i })).filter(({ t }) => (!t.requires || this.flags.has(t.requires)) && !(t.hideWhen && this.flags.has(t.hideWhen)));
  }

  private showTopics(c: Character, line: string) {
    this.pendingTask = null;
    const list: ({ t: Topic; i: number } | 'gift')[] = [...this.visibleTopics(c)];
    // like Nancy Drew: anyone can be asked for a hint (first, so it is always on the first page)
    // newly unlocked story questions (not asked yet) jump to the front, so they're easy to find
    const fresh = (e: (typeof list)[number]) => e !== 'gift' && !!e.t.requires && !(e.t.sets && this.flags.has(e.t.sets)) && !this.asked.has(`${c.id}:${e.i}`);
    list.sort((a, b) => Number(fresh(b)) - Number(fresh(a)));
    if (!list.some((e) => e !== 'gift' && e.t.game === 'hint')) list.unshift({ t: HINT_TOPIC, i: -1 });
    if ((this.state.pouch.necklace ?? 0) > 0 && c.giftThanks) list.unshift('gift');
    // 5 buttons fit: with more topics, show 4 at a time plus "More questions"
    const per = list.length > 5 ? 4 : 5;
    const pages = Math.ceil(list.length / per);
    this.topicPage %= Math.max(1, pages);
    const shown: ({ t: Topic; i: number } | 'more' | 'gift')[] = list.slice(this.topicPage * per, this.topicPage * per + per);
    if (pages > 1) shown.push('more');
    this.shownTopics = shown;
    this.dialogue.show(line, shown.map((e) => {
      if (e === 'more') return { text: `More questions (${this.topicPage + 1}/${pages}) ▸`, tag: '' };
      if (e === 'gift') return { text: '🎁 Give the faience necklace', tag: 'Gift' };
      const { t, i } = e;
      const key = `${c.id}:${i}`;
      const task = !!t.options || !!t.game;
      const done = task ? !!t.sets && this.flags.has(t.sets) : this.asked.has(key);
      const reward = t.reward?.deben ? ` · ${t.reward.deben} deben` : '';
      return { text: t.ask, asked: done && !t.shop && t.game !== 'hint', tag: t.game === 'hint' ? '💡 Hint' : t.shop ? '🛍 Shop' : task ? (done ? 'Solved' : `Task · ${t.subject ?? ''}${reward}`) : t.sets && !done ? 'Clue' : t.subject };
    }));
  }


  /** Free slot beside the conversation (the side away from it, else beyond it), at the panel distance. */
  private freeSlot(width: number) {
    const L = this.talkLayout;
    if (!L) return null;
    const pad = 0.04;
    const opp = { c: L.charX - L.side * (L.gap + width / 2), room: L.side > 0 ? (L.charX - L.gap) + L.visHalf : L.visHalf - (L.charX + L.gap) };
    const beyond = { c: L.offset + L.side * (L.halfW + pad + width / 2), room: L.side > 0 ? L.visHalf - (L.offset + L.halfW + pad) : (L.offset - L.halfW - pad) + L.visHalf };
    const best = opp.room >= width ? opp : beyond.room >= width ? beyond : opp.room >= beyond.room ? opp : beyond;
    const scale = THREE.MathUtils.clamp(best.room / width, 0.55, 1);
    const sign = best === opp ? -L.side : L.side;
    const anchor = best === opp ? L.charX - L.side * L.gap : L.offset + L.side * (L.halfW + pad);
    const c = anchor + sign * (width * scale) / 2;
    return { c, scale };
  }

  /** The chalkboard covers the question list under what they said; its ✕ brings the questions back. */
  private showMathBoard(v: MathVisual) {
    const L = this.talkLayout;
    if (!L) return;
    const topBottom = L.pos.y + 0.05 - 0.195 * L.S; // bottom edge of the speech box
    const at = L.pos.clone().addScaledVector(L.fwd, 1.23).addScaledVector(L.right, L.offset);
    at.y = topBottom - 0.015 - BOARD_H / 2;
    this.board.show(v, at, L.fwd);
  }

  /** Energy Bars earned: they float in the air until clicked, then go into the backpack. */
  private offerEnergyBars(n: number, kind: 'energy' | 'deben' = 'energy', slotIndex = 0) {
    const { pos, dir } = this.headPose();
    let at: THREE.Vector3;
    const L = this.talkLayout;
    if (L && this.dialogue.isOpen) {
      const slot = this.freeSlot(0.34)!;
      at = L.pos.clone().addScaledVector(L.fwd, 1.2).addScaledVector(L.right, slot.c);
      at.y = L.pos.y - 0.12 - slotIndex * 0.26;
    } else {
      const fwd = dir.clone().setY(0).normalize(), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      at = pos.clone().addScaledVector(fwd, 1.15).addScaledVector(right, 0.68);
      at.y = pos.y - 0.22 - slotIndex * 0.26;
    }
    const p = new EnergyPickup(n, at, pos, kind);
    this.pickups.push(p);
    this.scene.add(p.plane.mesh);
  }

  private collectPickup(p: EnergyPickup) {
    if (p.collected) return;
    p.collect();
    this.sfx.correct();
    if (p.kind === 'deben') this.setVitals({ deben: this.state.deben + p.count });
    else this.setVitals({ energyBars: this.state.energyBars + p.count });
  }

  /** Leaving the scene: anything not clicked yet still goes into the backpack. */
  private claimPickups() {
    for (const p of this.pickups) {
      if (!p.collected) this.setVitals(p.kind === 'deben' ? { deben: this.state.deben + p.count } : { energyBars: this.state.energyBars + p.count });
      this.scene.remove(p.plane.mesh); p.plane.dispose();
    }
    this.pickups = [];
  }

  private updatePickups(dt: number) {
    for (const p of this.pickups) p.update(dt);
    const gone = this.pickups.filter((p) => p.done);
    if (gone.length) {
      for (const p of gone) { this.scene.remove(p.plane.mesh); p.plane.dispose(); }
      this.pickups = this.pickups.filter((p) => !p.done);
    }
  }

  /** Dr. Hassan's field journal, opened in front of you. */
  // ---------- The Mystery of the Missing Expedition Key (Nile Fossil Exhibit) ----------
  private expState() {
    const readable = new Set(SPECIMENS.filter((sp) => (sp.seen.artifact && this.state.discovered.includes(sp.seen.artifact)) || (sp.seen.flag && this.flags.has(sp.seen.flag))).map((sp) => sp.id));
    const solved = new Set((['labels', 'layers', 'note', 'journal', 'open', 'key', 'trunk', 'letter', 'book', 'radio', 'canteen'] as const).filter((p) => this.flags.has(EXP[p])));
    return { readable, solved };
  }

  /** Open one of the mystery's close-ups in front of you. */
  private openExp(mode: ExpMode) {
    const { pos, dir } = this.headPose();
    const fwd = dir.clone().setY(0).normalize();
    const at = pos.clone().addScaledVector(fwd, 1.25);
    at.y = pos.y - 0.08;
    if (this.dialogue.isOpen) this.dialogue.group.visible = false;
    else this.closePanel();
    this.exp.onSound = (snd) => {
      this.panelAnswer(snd, `museum:${this.exp.mode}`, ({ labels: 'Science', layers: 'Science', note: 'Detective', journal: 'Detective', cabinet: 'Math' } as Record<string, GameEvent['subject']>)[this.exp.mode] ?? 'Detective');
      if (snd === 'good') this.sfx.correct(); else if (snd === 'bad') this.sfx.wrong(); else if (snd === 'fanfare') this.sfx.fanfare(); else this.sfx.click(); };
    this.exp.onSolved = (part) => this.expSolved(part);
    this.exp.open(mode, this.expState(), at, fwd);
    this.setState({ inspecting: this.state.inspecting?.startsWith('talk:') ? this.state.inspecting : `exp:${mode}` });
  }

  /** Dr. Selim's field radio, opened from his trunk: tune in and call the whale camp. */
  private openRadio(fromTrunk = true) {
    const { pos, dir } = this.headPose();
    const fwd = dir.clone().setY(0).normalize();
    const at = pos.clone().addScaledVector(fwd, 1.25);
    at.y = pos.y - 0.08;
    this.exp.hide();
    this.sfx.click();
    const nour = CHARACTERS.find((c) => c.id === 'nour')!;
    this.radio.onBack = fromTrunk ? () => { this.radio.hide(); this.openExp('trunk'); } : null;
    this.radio.onCall = () => {
      this.speakAs(nour, 'radio', nour.lines!.radio);
      if (this.learn(WHALE_RADIO)) this.sfx.fanfare();
    };
    const hassan = CHARACTERS.find((x) => x.id === 'hassan')!;
    this.radio.onIntercept = () => {
      this.speakAs(hassan, 'intercept', CASE_LINES.intercept);
      this.speaking = null; // no lips moving: he isn't here
      this.radio.show(`Overheard on 14 MHz: "${CASE_LINES.intercept}"`);
      this.learn(CASE.radio);
    };
    this.radio.open(this.flags.has(WHALE_RADIO), this.flags.has(EXP.letter) || this.flags.has(WHALE_RADIO), nour.lines!.radio, at, fwd, this.flags.has(CASE.start) && !this.flags.has(CASE.closed));
    this.setState({ inspecting: 'radio' });
  }

  /** Dr. Nour's field tasks at the Valley of the Whales. `photo`: a fossil just photographed on the cliff. */
  private openWhale(mode: WhaleMode, photo: string | null = null) {
    const { pos, dir } = this.headPose();
    const fwd = dir.clone().setY(0).normalize();
    const at = pos.clone().addScaledVector(fwd, 1.25);
    at.y = pos.y - 0.08;
    if (this.dialogue.isOpen) this.dialogue.group.visible = false;
    else this.closePanel();
    this.whale.onSound = (snd) => {
      this.panelAnswer(snd, `whales:${this.whale.mode}`, this.whale.mode === 'measure' ? 'Math' : 'Science');
      if (snd === 'good') this.sfx.correct(); else if (snd === 'bad') this.sfx.wrong(); else if (snd === 'fanfare') this.sfx.fanfare();
      else if (snd === 'shutter') this.sfx.shutter(); else this.sfx.click();
    };
    this.whale.onPhoto = (id) => this.learn(photoFlag(id));
    this.whale.onDone = (m) => {
      if (!this.learn(WHALE_FLAGS[m])) return;
      const a = ARTIFACTS.find((x) => x.id === WHALE_RECORDS[m]);
      if (a) this.discover(a);
      this.expRewards.push(WHALE_REWARD[m]);
    };
    this.whale.open(mode, this.flags, photo, at, fwd);
    this.setState({ inspecting: this.state.inspecting?.startsWith('talk:') ? this.state.inspecting : `whale:${mode}` });
  }

  // ---------------- practice missions from the teacher ----------------
  /** The teacher's open missions, fetched after sign-in; the Clubhouse board shows the first. */
  setAssignments(list: Assignment[]) {
    const fresh = list.some((a) => !this.assignments.some((b) => b.id === a.id));
    this.assignments = list.filter((a) => SKILL[a.skill]);
    this.drawHub();
    if (fresh && this.assignments.length && this.state.zone === 'treehouse' && !this.narrator.busy) this.narrator.play('practice-start');
  }

  private openPractice(a: Assignment) {
    const skill = SKILL[a.skill]; if (!skill) return;
    const { pos, dir } = this.headPose();
    const fwd = dir.clone().setY(0).normalize();
    const at = pos.clone().addScaledVector(fwd, 1.25);
    at.y = pos.y - 0.08;
    this.closePanel();
    this.practiceOpen = a;
    this.practice.onSound = (snd) => { if (snd === 'good') this.sfx.correct(); else if (snd === 'bad') this.sfx.wrong(); else if (snd === 'fanfare') this.sfx.fanfare(); else this.sfx.click(); };
    this.practice.onVoice = (key) => { this.stopVoice(); this.narrator.play(key); };
    this.practice.onAnswer = (sk, step, qi, ok, chose) => {
      track({ kind: 'practice', zone: 'treehouse', subject: sk.subject, item: `${sk.id}:${step}:${qi}`, correct: ok, detail: ok ? { step } : { step, chose: chose.slice(0, 80) } });
    };
    this.practice.onProgress = (p: PracticeProgress, done: boolean) => {
      a.progress = p;
      void savePractice(a.id, p, done);
      if (done) {
        this.assignments = this.assignments.filter((x) => x.id !== a.id);
        this.setVitals({ deben: this.state.deben + 5 });
        this.drawHub();
      }
    };
    this.practice.open(skill, a.note, a.progress ?? { step: 0, scores: [] }, at, fwd);
    this.setState({ inspecting: 'practice' });
  }

  private closePractice() {
    this.sfx.click();
    this.practice.hide(); this.practiceOpen = null;
    this.narrator.stop();
    this.setState({ inspecting: null });
  }

  private closeWhale() {
    this.sfx.click();
    this.whale.hide();
    const due = this.expRewards.splice(0);
    if (due.length) setTimeout(() => { for (const r of due) this.offerReward(r); }, 300);
    if (this.dialogue.character && this.state.inspecting?.startsWith('talk:')) { this.backToTalk(); return; }
    this.setState({ inspecting: null });
  }

  /** The Fossil Thief: evidence in the scenes. Before Dr. Nour asks for help, things look ordinary. */
  private caseAction(what: string) {
    const open = this.flags.has(CASE.start);
    if (what === 'note') { this.learn(CASE.note); this.openCase('note'); return; }
    if (what === 'crate') {
      if (!open) { this.say('Supply crates', 'Wooden crates full of supplies: food, tools, and plaster for protecting fossils on the way to the museum.'); return; }
      this.learn(CASE.crate); this.openCase('crate'); return;
    }
    if (what === 'calendar') {
      if (!open) { this.say("Dr. Hassan's calendar", 'March: supply runs and dig days, all written in capital letters.'); return; }
      this.learn(CASE.calendar); this.openCase('calendar'); return;
    }
  }

  private openCase(mode: CaseMode) {
    const { pos, dir } = this.headPose();
    const fwd = dir.clone().setY(0).normalize();
    const at = pos.clone().addScaledVector(fwd, 1.25);
    at.y = pos.y - 0.08;
    if (this.dialogue.isOpen) this.dialogue.group.visible = false; else this.closePanel();
    this.casePanel.onSound = (snd) => {
      this.panelAnswer(snd, `case:${this.casePanel.mode}`, 'Detective');
      if (snd === 'good') this.sfx.correct(); else if (snd === 'bad') this.sfx.wrong(); else if (snd === 'fanfare') this.sfx.fanfare(); else this.sfx.click(); };
    this.casePanel.onSolved = () => this.learn(CASE.solved);
    this.casePanel.onTakeTape = () => this.learn(CASE.tape);
    this.casePanel.onPlayTape = () => {
      this.stopVoice(); this.narrator.stop();
      const v = this.voice;
      v.src = `${BASE}assets/voice/characters/c-tape-recording.mp3`;
      v.onplaying = null;
      v.ontimeupdate = () => { if (v.duration) this.casePanel.setTapeProgress(Math.min(0.999, v.currentTime / v.duration)); };
      v.onended = () => { v.ontimeupdate = null; this.casePanel.setTapeProgress(1); };
      void v.play().catch(() => this.casePanel.setTapeProgress(1));
    };
    const hassan = CHARACTERS.find((x) => x.id === 'hassan')!;
    this.casePanel.onPresent = (ev: EvidenceId) => {
      if (!this.casePanel.allPresented) { this.casePanel.setHassan(this.denial(ev)); this.speakAs(hassan, `deny-${ev}`, this.denial(ev)); return; }
      this.casePanel.setHassan(CASE_LINES.confess, true);
      this.speakAs(hassan, 'confess', CASE_LINES.confess);
      if (this.learn(CASE.closed)) {
        const b = ARTIFACTS.find((x) => x.id === CASE_BADGE); if (b) this.discover(b);
        this.expRewards.push({ deben: 5, energyBars: 1 });
        this.sfx.fanfare();
      }
    };
    // evidence found before it went into the backpack (older saves)
    for (const e of EVIDENCE) if (this.flags.has(e.flag) && !this.state.discovered.includes(EVIDENCE_ITEM[e.id])) { const a = ARTIFACTS.find((x) => x.id === EVIDENCE_ITEM[e.id]); if (a) this.discover(a); }
    this.casePanel.open(mode, this.flags, at, fwd);
    this.sfx.click();
    this.setState({ inspecting: this.state.inspecting?.startsWith('talk:') ? this.state.inspecting : `case:${mode}` });
  }

  private denial(ev: EvidenceId) { return DENIALS_TEXT[ev]; }

  private closeCase() {
    this.sfx.click();
    this.casePanel.hide();
    this.voice.ontimeupdate = null;
    const due = this.expRewards.splice(0);
    if (due.length) setTimeout(() => { for (const r of due) this.offerReward(r); }, 300);
    if (this.dialogue.character && this.state.inspecting?.startsWith('talk:')) { this.backToTalk(); return; }
    this.setState({ inspecting: null });
  }

  private expRewards: { deben?: number; energyBars?: number }[] = [];
  private trunkNews = false;
  private closeExp() {
    const mode = this.exp.openMode;
    this.sfx.click();
    this.exp.hide();
    if (this.trunkNews) {
      this.trunkNews = false;
      this.say('Map to the Valley of the Whales!', 'Inside Dr. Selim\'s trunk: a canteen, a field radio, a book about whales, a letter from Dr. Nour and his expedition map. A red X marks Wadi Al-Hitan, the "Valley of the Whales", where skeletons of early whales with little back legs lie in the desert sand. The team is setting up camp there now. Read Dr. Nour\'s letter, then use the field radio to call the team!');
      this.narrator.play('trunk-open');
    }
    const due = this.expRewards.splice(0);
    if (due.length) setTimeout(() => { for (const r of due) this.offerReward(r); }, 300);
    if (this.dialogue.character && this.state.inspecting?.startsWith('talk:')) { this.backToTalk(); return; }
    this.setState({ inspecting: null });
    if (mode === 'cabinet' && this.flags.has(EXP.key) && !this.flags.has('exp-celebrated')) {
      this.learn('exp-celebrated');
      this.say('Junior Paleontologist!', 'You solved the Mystery of the Missing Expedition Key! The golden key and your three badges are in your backpack. The key opens Dr. Selim\'s locked expedition trunk at the Desert Dig Camp, in the finds tent. Travel there from the mission jar to see what is inside!');
      this.narrator.play('exp-celebrate');
    }
  }

  private expSolved(part: string) {
    const flag = EXP[part as keyof typeof EXP];
    if (!flag || !this.learn(flag)) return;
    const give = (id: string) => { const a = ARTIFACTS.find((x) => x.id === id); if (a) this.discover(a); };
    // coins and Energy Bars float out when the close-up is closed, so they never cover its buttons
    if (part === 'labels') { give(BADGES.detective); this.expRewards.push({ deben: 2 }); }
    if (part === 'layers') { give(BADGES.time); this.expRewards.push({ deben: 2 }); }
    if (part === 'open') {
      give(BADGES.paleo);
      this.expRewards.push({ deben: 5, energyBars: 1 });
    }
    if (part === 'key') { give(BADGES.key); this.sfx.fanfare(); }
    if (part === 'radio' || part === 'canteen') {
      give(part === 'radio' ? 'field-radio' : 'canteen');
      if (this.flags.has(EXP.radio) && this.flags.has(EXP.canteen)) this.learn('trunk-emptied');
    }
    if (part === 'trunk') {
      give('whale-map'); this.sfx.fanfare();
      this.expRewards.push({ deben: 3 });
      this.trunkNews = true;
    }
    this.refreshProps();
  }

  /** Scene clicks for the mystery. */
  private expAction(what: string) {
    const started = this.flags.has(EXP.start);
    if (what === 'fish') {
      this.learn(EXP.fish);
      this.say('Fossil fish', 'This fish lived in a sea that once covered Egypt. You can see its fins and its backbone, the column of small bones down the middle of its body. Fish are vertebrates: animals with a backbone, just like us!');
      this.narrator.play('exp-fish');
      return;
    }
    if (what === 'cabinet') {
      if (!started) { this.say("Curator's cabinet", 'A heavy wooden cabinet with a brass lock of four dials. A plaque reads "Curator · Research". Maybe the tour guide knows something about it.'); this.narrator.play('exp-cabinet'); return; }
      this.levelDesktopView(); this.openExp('cabinet'); return;
    }
    if (what === 'layers') {
      if (!started) { this.say('Rock layers', 'Each band of color is a layer of rock that formed over a very long time. The fossils at the bottom are the oldest. Ask Dr. Hassan at the dig camp to find out more!'); this.narrator.play(sayKey('Rock layers', 'Each band of color is a layer of rock that formed over a very long time. The fossils at the bottom are the oldest. Ask Dr. Hassan at the dig camp to find out more!')); return; }
      this.levelDesktopView(); this.openExp('layers'); return;
    }
    if (what === 'note') {
      if (!started) { this.say('The bench', 'A wooden bench for visitors. Something papery is stuck underneath it.'); this.narrator.play('exp-bench'); return; }
      this.levelDesktopView(); this.openExp('note'); return;
    }
    if (what === 'journal') {
      if (!started) { this.say('Magnifying glass', 'Take out your own magnifying glass from the backpack to look closely at the fossils in the rock.'); return; }
      this.levelDesktopView(); this.openExp('journal'); return;
    }
  }

  /** Amira's hints: three for each part, from a nudge to the answer. */
  private giveHint(c: Character) {
    // Amira's three-step hints for the museum mystery while it is under way; otherwise the hint for this place
    if (c.id !== 'amira' || !this.flags.has(EXP.start) || this.flags.has(EXP.open)) {
      const h = this.zoneHint(c.zone, c.id === 'hassan');
      this.trackHint(`${c.id}:${h?.id ?? 'done'}`);
      this.showTopics(c, h ? h.text : HINT_DONE);
      this.speakAs(c, h ? `hint-${h.id}` : 'hint-done', h ? h.text : HINT_DONE);
      return;
    }
    const order: [keyof typeof HINTS, string][] = [['labels', EXP.labels], ['layers', EXP.layers], ['note', EXP.note], ['journal', EXP.journal], ['cabinet', EXP.open]];
    const next = order.find(([, f]) => !this.flags.has(f));
    if (!next) { this.showTopics(c, 'You have solved everything already!'); return; }
    const part = next[0];
    this.trackHint(`amira:${part}`);
    let used: Record<string, number> = {};
    try { used = JSON.parse(localStorage.getItem('time-explorers-hints') ?? '{}'); } catch { /* storage unavailable */ }
    const n = Math.min(HINTS[part].length - 1, used[part] ?? 0);
    used[part] = n + 1;
    try { localStorage.setItem('time-explorers-hints', JSON.stringify(used)); } catch { /* storage unavailable */ }
    const line = `Hint ${n + 1} of 3: ${HINTS[part][n]}`;
    this.showTopics(c, line);
    this.speakAs(c, `hint-${part}-${n}`, HINTS[part][n]);
  }

  /** The guide's kiosk shows the mystery checklist while it is under way. */
  private refreshKiosks() {
    const on = this.flags.has(EXP.start) && !this.flags.has(EXP.open);
    const list = on ? [
      { text: 'Fossil labels', done: this.flags.has(EXP.labels) },
      { text: 'Rock layers', done: this.flags.has(EXP.layers) },
      { text: "Curator's note", done: this.flags.has(EXP.note) },
      { text: "Curator's journal", done: this.flags.has(EXP.journal) },
      { text: 'Open the cabinet', done: false },
    ] : null;
    for (const k of this.kiosks) k.setMission(list);
  }

  private openJournal() {
    const { pos, dir } = this.headPose();
    const fwd = dir.clone().setY(0).normalize();
    const at = pos.clone().addScaledVector(fwd, 1.2);
    at.y = pos.y - 0.1;
    const hassan = CHARACTERS.find((c) => c.id === 'hassan');
    const found = new Set(this.allFinds().filter((f) => this.flags.has(foundFlag(f.id))).map((f) => f.id));
    this.closePanel();
    this.journal.open({ owner: hassan?.name ?? 'Dr. Hassan', kit: this.flags.has(KIT_FLAG), started: this.flags.has(HUNT_STARTED), found }, at, fwd, 0);
    this.setState({ inspecting: 'journal' });
    this.learn('journal-read');
    this.sfx.click();
  }

  /** Dig out one of the finds around the dig site (needs the tool kit). */
  private allFinds(): HuntFind[] { return [...HUNT_FINDS, ...BURIED]; }
  private digUp(id: string) {
    const f = this.allFinds().find((x) => x.id === id);
    if (!f || this.flags.has(foundFlag(id))) return;
    if (!this.flags.has(KIT_FLAG)) { this.sfx.wrong(); this.say('Something is buried here!', HUNT_LINES['hunt-need-kit']); this.narrator.play('hunt-need-kit'); return; }
    // dig it out carefully: brush, pick and magnifying glass
    const { pos, dir } = this.headPose();
    const fwd = dir.clone().setY(0).normalize();
    const at = pos.clone().addScaledVector(fwd, 1.25); at.y = pos.y - 0.08;
    this.closePanel();
    this.dig.onSound = (snd) => { if (snd === 'scratch') this.sfx.wrong(); else if (snd === 'good') this.sfx.correct(); else if (snd === 'click' || snd === 'chip') this.sfx.click(); };
    this.dig.onCollect = (scratches) => { this.dig.hide(); this.setState({ inspecting: null }); this.collectFind(id, scratches); };
    this.dig.open(f.name, f.id === 'ammonite' ? 'cutouts/ammonite.png' : `props/camp/${f.img}`, this.allFinds().indexOf(f) + 3, this.state.discovered.includes('magnifying-glass'), at, fwd);
    this.setState({ inspecting: 'dig' });
  }

  /** The find is clean: into the finds tray. A careful dig (2 scratches or fewer) earns a deben. */
  private collectFind(id: string, scratches: number) {
    const f = this.allFinds().find((x) => x.id === id);
    if (!f || this.flags.has(foundFlag(id))) return;
    this.learn(foundFlag(id));
    if (scratches <= 2) this.offerReward({ deben: 1 });
    this.sfx.correct();
    const node = this.huntNodes.get(id);
    if (node) { node.visible = false; this.hubTargets = this.hubTargets.filter((m) => m !== node); }
    // finds stay at the dig: they go to the collection table in the tent, not into your backpack
    const table = 'You carefully carry it to the collection table in the finds tent, where it gets a numbered tag for the team to study.';
    const buried = BURIED.some((b) => b.id === id);
    const group = buried ? BURIED : HUNT_FINDS;
    const left = group.filter((x) => !this.flags.has(foundFlag(x.id))).length;
    let end = buried ? (left ? `${left} more buried find${left === 1 ? '' : 's'} to measure for. Check Dr. Hassan's notes.` : HUNT_LINES['buried-all']) : (left ? `${left} more to find. Your list is in Dr. Hassan's field journal.` : HUNT_LINES['hunt-all']);
    if (buried && !left && this.learn(BURIED_DONE)) { this.offerReward({ deben: 4 }); end += ' (+4 deben)'; }
    this.say(`You found: ${f.name}!`, `${f.fact}\n\n${table}\n\n${end}`);
    this.narrator.play(`hunt-${id}`);
  }

  private findsTable() {
    const got = this.allFinds().filter((f) => this.flags.has(foundFlag(f.id)));
    this.say('Collection table', got.length
      ? `Finds from the dig, tagged and laid out for review: ${got.map((f, i) => `#${i + 1} ${f.name}`).join(', ')}. Finds stay with the dig team: archaeologists record and study them here instead of taking them home.`
      : 'Every find you dig up is laid out here with a numbered tag, so the team can clean, record and study it. Finds stay with the dig: we never take them home!');
    this.sfx.click();
  }

  /** The tape measure over the dig grid: where you are pointing, in metres east and north of the corner stake. */
  private measureAt: [number, number] | null = null;
  private measureOverlay: CanvasPlane | null = null;
  private measurePoint(point: THREE.Vector3 | null): [number, number] | null {
    if (!point || !this.view || !this.hubSize) return null;
    const p = this.view.group.worldToLocal(point.clone());
    const x = (p.x / this.hubSize.w + 0.5) * 1920, y = (0.5 - p.y / this.hubSize.h) * 1080;
    return pxToGrid(x, y);
  }
  private drawMeasure(m: [number, number] | null) {
    const ov = this.measureOverlay;
    if (!ov) return;
    const same = (a: [number, number] | null, b: [number, number] | null) => (!a && !b) || (!!a && !!b && Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01);
    const show = this.tools.held === 'tape';
    if (same(m, this.measureAt) && ov.mesh.userData.drawn === show) return;
    this.measureAt = m; ov.mesh.userData.drawn = show;
    ov.draw((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      if (!show) return;
      const k = w / 1920;
      const P2 = (e: number, n: number) => { const [x, y] = gridToPx(e, n); return [x * k, y * k] as [number, number]; };
      // faint metre lines over the grid
      ctx.strokeStyle = 'rgba(255,240,180,0.35)'; ctx.lineWidth = 1.5;
      for (let e = 0; e <= GRID.east; e++) { const a = P2(e, 0), b = P2(e, GRID.north); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
      for (let n = 0; n <= GRID.north; n++) { const a = P2(0, n), b = P2(GRID.east, n); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
      const o = P2(0, 0);
      ctx.fillStyle = '#f2c21a'; ctx.beginPath(); ctx.arc(o[0], o[1], 7, 0, 7); ctx.fill();
      ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = '#fff8e1'; ctx.fillText('0 (corner stake)', o[0] - 40, o[1] + 24);
      if (!m) return;
      const [e, n] = m;
      const a = P2(e, 0), b = P2(e, n);
      // tape pulled east along the front string, then north to the spot
      ctx.strokeStyle = '#f2c21a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(...o); ctx.lineTo(...a); ctx.lineTo(...b); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b[0], b[1], 6, 0, 7); ctx.fill();
      const label = `East ${e.toFixed(1)} m · North ${n.toFixed(1)} m`;
      ctx.font = 'bold 20px system-ui, sans-serif';
      const tw = ctx.measureText(label).width + 20;
      ctx.fillStyle = 'rgba(30,20,8,0.85)'; roundRect(ctx, b[0] - tw / 2, b[1] - 46, tw, 32, 10); ctx.fill();
      ctx.fillStyle = '#ffe58a'; ctx.textAlign = 'center'; ctx.fillText(label, b[0], b[1] - 24); ctx.textAlign = 'left';
    });
  }
  private measureClick() {
    if (this.tools.held !== 'tape') {
      this.say('The dig grid', this.state.discovered.includes('tape-measure')
        ? 'Strings and stakes divide the dig into 1 metre squares. Take out the Tape Measure from your backpack and point into the grid to measure from the corner stake.'
        : 'Strings and stakes divide the dig into squares. Scientists record exactly where each find was. Dr. Hassan measured where more finds are buried: his notes and tape measure are in the finds tent.');
      this.sfx.click();
      return;
    }
    const m = this.measureAt;
    if (!m) return;
    const hit = BURIED.find((b) => !this.flags.has(revealedFlag(b.id)) && Math.abs(b.e - m[0]) <= MEASURE_TOLERANCE && Math.abs(b.n - m[1]) <= MEASURE_TOLERANCE);
    this.trackAnswer('camp:measure', !!hit, 'Math', 'Measure where the buried finds are');
    if (hit) {
      this.learn(revealedFlag(hit.id));
      this.sfx.correct();
      this.addFindNode?.(hit);
      this.say('Something is here!', `East ${m[0].toFixed(1)} m, north ${m[1].toFixed(1)} m: that matches Dr. Hassan's notes! You scrape away the top sand and find the edge of something. Click it to dig it out.`);
      return;
    }
    this.sfx.wrong();
    this.say('Nothing here', `East ${m[0].toFixed(1)} m, north ${m[1].toFixed(1)} m. Nothing is buried here. Check the measurements in Dr. Hassan's notes (in his field journal) and try again.`);
  }
  private addFindNode: ((f: HuntFind) => void) | null = null;

  private huntNodes = new Map<string, THREE.Object3D>();
  private huntRedraws: (() => void)[] = [];
  /** Lit kiosk tablets in the current view, one per guide. */
  private kiosks: KioskScreen[] = [];
  /** Props with a second picture (an opened cabinet) shown once their flag is known. */
  private openables: { mesh: THREE.Mesh; prop: ViewProp; shown: string }[] = [];
  private propImage(pr: ViewProp) {
    let img = pr.image;
    for (const st of pr.stages ?? []) if (this.flags.has(st.flag)) img = st.image;
    return img;
  }
  /** Swap a prop's picture when its flag changes (the cabinet opens, the key is taken). */
  private propGone(pr: ViewProp) { return (!!pr.showWhen && !this.flags.has(pr.showWhen)) || (!!pr.hideWhen && this.flags.has(pr.hideWhen)) || (!!pr.hideFound && this.state.discovered.includes(pr.hideFound)); }
  private refreshProps() {
    for (const o of this.openables) {
      if (this.propGone(o.prop)) { if (o.mesh.visible) { o.mesh.visible = false; this.hubTargets = this.hubTargets.filter((m) => m !== o.mesh); } continue; }
      if (!o.mesh.visible) { o.mesh.visible = true; if (!this.hubTargets.includes(o.mesh)) this.hubTargets.push(o.mesh); }
      const img = this.propImage(o.prop);
      if (img === o.shown) continue;
      o.shown = img;
      const tex = this.textureLoader.load(`${BASE}assets/${img}`); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const m = o.mesh.material as THREE.MeshBasicMaterial; m.map?.dispose(); m.map = tex; m.needsUpdate = true;
    }
  }
  private kioskFor(id: string) { return this.kiosks.find((k) => k.owner === id); }
  private sandPx = new Map<string, Uint8ClampedArray>();
  /** The colour of the ground in a scene picture around a point (so buried finds sit in matching sand). */
  private sandColor(image: string, x: number, y: number): [number, number, number] {
    const im = this.viewImages.get(image);
    if (!im) return [206, 140, 80];
    let px = this.sandPx.get(image);
    if (!px) {
      const c = document.createElement('canvas'); c.width = 192; c.height = 108;
      const cx = c.getContext('2d', { willReadFrequently: true })!; cx.drawImage(im, 0, 0, 192, 108);
      px = cx.getImageData(0, 0, 192, 108).data; this.sandPx.set(image, px);
    }
    let r = 0, g = 0, b = 0, n = 0;
    for (let dx = -3; dx <= 3; dx++) for (const dy of [0, 1, 2]) {
      const qx = Math.min(191, Math.max(0, Math.round(x / 10) + dx)), qy = Math.min(107, Math.max(0, Math.round(y / 10) + dy));
      const i = (qy * 192 + qx) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; n++;
    }
    return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
  }

  /** Energy Bars and deben float next to each other until clicked. */
  private offerReward(r: { energyBars?: number; deben?: number }) {
    if (r.energyBars) this.offerEnergyBars(r.energyBars);
    if (r.deben) this.offerEnergyBars(r.deben, 'deben', r.energyBars ? 1 : 0);
  }

  /** The shop window opens where the conversation is (the conversation comes back when you close it). */
  private openShop(c: Character, id: string) {
    const L = this.talkLayout, shop = SHOPS[id];
    if (!L || !shop) return;
    this.dialogue.group.visible = false;
    const at = L.pos.clone().addScaledVector(L.fwd, 1.25).addScaledVector(L.right, L.offset);
    at.y = L.pos.y - 0.12;
    this.shop.open(shop.title, shop.items, this.state.deben, this.state.pouch, at, L.fwd);
  }

  private shopAction(obj: THREE.Object3D) {
    const a = this.shop.action(obj);
    if (!a) return;
    if (a === 'close') { this.sfx.click(); this.shop.hide(); this.backToTalk(); return; }
    this.buy(a);
  }

  private buy(item: ShopItem) {
    const st = this.state;
    if (st.deben < item.price) {
      this.sfx.wrong();
      this.shop.update(st.deben, st.pouch, `You need ${item.price - st.deben} more deben. Help people to earn some!`, false);
      return;
    }
    if (item.kind === 'food' && st.energy >= 5) {
      this.sfx.click();
      this.shop.update(st.deben, st.pouch, "You're full of energy! Save your deben until you're hungry.", false);
      return;
    }
    this.sfx.correct();
    if (item.kind === 'food') {
      const energy = Math.min(5, st.energy + (item.energy ?? 1));
      this.setVitals({ deben: st.deben - item.price, energy });
      this.shop.update(this.state.deben, this.state.pouch, `Yum! ${item.name} eaten. Energy ${energy} of 5.`, true);
    } else {
      const pouch = { ...st.pouch, [item.id]: (st.pouch[item.id] ?? 0) + 1 };
      this.setVitals({ deben: st.deben - item.price, pouch });
      this.shop.update(this.state.deben, pouch, `You bought the ${item.name}! Give it to a friend: talk to them and choose the gift.`, true);
    }
  }

  private giveGift(c: Character) {
    const n = this.state.pouch.necklace ?? 0;
    if (n <= 0 || !c.giftThanks) return;
    this.setVitals({ pouch: { ...this.state.pouch, necklace: n - 1 } });
    this.learn(`gift-${c.id}`);
    this.sfx.correct();
    this.showTopics(c, c.giftThanks);
    this.speakAs(c, 'gift', c.giftThanks);
  }

  private scaleTopic: { c: Character; t: Topic; i: number } | null = null;

  private openScale(c: Character, t: Topic, i: number) {
    const L = this.talkLayout;
    if (!L) return;
    this.scaleTopic = { c, t, i };
    this.dialogue.group.visible = false;
    const at = L.pos.clone().addScaledVector(L.fwd, 1.25).addScaledVector(L.right, L.offset);
    at.y = L.pos.y - 0.08;
    this.scale.onSound = (snd) => {
      this.panelAnswer(snd, 'market:scale', 'Math');
      if (snd === 'good') this.sfx.correct(); else if (snd === 'bad') this.sfx.wrong(); else this.sfx.click(); };
    this.scale.onDone = () => {
      const st = this.scaleTopic;
      this.scaleTopic = null;
      if (!st) return;
      const fresh = this.learn(st.t.sets);
      this.dialogue.group.visible = true;
      if (fresh && st.t.reward) this.offerReward(st.t.reward);
      const line = st.t.done ?? 'Thank you!';
      this.showTopics(st.c, line + (fresh && st.t.sets && CLUES[st.t.sets] ? ' (Clue saved in your tablet.)' : ''));
      this.speakAs(st.c, `t${st.i}-done`, line);
    };
    this.scale.open(at, L.fwd);
  }

  private fishTopic: { c: Character; t: Topic; i: number } | null = null;

  /** Fishing from Ramses' boat (can be played again: the basket is paid every time). */
  private openFishing(c: Character, t: Topic, i: number) {
    const L = this.talkLayout;
    if (!L) return;
    this.fishTopic = { c, t, i };
    this.dialogue.group.visible = false;
    const at = L.pos.clone().addScaledVector(L.fwd, 1.25).addScaledVector(L.right, L.offset);
    at.y = L.pos.y - 0.08;
    this.fishing.onSound = (snd) => {
      if (snd === 'good' || snd === 'bad') this.panelAnswer(snd, 'river:fishing', 'Math');
      if (snd === 'good') this.sfx.correct(); else if (snd === 'bad') this.sfx.wrong(); else if (snd === 'splash') this.sfx.splash(); else if (snd === 'bite') this.sfx.bite(); else this.sfx.click();
    };
    this.fishing.onVoice = (key) => { if (FISH_LINES[key] || key.startsWith('fish-')) this.narrator.play(key); };
    this.fishing.onDone = (deben, clue) => {
      const ft = this.fishTopic;
      this.fishTopic = null;
      this.setVitals({ deben: this.state.deben + deben });
      this.learn(ft?.t.sets);
      if (clue) this.learn('fish-fossil-tooth');
      if (!ft) return;
      this.dialogue.group.visible = true;
      const line = ft.t.done ?? 'Thank you!';
      this.showTopics(ft.c, line);
      this.speakAs(ft.c, `t${ft.i}-done`, line);
    };
    this.fishing.open(at, L.fwd);
  }

  private fishAction(obj: THREE.Object3D) {
    if (this.fishing.action(obj) === 'close') { this.sfx.click(); this.fishing.hide(); this.fishTopic = null; this.backToTalk(); }
  }

  private scaleAction(obj: THREE.Object3D) {
    if (this.scale.action(obj) === 'close') { this.sfx.click(); this.scale.hide(); this.scaleTopic = null; this.backToTalk(); }
  }

  /** Close a shop or activity and return to the conversation. */
  private backToTalk() {
    const c = this.dialogue.character;
    if (!c || !this.state.inspecting?.startsWith('talk:')) return;
    this.dialogue.group.visible = true;
    this.showTopics(c, 'Anything else I can help you with?');
  }

  talkTo(c: Character) {
    const e3 = this.char3d.get(c.id);
    if (e3?.greetLen) e3.greetUntil = performance.now() / 1000 + e3.greetLen;
    const { pos, dir } = this.headPose();
    this.panel.hide(); this.backpack.hide(); this.missions.hide(); this.phone.hide(); this.sfx.stopRing(); this.tablet.hide();
    // Put the conversation next to the person, flat to your view, never covering them
    const node = this.characterNodes.find((n) => n.userData.character === c);
    const S = 0.92;
    this.dialogue.group.scale.setScalar(S);
    const fwd = dir.clone().setY(0).normalize();
    let offset = 0;
    if (node) {
      const p = node.getWorldPosition(new THREE.Vector3()).sub(pos).setY(0);
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      const depth = Math.max(0.4, p.dot(fwd));
      const charX = (p.dot(right) * 1.25) / depth; // where the person appears at the panel's distance
      const halfW = (1.25 * S) / 2, gap = (0.32 * 1.25) / depth + 0.05;
      const visHalf = this.renderer.xr.isPresenting ? 1.3 : Math.tan(Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect)) * 1.25;
      const roomRight = visHalf - (charX + gap), roomLeft = (charX - gap) + visHalf;
      const side = roomRight >= roomLeft ? 1 : -1;
      offset = charX + side * (gap + halfW);
      // a guide's tablet beside them stays visible: start the conversation past its far edge
      const k = this.kioskFor(c.id);
      if (k) {
        const bb = new THREE.Box3().setFromObject(k.mesh);
        for (const x of [bb.min.x, bb.max.x]) {
          const q = new THREE.Vector3(x, bb.min.y, (bb.min.z + bb.max.z) / 2).sub(pos).setY(0);
          const edge = (q.dot(right) * 1.25) / Math.max(0.4, q.dot(fwd));
          if (side > 0 && edge + 0.03 + halfW > offset) offset = edge + 0.03 + halfW;
          if (side < 0 && edge - 0.03 - halfW < offset) offset = edge - 0.03 - halfW;
        }
      }
      offset = THREE.MathUtils.clamp(offset, -visHalf + halfW, visHalf - halfW);
      this.talkLayout = { pos: pos.clone(), fwd, right, charX, offset, halfW, gap, visHalf, side, S };
    } else this.talkLayout = null;
    this.board.hide();
    this.topicPage = 0;
    this.dialogue.open(c, pos, fwd, offset);
    if (this.talkSpot && this.renderer.xr.isPresenting) {
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x), sp = this.talkSpot;
      const at = pos.clone().addScaledVector(fwd, sp.f).addScaledVector(right, sp.r); at.y += sp.y;
      this.dialogue.group.position.copy(at);
      this.dialogue.group.lookAt(pos.x, at.y, pos.z);
    }
    const firstVisit = c.id === 'amira' && !this.flags.has(EXP.start);
    const finished = c.id === 'amira' && this.flags.has(EXP.open) && !this.flags.has('exp-thanked');
    const hello = firstVisit ? c.lines!.mission : finished ? c.lines!['mission-done'] : c.greeting;
    if (firstVisit) this.learn(EXP.start);
    if (finished) this.learn('exp-thanked');
    this.showTopics(c, hello);
    this.speakAs(c, firstVisit ? 'mission' : finished ? 'mission-done' : 'greet', hello);
    this.kioskFor(c.id)?.welcome();
    this.sfx.click();
    this.setState({ inspecting: `talk:${c.id}`, backpackOpen: false });
  }

  // ---------------- progress tracking (for the teacher's dashboard) ----------------
  private attempts = new Map<string, number>();
  /** One answer: right or wrong, which try it was, and the subject (guessed from the words if not tagged). */
  private trackAnswer(item: string, correct: boolean, subject?: GameEvent['subject'], text?: string, ans?: { chose?: string; right?: string }) {
    const attempt = (this.attempts.get(item) ?? 0) + 1;
    this.attempts.set(item, correct ? 0 : attempt);
    const detail: Record<string, unknown> = { attempt };
    if (text) detail.text = text.slice(0, 160);
    if (ans?.right) detail.right = ans.right.slice(0, 80);
    if (ans?.chose && !correct) detail.chose = ans.chose.slice(0, 80);
    track({ kind: 'answer', zone: this.state.zone, subject: subject ?? guessSubject(`${text ?? ''} ${item}`), item, correct, detail });
  }
  private trackHint(item: string) { track({ kind: 'hint', zone: this.state.zone, item }); }
  /** Panels that play a good or bad sound for each answer. */
  private panelAnswer(snd: string, item: string, subject: GameEvent['subject']) {
    if (snd === 'good') this.trackAnswer(item, true, subject);
    else if (snd === 'bad') this.trackAnswer(item, false, subject);
  }

  private learn(flag: string | undefined) {
    if (!flag || this.flags.has(flag)) return false;
    this.flags.add(flag);
    track({ kind: 'flag', zone: this.state.zone, item: flag });
    try { localStorage.setItem('time-explorers-flags', JSON.stringify([...this.flags])); } catch { /* storage unavailable */ }
    this.refreshRings();
    this.refreshKiosks();
    this.refreshProps();
    // evidence goes into the backpack, to present at the end
    const ev = EVIDENCE.find((e) => e.flag === flag);
    if (ev) { const a = ARTIFACTS.find((x) => x.id === EVIDENCE_ITEM[ev.id]); if (a) this.discover(a); }
    for (const t of THOUGHTS) if (t.on.flag === flag) this.think(t.id);
    return true;
  }

  private dialogueAction(obj: THREE.Object3D) {
    const act = this.dialogue.action(obj);
    const c = this.dialogue.character;
    if (!act || act.type === 'none' || !c) return;
    this.sfx.click();
    if (act.type === 'bye') { this.stopVoice(); this.dialogue.hide(); this.board.hide(); this.setState({ inspecting: null }); return; }
    if (this.pendingTask !== null) {
      // answering a task
      const ti = this.pendingTask;
      const t = c.topics[ti];
      const opt = t.options?.[act.index];
      if (!opt) return;
      this.trackAnswer(`${c.id}:${ti}`, !!opt.correct, t.subject ?? (t.sets ? CLUES[t.sets]?.subject : undefined), t.ask, { chose: opt.text, right: t.options?.find((o) => o.correct)?.text });
      if (opt.correct) {
        const fresh = this.learn(t.sets);
        this.sfx.correct();
        if (t.visual) this.showMathBoard(t.visual);
        this.kioskFor(c.id)?.topic(t, true);
        if (fresh && t.reward) this.offerReward(t.reward);
        const note = fresh && t.sets && CLUES[t.sets] ? ' (Clue saved in your tablet.)' : '';
        this.showTopics(c, opt.say + note);
        this.speakAs(c, `t${ti}-o${act.index}`, opt.say);
      } else {
        this.sfx.wrong();
        this.dialogue.show(opt.say, t.options!.map((o) => ({ text: o.text })));
        this.speakAs(c, `t${this.pendingTask}-o${act.index}`, opt.say);
      }
      return;
    }
    const entry = this.shownTopics[act.index];
    if (!entry) return;
    this.board.hide();
    if (entry === 'more') { this.topicPage++; this.showTopics(c, this.dialogue.line); return; }
    if (entry === 'gift') { this.giveGift(c); return; }
    const { t, i } = entry;
    this.kioskFor(c.id)?.topic(t, !!t.sets && this.flags.has(t.sets));
    this.asked.add(`${c.id}:${i}`);
    try { localStorage.setItem('time-explorers-asked', JSON.stringify([...this.asked])); } catch { /* storage unavailable */ }
    if (t.shop && SHOPS[t.shop]) { this.showTopics(c, t.say); this.speakAs(c, `t${i}`, t.say); this.openShop(c, t.shop); return; }
    if (t.game === 'hunt' && !(t.sets && this.flags.has(t.sets))) {
      const all = HUNT_FINDS.every((f) => this.flags.has(foundFlag(f.id)));
      if (all) {
        this.learn(t.sets);
        if (t.reward) this.offerReward(t.reward);
        this.sfx.fanfare();
        this.showTopics(c, t.done ?? 'Thank you!');
        this.speakAs(c, `t${i}-done`, t.done ?? '');
      } else if (this.flags.has(HUNT_STARTED)) {
        const n = HUNT_FINDS.filter((f) => this.flags.has(foundFlag(f.id))).length;
        this.showTopics(c, `${t.progress} (Found ${n} of ${HUNT_FINDS.length}.)`);
        this.speakAs(c, `t${i}-progress`, t.progress ?? '');
      } else {
        this.learn(HUNT_STARTED);
        this.showTopics(c, t.say);
        this.speakAs(c, `t${i}`, t.say);
      }
      return;
    }
    if (t.game === 'hint') { this.giveHint(c); return; }
    if (t.game === 'caseboard') { this.showTopics(c, t.say); this.speakAs(c, `t${i}`, t.say); this.openCase('board'); return; }
    if (t.game === 'confess') { this.showTopics(c, t.say); this.speakAs(c, `t${i}`, t.say); this.openCase('present'); return; }
    if (t.game === 'tape') { this.showTopics(c, t.say); this.speakAs(c, `t${i}`, t.say); this.openCase('tape'); return; }
    if (t.game === 'measure' || t.game === 'photos' || t.game === 'cliff' || t.game === 'timeline') {
      const finished = this.flags.has(WHALE_FLAGS[t.game]);
      const line = finished ? t.done ?? t.say : t.say;
      this.showTopics(c, line); this.speakAs(c, finished ? `t${i}-done` : `t${i}`, line);
      this.openWhale(t.game);
      return;
    }
    if (t.game === 'labels') {
      const line = t.sets && this.flags.has(t.sets) ? t.done ?? t.say : t.say;
      this.showTopics(c, line); this.speakAs(c, t.sets && this.flags.has(t.sets) ? `t${i}-done` : `t${i}`, line);
      this.openExp('labels');
      return;
    }
    if (t.game === 'fish') { this.showTopics(c, t.say); this.speakAs(c, `t${i}`, t.say); this.openFishing(c, t, i); return; }
    if (t.game === 'scale' && !(t.sets && this.flags.has(t.sets))) { this.showTopics(c, t.say); this.speakAs(c, `t${i}`, t.say); this.openScale(c, t, i); return; }
    if (t.options && !(t.sets && this.flags.has(t.sets))) {
      this.pendingTask = i;
      this.dialogue.show(t.say, t.options.map((o) => ({ text: o.text })));
      this.speakAs(c, `t${i}`, t.say);
      return;
    }
    const fresh = !t.options && !t.game && this.learn(t.sets);
    if (fresh && t.reward) this.offerReward(t.reward);
    if (fresh) this.sfx.correct();
    const unlocked = fresh ? Object.entries(LOCKS).filter(([, l]) => l.flag === t.sets).map(([id]) => ARTIFACTS.find((a) => a.id === id)?.name).filter(Boolean) : [];
    const note = fresh ? ` (Clue saved in your tablet.${unlocked.length ? ` The ${unlocked.join(', ')} is no longer sealed!` : ''})` : '';
    this.showTopics(c, t.say + note);
    this.speakAs(c, `t${i}`, t.say);
  }

  private voice = new Audio();
  private voiceCtx: AudioContext | null = null;
  private voiceLevel: AnalyserNode | null = null;
  private levelBuf = new Uint8Array(512);

  private stopVoice() {
    this.voice.pause();
    window.speechSynthesis?.cancel();
    this.speaking = null;
  }

  /** Plays the character's recorded line; the mouth follows the loudness of the voice. */
  private speakAs(c: Character, key: string, text: string) {
    const clean = text.replace(/\(.*?\)/g, '');
    this.stopVoice();
    const now = this.clock.elapsedTime;
    const sp = { id: c.id, until: now + Math.max(1.2, clean.length * 0.065), mouthUntil: 0, boundaries: false, audio: false };
    this.speaking = sp;
    if (!this.narrator.enabled) return; // voice off: mouth moves for the time the line takes to read
    this.narrator.stop();
    try {
      if (!this.voiceCtx) {
        this.voiceCtx = new AudioContext();
        const src = this.voiceCtx.createMediaElementSource(this.voice);
        this.voiceLevel = this.voiceCtx.createAnalyser();
        this.voiceLevel.fftSize = 512;
        src.connect(this.voiceLevel);
        this.voiceLevel.connect(this.voiceCtx.destination);
      }
      void this.voiceCtx.resume();
    } catch { /* no Web Audio: the mouth uses the timed fallback */ }
    this.voice.src = `${BASE}assets/voice/characters/c-${c.id}-${key}.mp3`;
    this.voice.onplaying = () => { if (this.speaking === sp) { sp.audio = !!this.voiceLevel; sp.until = this.clock.elapsedTime + (this.voice.duration || 5) + 0.2; } };
    this.voice.onended = () => { if (this.speaking === sp) this.speaking = null; };
    void this.voice.play().catch(() => { /* missing clip: mouth still moves */ });
  }

  private voiceLoudness(): number {
    if (!this.voiceLevel) return 0;
    this.voiceLevel.getByteTimeDomainData(this.levelBuf);
    let sum = 0;
    for (const v of this.levelBuf) { const d = (v - 128) / 128; sum += d * d; }
    return Math.sqrt(sum / this.levelBuf.length);
  }

  /** Lip-sync and idle motion for the people in this place. */
  private animateCharacters(t: number) {
    const sp = this.speaking;
    for (const id of this.char3d.keys()) {
      const talking = !!this.speaking && this.speaking.id === id;
      const loud = talking ? ((this.speaking as { audio?: boolean }).audio ? this.voiceLoudness() : 0.06 * (Math.sin(t * 15) > 0 ? 1 : 0.2)) : 0;
      this.animate3dCharacter(id, t, 1 / 60, talking, loud);
    }
    if (sp && t > sp.until + (sp.boundaries ? 4 : 0)) this.speaking = null;
    for (const [id, v] of this.charViews) {
      // breathing: tiny stretch and sway
      v.card.mesh.scale.set(1 + Math.sin(t * 1.3 + v.phase) * 0.004, 1 + Math.sin(t * 2.1 + v.phase) * 0.008, 1);
      let open = false;
      if (this.speaking && this.speaking.id === id) {
        open = (this.speaking as { audio?: boolean }).audio
          ? this.voiceLoudness() > 0.05 && Math.sin(t * 26) + Math.sin(t * 41) * 0.5 > -0.4 // syllable-like opening and closing while the voice is loud
          : this.speaking.boundaries
          ? t < this.speaking.mouthUntil && Math.sin(t * 38) > -0.3
          : Math.sin(t * 15) + Math.sin(t * 23) * 0.6 > 0.2; // no word timing: natural-looking flapping
      }
      if (open !== v.open) { v.open = open; v.draw(open); }
      if (this.dialogue.character?.id === id) this.dialogue.setMouth(open);
    }
  }

  // ---------------- things in your hands ----------------
  /** The live controllers: [left (or the only one), right]. */
  private hands() {
    const live = this.controllers.filter((c) => c.source && c.source.targetRayMode === 'tracked-pointer');
    const left = live.find((c) => c.source!.handedness === 'left') ?? live[0];
    const right = live.find((c) => c.source!.handedness === 'right' && c !== left) ?? live.find((c) => c !== left) ?? left;
    return { left, right };
  }

  /** In the headset the phone and tablet open in your left hand, like the real thing; tap them with the right pointer. */
  private holdDevice(dev: DevicePanel) {
    if (!this.renderer.xr.isPresenting) return;
    const hand = this.hands().left;
    if (!hand) return;
    hand.grip.add(dev.group);
    const size = dev.kind === 'phone' ? 0.19 : 0.36; // metres across
    dev.group.scale.setScalar(size / (dev.kind === 'phone' ? 0.56 : 1.06));
    dev.group.position.set(0, 0.06, -0.06);
    dev.group.rotation.set(-0.9, 0, 0); // screen tilted up toward your face
  }
  private releaseDevice(dev: DevicePanel) {
    if (dev.group.parent === this.scene) return;
    this.scene.add(dev.group);
    dev.group.scale.setScalar(1);
  }

  /** For the backpack drawer on screen. */
  holdItemById(id: string) { const a = ARTIFACTS.find((x) => x.id === id); if (a && this.state.discovered.includes(a.id)) this.holdItem(a); }

  /** Take a treasure out of the backpack to hold (again to put it back). Hold the magnifier in the other hand to study it. */
  private holdItem(a: Artifact) {
    // the field radio isn't held: it opens, ready to tune
    if (a.id === 'field-radio') { this.backpack.hide(); this.openRadio(false); return; }
    if (this.tools.item === a.id) { this.tools.setItem(null, null); this.backpack.setHeldItem(null); this.setState({ item: null }); this.sfx.click(); return; }
    // a real 3D object in your hand: a model, one built in code, or the picture as a thick shaped piece
    const g = new THREE.Group();
    const body = new THREE.Group(); // turns; the label beside it doesn't
    g.add(body);
    const size = 0.14;
    const slug = a.handModel ?? a.model;
    if (slug) {
      void this.gltf.loadAsync(`${BASE}assets/models/${slug}.glb`).then((res) => {
        const m = res.scene.clone(true);
        const box = new THREE.Box3().setFromObject(m), sz = box.getSize(new THREE.Vector3());
        m.scale.setScalar(size / Math.max(sz.x, sz.y, sz.z, 1e-3));
        const c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
        m.position.sub(c);
        m.traverse((o) => { o.renderOrder = 29; });
        body.add(m);
      }).catch(() => { /* missing model: the label still shows */ });
    } else if (a.handProc) {
      body.add(buildHandProc(a.handProc, size));
    } else {
      this.textureLoader.load(`${BASE}assets/${a.inspectImage ?? `cutouts/${a.cutout}`}`, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        const piece = thickCutout(t, size);
        piece.traverse((o) => { o.renderOrder = 29; });
        body.add(piece);
      });
    }
    const label = makeLabel(a.name, 0.16);
    label.mesh.position.set(0, -0.11, 0);
    g.add(label.mesh);
    g.traverse((o) => { o.renderOrder = 29; });
    this.tools.setItem(a.id, g);
    this.backpack.setHeldItem(a.id);
    this.backpack.hide();
    this.setState({ backpackOpen: false, item: a.id });
    this.sfx.correct();
    if (!this.tools.held && this.state.discovered.includes('magnifying-glass')) {
      this.say(`Holding: ${a.name}`, this.renderer.xr.isPresenting
        ? 'It is in your right hand. Turn your hand to see all sides. Take out the Magnifying Glass from the backpack: it goes in your left hand, so you can look at the treasure through it. Tap the treasure in the backpack again to put it away.'
        : 'It is at the bottom right of your view, turning slowly. Take out the Magnifying Glass from the backpack and move the mouse over the treasure to see it up close. Tap the treasure in the backpack again to put it away.');
    }
  }

  // ---------------- explorer tools ----------------
  /** Take a tool out of the backpack (or put it away). Map and journal open right away. */
  useTool(kind: ToolKind) {
    const a = ARTIFACTS.find((x) => x.tool === kind);
    if (!a || !this.state.discovered.includes(a.id)) return;
    this.backpack.hide();
    this.panel.hide();
    this.sfx.click();
    const { pos, dir } = this.headPose();
    this.levelDesktopView();
    if (kind === 'map') {
      this.mapMode = true;
      this.missions.open(this.missionChoices(), this.state.zone === 'treehouse' ? this.currentMission() : this.state.zone, pos, dir);
      this.setState({ backpackOpen: false, inspecting: 'time-map' });
      return;
    }
    if (kind === 'tablet') { this.openTablet(); return; }
    const held = this.tools.toggle(kind);
    this.backpack.setHeld(held);
    this.setState({ backpackOpen: false, inspecting: null, tool: held });
    this.applyDarkness();
  }

  /** The Pharaoh's Tomb corridors are dark until you take out the lantern. */
  private applyDarkness() {
    const dark = this.state.zone === 'tomb' && this.tools.held !== 'lantern';
    this.backdrop.setBrightness(dark ? 0.16 : this.state.zone === 'tomb' ? 0.8 : 1);
    this.view?.mat.color.setScalar(dark ? 0.12 : 1);
    for (const n of this.characterNodes) n.visible = !dark;
    this.hemi.intensity = this.baseLight.hemi * (dark ? 0.12 : this.state.zone === 'tomb' ? 0.6 : 1);
    this.sun.intensity = this.baseLight.sun * (dark ? 0.1 : this.state.zone === 'tomb' ? 0.5 : 1);
    const hasLantern = this.state.discovered.includes('oil-lantern');
    const hint = dark ? (hasLantern ? "It's too dark in here! Open your backpack and take out the Oil Lantern." : "It's too dark in here! Find the Oil Lantern in the Clubhouse.") : null;
    if (hint !== this.state.hint) {
      this.setState({ hint });
      if (dark) this.think('dark');
      // In the headset the HUD is hidden, so show the tip floating ahead of you
      if (hint) this.hintPlane.draw((ctx, w, h) => {
        ctx.fillStyle = 'rgba(25,16,8,0.92)'; roundRect(ctx, 0, 0, w, h, 50); ctx.fill();
        ctx.strokeStyle = '#f5b942'; ctx.lineWidth = 10; roundRect(ctx, 5, 5, w - 10, h - 10, 46); ctx.stroke();
        ctx.fillStyle = '#ffe2a0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = 'bold 54px system-ui, sans-serif';
        const lines = wrapText(ctx, '🏮 ' + hint, w - 80);
        lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, w / 2, h / 2 + (i - (Math.min(3, lines.length) - 1) / 2) * 66));
      });
      if (hint) this.narrator.play(hasLantern ? 'hint-lantern-use' : 'hint-lantern-find');
    }
    if (!this.hintPlane.mesh.parent) {
      this.camera.add(this.hintPlane.mesh);
      this.hintPlane.mesh.position.set(0, 0.05, -1.3);
      this.hintPlane.mesh.renderOrder = 25;
    }
    this.hintPlane.mesh.visible = !!hint && this.renderer.xr.isPresenting;
  }

  private removeArtifactNode(id: string) {
    const i = this.artifactNodes.findIndex((n) => n.artifact.id === id);
    if (i < 0) return;
    const n = this.artifactNodes[i];
    this.dynamicGroup.remove(n.node, n.ring);
    this.artifactNodes.splice(i, 1);
  }

  /** Nearest treasure not found yet in this place (or the way home when all are found). */
  private compassGoal(): { target: THREE.Vector3 | null; msg: string } {
    const left = this.artifactNodes.filter((n) => !this.state.discovered.includes(n.artifact.id));
    const head = new THREE.Vector3();
    this.camera.getWorldPosition(head);
    if (left.length) {
      let best = left[0], d = Infinity;
      for (const n of left) { const dd = n.node.position.distanceTo(head); if (dd < d) { d = dd; best = n; } }
      return { target: best.node.position.clone(), msg: `${left.length} treasure${left.length === 1 ? '' : 's'} left here` };
    }
    const portal = this.portalNodes[0]?.node.position.clone() ?? null;
    return { target: portal, msg: 'All found! Follow me to the portal' };
  }

  closePanel() {
    this.mapMode = false;
    this.puzzle.hide();
    this.puzzleState = null;
    this.dialogue.hide();
    this.board.hide();
    this.scale.hide();
    this.fishing.hide(); this.fishTopic = null;
    this.shop.hide();
    this.journal.hide();
    this.exp.hide();
    this.dig.hide();
    this.radio.hide();
    this.whale.hide();
    this.casePanel.hide();
    this.practice.hide(); this.practiceOpen = null;
    this.stopVoice();
    this.phone.hide(); this.sfx.stopRing();
    this.tablet.hide();
    window.speechSynthesis?.cancel();
    this.narrator.stop();
    this.panel.hide();
    this.missions.hide();
    this.backpack.hide();
    this.setState({ inspecting: null, backpackOpen: false });
  }

  private discover(a: Artifact) {
    if (!this.state.discovered.includes(a.id)) {
      const discovered = [...this.state.discovered, a.id];
      this.setState({ discovered });
      track({ kind: 'find', zone: a.zone, item: a.id });
      if (artifactsInZone(a.zone).every((x) => discovered.includes(x.id))) track({ kind: 'mission', zone: a.zone, item: a.zone });
      this.saveProgress();
      this.refreshRings();
      this.drawMissionBoard();
      const hubItem = this.hubItems.get(a.id);
      if (hubItem) { hubItem.parent?.remove(hubItem); this.hubItems.delete(a.id); }
      this.refreshProps();
      const glow = this.hubGlows.get(a.id);
      if (glow) { glow.parent?.remove(glow); this.hubGlows.delete(a.id); }
      if (discovered.length === ARTIFACTS.length) this.sfx.fanfare();
      else this.sfx.correct();
      // the explorer's own thoughts
      if (discovered.length === 1) this.think('first');
      for (const t of THOUGHTS) if (t.on.artifact === a.id) this.think(t.id);
      if (a.zone !== 'treehouse' && artifactsInZone(a.zone).every((x) => discovered.includes(x.id))) this.think('zone-done', a.zone);
    } else {
      this.sfx.correct();
    }
    for (const c of this.controllers) this.pulse(c.source, 0.8, 200);
  }

  private teleportTo(p: THREE.Vector3) {
    return; // point-and-click: you move by clicking the glowing spots
    // eslint-disable-next-line no-unreachable
    const { pos } = this.headPose();
    const target = this.clampToBounds(new THREE.Vector3(p.x, 0, p.z));
    this.rig.position.x += target.x - pos.x;
    this.rig.position.z += target.z - pos.z;
    this.sfx.click();
  }

  private clampToBounds(v: THREE.Vector3) {
    const { rx, rz } = WALK_AREA[this.state.zone];
    // Painted zones are centred on the arrival point; the boat deck is centred on the boat
    const cx = this.state.zone === 'river' ? 0 : SPAWN.x, cz = this.state.zone === 'river' ? 0 : SPAWN.z;
    const k = Math.hypot((v.x - cx) / rx, (v.z - cz) / rz);
    if (k > 1) { v.x = cx + (v.x - cx) / k; v.z = cz + (v.z - cz) / k; }
    return v;
  }

  private pulse(src: XRInputSource | null, intensity: number, ms: number) {
    const act = src?.gamepad?.hapticActuators?.[0] as { pulse?: (i: number, d: number) => void } | undefined;
    act?.pulse?.(intensity, ms);
  }

  // ---------------- XR controllers ----------------
  private setupControllers() {
    const modelFactory = new XRControllerModelFactory();
    const handFactory = new XRHandModelFactory();
    for (let i = 0; i < 2; i++) {
      const target = this.renderer.xr.getController(i);
      const pointer = new PointerBeam();
      this.scene.add(pointer.beam, pointer.cursor);
      const reticle = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.16, 32), new THREE.MeshBasicMaterial({ color: 0x7ee08a, side: THREE.DoubleSide }));
      reticle.rotation.x = -Math.PI / 2;
      reticle.visible = false;
      this.scene.add(reticle);

      const grip = this.renderer.xr.getControllerGrip(i);
      const rig: ControllerRig = { target, pointer, aim: new THREE.Quaternion(), reticle, source: null, hovered: null, grip };
      target.addEventListener('connected', (e) => { rig.source = (e as unknown as { data: XRInputSource }).data; });
      target.addEventListener('disconnected', () => { rig.source = null; reticle.visible = false; pointer.hide(); });
      target.addEventListener('select', () => {
        if (rig.grab) return;
        // click what was under the dot when the trigger went down
        const hit = rig.pressHit !== undefined ? rig.pressHit : rig.hovered;
        rig.pressHit = undefined;
        this.activate(hit, rig.source);
      });
      target.addEventListener('selectstart', () => { rig.held = true; rig.pressHit = rig.hovered; pointer.pressed(); });
      target.addEventListener('selectend', () => { rig.held = false; });
      // squeeze the grip while pointing at a panel to pick it up and move it out of the way
      target.addEventListener('squeezestart', () => this.grabStart(rig));
      target.addEventListener('squeezeend', () => {
        if (!rig.grab) return;
        // where you put the conversation is kept for the next one in this room (as seen from your head)
        if (rig.grab.group === this.dialogue.group) {
          const { pos, dir } = this.headPose();
          const fwd = dir.setY(0).normalize(), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
          const d = this.dialogue.group.position.clone().sub(pos);
          this.talkSpot = { f: d.dot(fwd), r: d.dot(right), y: d.y };
        }
        rig.grab = null; this.pulse(rig.source, 0.3, 40);
      });
      this.rig.add(target);

      grip.add(modelFactory.createControllerModel(grip));
      this.rig.add(grip);

      const hand = this.renderer.xr.getHand(i);
      hand.add(handFactory.createHandModel(hand, 'mesh'));
      this.rig.add(hand);

      this.controllers.push(rig);
    }
  }

  /** The whole panel (top-level group) that a pointed-at piece belongs to. */
  private panelRoot(o: THREE.Object3D): THREE.Object3D | null {
    let q: THREE.Object3D | null = o;
    while (q && q.parent && q.parent !== this.scene) q = q.parent;
    return q && q.parent === this.scene && q !== this.rig && q !== this.dynamicGroup && q !== this.zoneGroup ? q : null;
  }

  private grabStart(rig: ControllerRig) {
    const hit = rig.hovered;
    if (hit?.kind !== 'panel') return;
    const group = this.panelRoot(hit.object);
    if (!group) return;
    const origin = rig.target.getWorldPosition(new THREE.Vector3());
    rig.grab = { group, dist: origin.distanceTo(hit.point), offset: group.position.clone().sub(hit.point) };
    this.grabHintDone = true;
    try { localStorage.setItem('time-explorers-grab-hint', '1'); } catch { /* storage unavailable */ }
    this.pulse(rig.source, 0.5, 60);
  }

  /** The beam starts at the controller and runs along the (smoothed) aim to what it points at. */
  private placeBeam(c: ControllerRig, origin: THREE.Vector3, dir: THREE.Vector3, length: number, hit: THREE.Vector3 | null, state: 'idle' | 'hot' | 'grab', dt = 1 / 72) {
    const b = c.pointer.beam;
    b.position.copy(origin);
    b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    c.pointer.update(length, hit, this.headPose().pos, state, dt);
  }

  /** Move a held panel with the pointer; the thumbstick pushes it away or pulls it closer. It always faces you. */
  private grabMove(c: ControllerRig, origin: THREE.Vector3, dir: THREE.Vector3) {
    const g = c.grab!;
    const ax = c.source?.gamepad?.axes;
    if (ax && ax.length >= 4 && Math.abs(ax[3]) > 0.2) g.dist = THREE.MathUtils.clamp(g.dist - ax[3] * 0.03, 0.4, 4);
    const at = origin.clone().addScaledVector(dir, g.dist).add(g.offset);
    g.group.position.copy(at);
    const head = this.headPose().pos;
    g.group.lookAt(head.x, at.y, head.z);
    this.placeBeam(c, origin, dir, g.dist, null, 'grab');
    c.reticle.visible = false;
  }

  /** In the headset, the first panel you see shows how to move it (until you have moved one). */
  /** Where you moved the conversation to (ahead, right and up from your head), kept while you stay in this room. */
  private talkSpot: { f: number; r: number; y: number } | null = null;
  private grabHintDone = (() => { try { return localStorage.getItem('time-explorers-grab-hint') === '1'; } catch { return false; } })();
  private grabHint: ReturnType<typeof makeLabel> | null = null;
  private grabHintUntil = 0;
  private updateGrabHint(t: number) {
    if (this.grabHintDone || !this.renderer.xr.isPresenting) { if (this.grabHint) this.grabHint.mesh.visible = false; return; }
    const open = [this.dialogue.group, this.exp.group, this.journal.group, this.panel.group, this.puzzle.group, this.scale.group, this.fishing.group, this.shop.group].find((gr) => gr.visible);
    if (!open) { if (this.grabHint) this.grabHint.mesh.visible = false; return; }
    if (!this.grabHint) {
      this.grabHint = makeLabel('✋ Squeeze the grip to move this panel', 0.75, '#fff8e1', 'rgba(30,60,110,0.85)');
      this.grabHint.mesh.renderOrder = 30;
      (this.grabHint.mesh.material as THREE.Material).depthTest = false;
      this.scene.add(this.grabHint.mesh);
      this.grabHintUntil = t + 12;
    }
    if (t > this.grabHintUntil) { this.grabHintDone = true; return; }
    const box = new THREE.Box3().setFromObject(open);
    const m = this.grabHint.mesh;
    m.visible = true;
    m.position.set((box.min.x + box.max.x) / 2, box.max.y + 0.07, (box.min.z + box.max.z) / 2);
    m.quaternion.copy(open.quaternion);
  }

  private updateControllers(dt: number) {
    this.updateGrabHint(this.clock.elapsedTime);
    const panelHovers: THREE.Object3D[] = [];
    let expHover: Hit | null = null;
    for (const c of this.controllers) {
      if (!c.source || c.source.targetRayMode !== 'tracked-pointer') { c.pointer.hide(); c.reticle.visible = false; continue; }
      const origin = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      c.target.getWorldPosition(origin);
      c.target.getWorldQuaternion(quat);
      // steady the aim: small wobbles are smoothed out, real moves follow at once
      const turn = c.aim.angleTo(quat);
      if (turn > 0.5 || c.aim.lengthSq() < 0.5) c.aim.copy(quat);
      else c.aim.slerp(quat, Math.min(1, dt * 14 + turn * 9));
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(c.aim);
      if (c.grab) { this.grabMove(c, origin, dir); continue; }
      // the hand holding the phone or tablet doesn't point; tap them with the other hand
      if (c.grip.children.some((ch) => (ch === this.phone.group || ch === this.tablet.group) && ch.visible)) { c.pointer.hide(); c.reticle.visible = false; c.hovered = null; continue; }
      const hit = this.castRay(origin, dir);
      if (hit?.kind !== c.hovered?.kind || (hit?.kind === 'artifact' && c.hovered?.kind === 'artifact' && hit.artifact !== c.hovered.artifact)) {
        if (hit && hit.kind !== 'floor') this.pulse(c.source, 0.15, 20);
      }
      c.hovered = hit;
      const hot = !!hit && hit.kind !== 'floor';
      this.placeBeam(c, origin, dir, hit ? origin.distanceTo(hit.point) : 4, hot ? hit.point : null, hot ? 'hot' : 'idle', dt);
      c.reticle.visible = hit?.kind === 'floor' && !this.panel.isOpen && !this.backpack.isOpen;
      if (hit?.kind === 'floor') c.reticle.position.copy(hit.point).setY(0.01);
      if (hit?.kind === 'panel') { panelHovers.push(hit.object); if (!expHover && (hit.object.userData.expAction || hit.object.userData.digAction || hit.object.userData.radioAction || hit.object.userData.whaleAction || hit.object.userData.caseAction || hit.object.userData.practiceAction)) expHover = hit; }
    }
    this.exp.setHover(expHover?.object ?? null, expHover?.point ?? null);
    this.dig.setHover(expHover?.object ?? null, expHover?.point ?? null);
    this.radio.setHover(expHover?.object ?? null, expHover?.point ?? null);
    this.whale.setHover(expHover?.object ?? null, expHover?.point ?? null);
    this.practice.setHover(expHover?.object ?? null, expHover?.point ?? null);
    this.casePanel.setHover(expHover?.object ?? null, expHover?.point ?? null);
    this.panel.setHovered(panelHovers[0] ?? null);
    this.backpack.setHovered(panelHovers[0] ?? null);
    this.missions.setHovered(panelHovers[0] ?? null);
    this.phone.setHovered(panelHovers[0] ?? null);
    this.tablet.setHovered(panelHovers[0] ?? null);
    this.dialogue.setHovered(panelHovers[0] ?? null);
    this.puzzle.setHovered(panelHovers[0] ?? null);
    this.board.setHovered(panelHovers[0] ?? null);
    this.scale.setHovered(panelHovers[0] ?? null);
    this.fishing.setHovered(panelHovers[0] ?? null);
    this.journal.setHovered(panelHovers[0] ?? null);
    this.shop.setHovered(panelHovers[0] ?? null);
    for (const p of this.pickups) p.setHovered(p.plane.mesh === panelHovers[0]);

    // thumbsticks
    const session = this.renderer.xr.getSession();
    if (!session) return;
    this.snapCooldown -= dt;
    for (const src of session.inputSources) {
      const gp = src.gamepad;
      if (!gp) continue;
      // B (right) or Y (left) toggles the backpack
      const down = !!gp.buttons[5]?.pressed;
      if (down && !this.buttonWasDown.get(src)) this.toggleBackpack();
      this.buttonWasDown.set(src, down);
      if (gp.axes.length < 4) continue;
      const x = gp.axes[2], y = gp.axes[3];
      if (src.handedness === 'left') {
        if (Math.abs(x) > 0.15 || Math.abs(y) > 0.15) {
          const { dir } = this.headPose();
          dir.y = 0; dir.normalize();
          const right = new THREE.Vector3().crossVectors(dir, UP).normalize();
          const move = dir.multiplyScalar(-y).addScaledVector(right, x).multiplyScalar(2.0 * dt);
          this.moveRig(move);
        }
      } else if (src.handedness === 'right') {
        if (Math.abs(x) > 0.7 && this.snapCooldown <= 0) {
          this.snapTurn(x > 0 ? -Math.PI / 6 : Math.PI / 6);
          this.snapCooldown = 0.35;
        }
        if (Math.abs(x) < 0.3) this.snapCooldown = Math.min(this.snapCooldown, 0);
      }
    }
  }

  private moveRig(delta: THREE.Vector3) {
    return; // point-and-click: you move by clicking the glowing spots
    // eslint-disable-next-line no-unreachable
    const { pos } = this.headPose();
    const next = this.clampToBounds(new THREE.Vector3(pos.x + delta.x, 0, pos.z + delta.z));
    this.rig.position.x += next.x - pos.x;
    this.rig.position.z += next.z - pos.z;
  }

  private snapTurn(angle: number) {
    const { pos } = this.headPose();
    const offset = this.rig.position.clone().sub(pos);
    offset.applyAxisAngle(UP, angle);
    this.rig.position.copy(pos).add(offset);
    this.rig.rotateY(angle);
  }

  // ---------------- desktop ----------------
  private setupDesktopInput() {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', (e) => { this.dragging = true; this.dragDist = 0; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      if (this.dragging && !this.renderer.xr.isPresenting) {
        this.dragDist += Math.abs(e.movementX) + Math.abs(e.movementY);
        if (this.view) return; // flat pictures: the view stays put; use the arrows to turn
        this.yaw -= e.movementX * 0.004;
        this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.004, -1.3, 1.3);
        this.camera.rotation.set(this.pitch, this.yaw, 0);
      }
    });
    el.addEventListener('pointerup', () => {
      this.dragging = false;
      if (this.dragDist < 16) this.activate(this.desktopHover, null); // small hand jitter still counts as a click
    });
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Escape') this.closePanel();
      if (e.code === 'KeyB' || e.code === 'KeyI') this.toggleBackpack();
      if (this.view && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
        const v = ZONE_VIEWS[this.state.zone]?.views[this.view.id];
        const to = e.code === 'ArrowLeft' ? v?.left : v?.right;
        if (to) this.showView(to);
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  private updateDesktop(dt: number) {
    const k = this.keys;
    const f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const s = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    if (f || s) {
      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      this.moveRig(fwd.multiplyScalar(f).addScaledVector(right, s).normalize().multiplyScalar(3 * dt));
    }
    this.raycaster.setFromCamera(this.mouse, this.camera);
    this.pointerRay.copy(this.raycaster.ray);
    const hit = this.castRay(this.raycaster.ray.origin.clone(), this.raycaster.ray.direction.clone());
    this.desktopHover = hit && hit.kind !== 'floor' ? hit : null;
    this.renderer.domElement.style.cursor = this.desktopHover ? 'pointer' : this.dragging ? 'grabbing' : 'grab';
    this.panel.setHovered(hit?.kind === 'panel' ? hit.object : null);
    this.backpack.setHovered(hit?.kind === 'panel' ? hit.object : null);
    this.missions.setHovered(hit?.kind === 'panel' ? hit.object : null);
    this.phone.setHovered(hit?.kind === 'panel' ? hit.object : null);
    this.tablet.setHovered(hit?.kind === 'panel' ? hit.object : null);
    this.dialogue.setHovered(hit?.kind === 'panel' ? hit.object : null);
    this.puzzle.setHovered(hit?.kind === 'panel' ? hit.object : null);
    this.board.setHovered(hit?.kind === 'panel' ? hit.object : null);
    this.scale.setHovered(hit?.kind === 'panel' ? hit.object : null);
    this.fishing.setHovered(hit?.kind === 'panel' ? hit.object : null);
    this.journal.setHovered(hit?.kind === 'panel' ? hit.object : null);
    this.exp.setHover(hit?.kind === 'panel' ? hit.object : null, hit?.kind === 'panel' ? hit.point : null);
    this.dig.setHover(hit?.kind === 'panel' ? hit.object : null, hit?.kind === 'panel' ? hit.point : null);
    this.radio.setHover(hit?.kind === 'panel' ? hit.object : null, hit?.kind === 'panel' ? hit.point : null);
    this.whale.setHover(hit?.kind === 'panel' ? hit.object : null, hit?.kind === 'panel' ? hit.point : null);
    this.practice.setHover(hit?.kind === 'panel' ? hit.object : null, hit?.kind === 'panel' ? hit.point : null);
    this.casePanel.setHover(hit?.kind === 'panel' ? hit.object : null, hit?.kind === 'panel' ? hit.point : null);
    this.shop.setHovered(hit?.kind === 'panel' ? hit.object : null);
    for (const p of this.pickups) p.setHovered(hit?.kind === 'panel' && p.plane.mesh === hit.object);
    // what glows: the thing pointed at (all of the Time Portal's pieces glow together)
    const lit = (m: THREE.Object3D) => hit?.kind === 'club' ? m.userData.clubAction === hit.action : hit?.kind === 'portal' && hit.target === 'mission' && m.userData.portal === 'mission';
    for (const m of this.hubTargets) if (m.userData.hoverDraw && !!m.userData.hovered !== lit(m)) { m.userData.hovered = lit(m); m.userData.hoverDraw(lit(m)); }
  }

  // ---------------- loop ----------------
  private tick = () => {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const t = this.clock.elapsedTime;

    if (this.renderer.xr.isPresenting) this.updateControllers(dt);
    else this.updateDesktop(dt);
    for (const k of this.kiosks) { if (!k.isIdle && !this.dialogue.isOpen) k.idle(); k.update(dt); }

    const head = new THREE.Vector3();
    this.camera.getWorldPosition(head);
    this.backdrop.update(head);
    // walking is off (point-and-click), so portals are entered by clicking them

    for (const n of this.artifactNodes) {
      n.node.position.y = n.baseY + Math.sin(t * 1.6 + n.baseY * 5) * 0.04;
      const model = n.node.children[0];
      if (n.artifact.model) { n.node.position.y = n.baseY; if (model?.userData.spin) model.rotation.y = t * 0.4; }
      else if (n.artifact.static || n.artifact.lieFlat) { n.node.position.y = n.baseY; }
      else if (model && !model.userData.billboard && !model.userData.noSpin) model.rotation.y = t * 0.6;
      n.ring.scale.setScalar((n.ring.userData.base ?? 1) * (1 + Math.sin(t * 3) * 0.05));
    }
    for (const p of this.portalNodes) p.swirl.rotation.z = -t * 1.2;
    this.updateGlide(dt, t);
    for (const [i, sp] of this.artSparks.entries()) {
      const done = sp.flag ? this.flags.has(sp.flag) : this.state.discovered.includes(sp.id);
      sp.node.visible = !done && !this.state.inspecting && !(this.state.zone === 'tomb' && this.tools.held !== 'lantern');
      const k = Math.max(0, Math.sin(t * 2.2 + i * 1.3));
      sp.node.scale.setScalar(sp.node.userData.size * (0.35 + k * 0.75));
      (sp.node.material as THREE.SpriteMaterial).opacity = 0.25 + k * 0.75;
      const halo = sp.node.children[0] as THREE.Sprite | undefined;
      if (halo) (halo.material as THREE.SpriteMaterial).opacity = k * 0.85;
    }
    let gi = 0;
    for (const tw of this.hubGlows.values()) {
      const k = Math.max(0, Math.sin(t * 2.2 + gi++ * 1.3));
      tw.scale.setScalar(tw.userData.size * (0.35 + k * 0.75));
      (tw.material as THREE.SpriteMaterial).opacity = 0.25 + k * 0.75;
    }
    for (const sp of this.sparkles) {
      const done = this.flags.has(sp.step.flag);
      sp.node.visible = !done && this.flags.has(TOMB_MET) && this.tools.held === 'lantern';
      sp.node.scale.setScalar((this.view ? 1.1 : 0.35) + Math.sin(t * 3 + sp.step.box[0]) * (this.view ? 0.25 : 0.08));
    }
    this.fitHub(head);
    if (this.hubSwirl) this.hubSwirl.rotation.z -= dt * 0.35;
    this.animateCharacters(t);
    this.board.update(dt);
    this.scale.update(dt);
    this.exp.update(dt);
    this.dig.update(dt);
    this.radio.update(dt);
    this.updateThoughts();
    this.whale.update(dt);
    this.practice.update(dt);
    this.fishing.update(dt);
    // tape measure over the dig grid: follow the pointer
    if (this.measureOverlay) {
      let hp: THREE.Vector3 | null = null;
      if (this.tools.held === 'tape') {
        if (!this.renderer.xr.isPresenting) { const h = this.desktopHover; if (h?.kind === 'club' && h.action === 'measure') hp = h.point; }
        else for (const c of this.controllers) { const h = c.hovered; if (h?.kind === 'club' && h.action === 'measure') { hp = h.point; break; } }
      }
      this.drawMeasure(this.measurePoint(hp));
    }
    // excavating: work the spot under the pointer while the button is held
    if (this.dig.isOpen) {
      if (!this.renderer.xr.isPresenting && this.dragging && this.desktopHover?.kind === 'panel' && this.desktopHover.object === this.dig.canvasMesh) this.dig.scrub(this.desktopHover.point, dt);
      for (const c of this.controllers) if (c.held && c.hovered?.kind === 'panel' && c.hovered.object === this.dig.canvasMesh) this.dig.scrub(c.hovered.point, dt);
    }
    // the radio's knobs follow the pointer while the button or trigger is held
    if (this.radio.isOpen) {
      if (!this.renderer.xr.isPresenting && this.dragging && this.desktopHover?.kind === 'panel' && this.desktopHover.object === this.radio.canvasMesh) this.radio.scrub(this.desktopHover.point);
      for (const c of this.controllers) if (c.held && c.hovered?.kind === 'panel' && c.hovered.object === this.radio.canvasMesh) this.radio.scrub(c.hovered.point);
    }
    this.updatePickups(dt);
    this.flames.forEach((f, i) => f.scale.set(1, 1 + Math.sin(t * 9 + i * 2) * 0.12, 1));
    this.dynamicGroup.traverse((o) => {
      if (o.userData.billboard && !o.userData.noBillboard) {
        const wp = new THREE.Vector3();
        o.getWorldPosition(wp);
        o.lookAt(head.x, wp.y, head.z);
      }
    });

    if (this.tools.held) {
      const inXR = this.renderer.xr.isPresenting;
      let anchor: THREE.Object3D = this.camera;
      if (inXR) {
        const live = this.controllers.filter((c) => c.source);
        const hand = live.find((c) => c.source!.handedness === 'left') ?? live[0];
        if (hand) anchor = hand.grip;
      }
      const goal = this.tools.held === 'compass' ? this.compassGoal() : { target: null, msg: '' };
      if (this.mouse.x < -5) this.pointerRay.set(head.clone(), new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion())));
      this.tools.update(t, this.renderer, this.scene, head, anchor, inXR, this.pointerRay, goal.target, goal.msg);
      // keep the held tool out of the way while a text box or close-up is open (its light stays on)
      const panelOpen = this.panel.isOpen || this.puzzle.isOpen || this.dialogue.isOpen || this.missions.isOpen || this.phone.isOpen || this.tablet.isOpen || this.backpack.isOpen;
      for (const c of this.tools.holder.children) c.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.visible = !panelOpen; });
    }

    if (this.tools.item) {
      const inXR = this.renderer.xr.isPresenting;
      const anchor: THREE.Object3D = inXR ? (this.hands().right?.grip ?? this.camera) : this.camera;
      this.tools.updateItem(t, anchor, inXR);
      const panelOpen = this.panel.isOpen || this.puzzle.isOpen || this.dialogue.isOpen || this.missions.isOpen || this.phone.isOpen || this.tablet.isOpen || this.backpack.isOpen || this.exp.isOpen || this.radio.isOpen || this.whale.isOpen || this.casePanel.isOpen || this.practice.isOpen;
      this.tools.itemHolder.visible = inXR || !panelOpen;
    }

    this.renderer.render(this.scene, this.camera);
  };

  private onResize = () => {
    if (this.renderer.xr.isPresenting) return;
    const w = this.container.clientWidth, h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  dispose() {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.onResize);
    this.disposeTree(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.vrButton.remove();
  }
}

/** How many fully see-through rows are at the bottom of a picture (space under a character's feet). */
function emptyRowsBelow(img: HTMLImageElement): number {
  try {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    for (let y = c.height - 1; y >= 0; y--) {
      for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) return c.height - 1 - y;
    }
  } catch { /* unreadable picture: assume none */ }
  return 0;
}

type HubBox = { x: number; y: number; w: number; h: number };
type HubPaint = (ctx: CanvasRenderingContext2D, r: HubBox, hovered: boolean) => void;
interface HubArtPiece { plane: CanvasPlane; paint: HubPaint; hov: boolean; row: number; inner: HubBox }

/** One line of text, shrunk to fit a width. */
function hubText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, color: string, bold = false, align: CanvasTextAlign = 'center') {
  let sz = size;
  ctx.font = `${bold ? '800 ' : ''}${Math.round(sz)}px "Trebuchet MS", system-ui, sans-serif`;
  while (ctx.measureText(text).width > maxW && sz > 8) { sz *= 0.94; ctx.font = `${bold ? '800 ' : ''}${Math.round(sz)}px "Trebuchet MS", system-ui, sans-serif`; }
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

/**
 * One line of text bent along a curve, centred on (x, y). radius > 0 bends it like an arch (a plaque),
 * radius < 0 like a smile (a hanging ribbon). Shrinks to fit maxW.
 */
function arcText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, radius: number, maxW: number, size: number, color: string) {
  let sz = size;
  const font = () => { ctx.font = `800 ${Math.round(sz)}px "Trebuchet MS", system-ui, sans-serif`; };
  font();
  while (ctx.measureText(text).width > maxW && sz > 8) { sz *= 0.94; font(); }
  const R = Math.abs(radius), up = radius > 0 ? 1 : -1;
  const total = ctx.measureText(text).width;
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let at = -total / 2;
  for (const ch of text) {
    const w = ctx.measureText(ch).width, a = (at + w / 2) / R;
    ctx.save();
    ctx.translate(x + R * Math.sin(a), y + up * R * (1 - Math.cos(a)));
    ctx.rotate(up * a);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    at += w;
  }
}

/** Wrapped text (top-left at x, y unless align is 'center', then x is the centre). */
function hubWrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, color: string, maxLines = 2, bold = false, align: CanvasTextAlign = 'left') {
  let sz = size, lines: string[] = [];
  for (let k = 0; k < 8; k++) {
    ctx.font = `${bold ? '700 ' : ''}${Math.round(sz)}px "Trebuchet MS", system-ui, sans-serif`;
    lines = wrapText(ctx, text, maxW);
    if (lines.length <= maxLines) break;
    sz *= 0.9;
  }
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'top';
  lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, align === 'center' ? x + maxW / 2 : x, y + i * sz * 1.15));
}

/** A best guess at the subject of a question from its words (most questions are tagged; this covers the rest). */
function guessSubject(text: string): GameEvent['subject'] {
  const t = text.toLowerCase();
  if (/\d|×|÷|how many|how much|times|longer|measure|metre|meter|cubit|count|add|perimeter|total|half/.test(t)) return 'Math';
  if (/fossil|layer|rock|bone|water|flood|nile|natron|germ|ramp|force|lens|light|breathe|whale|teeth|plant|papyrus|sun|science/.test(t)) return 'Science';
  return 'History';
}

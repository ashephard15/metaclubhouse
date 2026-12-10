import * as THREE from 'three';
import { gui, drawCloseButton, drawStretched, drawNineSlice, whenGuiLoads } from './guiArt';
import { CanvasPlane, roundRect, wrapText } from './canvasText';
import type { Character } from '../data/characters';

export interface DialogueChoice { text: string; asked?: boolean; tag?: string }
const PX = 1280, PH = 400, M = 1.25;
const k = M / PX;
const SLOTS = 5;

/** Conversation window: portrait and what they say on top, your questions as buttons below. */
export class DialoguePanel {
  group = new THREE.Group();
  private top = new CanvasPlane(PX, PH, M);
  private buttons: CanvasPlane[] = [];
  private bye = new CanvasPlane(300, 80, 300 * k);
  private x = new CanvasPlane(110, 110, 110 * k);
  private hovered: THREE.Object3D | null = null;
  private who: Character | null = null;
  line = '';
  private choices: DialogueChoice[] = [];
  private portrait: HTMLImageElement | null = null;
  private talkPortrait: HTMLImageElement | null = null;
  private mouthOpen = false;

  constructor() {
    this.group.add(this.top.mesh);
    this.top.mesh.userData.dialogueAction = { type: 'none' };
    for (let i = 0; i < SLOTS; i++) {
      const b = new CanvasPlane(PX - 80, 92, (PX - 80) * k);
      b.mesh.position.set(0, -(PH / 2) * k - (14 + i * 102 + 46) * k, 0);
      b.mesh.userData.dialogueAction = { type: 'choice', index: i };
      this.buttons.push(b);
      this.group.add(b.mesh);
    }
    this.bye.mesh.userData.dialogueAction = { type: 'bye' };
    this.x.mesh.userData.dialogueAction = { type: 'bye' };
    this.x.mesh.position.set((PX / 2 - 70) * k, (PH / 2 - 70) * k, 0.002);
    this.group.add(this.bye.mesh, this.x.mesh);
    this.group.visible = false;
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.top.mesh ? 23 : 24; }
    });
  }

  get isOpen() { return this.group.visible; }
  get character() { return this.who; }
  get interactiveMeshes(): THREE.Object3D[] {
    if (!this.group.visible) return [];
    return [this.x.mesh, this.bye.mesh, ...this.buttons.filter((b) => b.mesh.visible).map((b) => b.mesh), this.top.mesh];
  }

  open(c: Character, head: THREE.Vector3, forward: THREE.Vector3, sideOffset = 0) {
    this.who = c;
    this.portrait = null;
    this.talkPortrait = null;
    this.mouthOpen = false;
    if (c.talkImage) {
      const t = new Image();
      t.onload = () => { this.talkPortrait = t; };
      t.src = `${import.meta.env.BASE_URL}assets/characters/${c.talkImage}`;
    }
    if (c.image) {
      const img = new Image();
      img.onload = () => { this.portrait = img; this.drawTop(); };
      img.src = `${import.meta.env.BASE_URL}assets/characters/${c.image}`;
    }
    const f = forward.clone().setY(0).normalize();
    this.group.position.copy(head).addScaledVector(f, 1.25);
    this.group.position.y = head.y + 0.05;
    // flat to your view (no slant), moved sideways so it sits next to the person
    const right = new THREE.Vector3(-f.z, 0, f.x);
    this.group.position.addScaledVector(right, sideOffset);
    this.group.lookAt(this.group.position.x - f.x, this.group.position.y, this.group.position.z - f.z);
    this.group.visible = true;
  }

  show(line: string, choices: DialogueChoice[]) {
    this.line = line;
    this.choices = choices.slice(0, SLOTS);
    this.drawTop();
    this.drawButtons();
  }

  hide() { this.group.visible = false; this.who = null; }

  /** Lip-sync: show the open-mouth portrait while a sound is being spoken. */
  setMouth(_open: boolean) { /* portrait removed: the character in the scene shows the talking */ }


  action(obj: THREE.Object3D) { return obj.userData.dialogueAction as { type: 'choice'; index: number } | { type: 'bye' } | { type: 'none' } | undefined; }

  setHovered(obj: THREE.Object3D | null) {
    if (obj === this.hovered) return;
    this.hovered = obj;
    if (this.group.visible) { this.drawButtons(); this.drawX(); }
  }

  /** Text only: the character is already standing in the scene, so no picture here. */
  private drawTop() {
    const c = this.who;
    if (!c) return;
    this.top.draw((ctx, w, h) => {
      const box = gui('dialogue-box');
      if (box) drawNineSlice(ctx, box, 0, 0, w, h, 0.2);
      else {
        ctx.fillStyle = 'rgba(40,26,14,0.99)'; roundRect(ctx, 0, 0, w, h, 44); ctx.fill();
        ctx.strokeStyle = '#d4a64a'; ctx.lineWidth = 8; roundRect(ctx, 6, 6, w - 12, h - 12, 40); ctx.stroke();
        whenGuiLoads(() => { if (this.group.visible) this.drawTop(); });
      }
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 48px system-ui, sans-serif'; ctx.fillText(c.name, 84, 100);
      const nw = ctx.measureText(c.name).width;
      ctx.fillStyle = '#e8d8b8'; ctx.font = '34px system-ui, sans-serif'; ctx.fillText(`· ${c.role}`, 84 + nw + 16, 100);
      ctx.fillStyle = '#fff8e1';
      const x = 84, maxW = w - x - 110;
      let size = 46, lines: string[];
      do { ctx.font = `${size}px system-ui, sans-serif`; lines = wrapText(ctx, `“${this.line}”`, maxW); size -= 2; } while (lines.length * (size + 14) > h - 190 && size > 24);
      lines.forEach((l, i) => ctx.fillText(l, x, 168 + i * (size + 14)));
    });
    this.drawX();
  }

  private drawX() {
    const hov = this.hovered === this.x.mesh;
    this.x.draw((ctx, w, h) => {
      if (drawCloseButton(ctx, w, h, hov)) return;
      ctx.fillStyle = hov ? '#d0563a' : '#6b2f22';
      ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = 11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(34, 34); ctx.lineTo(w - 34, h - 34); ctx.moveTo(w - 34, 34); ctx.lineTo(34, h - 34); ctx.stroke();
    });
  }

  private drawButtons() {
    this.buttons.forEach((b, i) => {
      const ch = this.choices[i];
      b.mesh.visible = !!ch;
      if (!ch) return;
      const hov = this.hovered === b.mesh;
      b.draw((ctx, w, h) => {
        const art = gui(hov ? 'btn-answer-hover' : 'btn-answer');
        if (art) {
          // painted wooden button; the hover picture includes its glow, so it is drawn a little taller
          const gh = hov ? h * 1.36 : h;
          ctx.globalAlpha = ch.asked && !hov ? 0.78 : 1;
          drawStretched(ctx, art, 0, (h - gh) / 2, w, gh, 0.5);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = hov ? '#f7c95c' : ch.asked ? 'rgba(90,60,30,0.85)' : 'rgba(120,78,34,0.95)';
          roundRect(ctx, 0, 0, w, h, 26); ctx.fill();
        }
        ctx.fillStyle = art ? (hov ? '#ffe27a' : ch.asked ? '#e2cfa8' : '#fff8e1') : hov ? '#3a1a00' : ch.asked ? '#d8c8a8' : '#fff8e1';
        ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6;
        ctx.textBaseline = 'middle';
        ctx.font = `bold 44px system-ui, sans-serif`;
        ctx.fillText(`${ch.asked ? '✓ ' : '💬 '}${ch.text}`, art ? 56 : 26, h / 2 + 2, w - 260);
        if (ch.tag) {
          ctx.textAlign = 'right'; ctx.font = 'bold 30px system-ui, sans-serif';
          ctx.fillStyle = art ? '#b9f5c6' : hov ? '#3a1a00' : '#9df0b5'; ctx.fillText(ch.tag, w - (art ? 58 : 24), h / 2 + 2);
        }
        ctx.shadowBlur = 0;
      });
    });
    const n = this.choices.length;
    this.bye.mesh.position.set((PX / 2 - 190) * k, -(PH / 2) * k - (14 + n * 102 + 50) * k, 0);
    const hov = this.hovered === this.bye.mesh;
    this.bye.draw((ctx, w, h) => {
      const art = gui(hov ? 'btn-answer-hover' : 'btn-answer');
      if (art) { const gh = hov ? h * 1.36 : h; drawStretched(ctx, art, 0, (h - gh) / 2, w, gh, 0.5); }
      else { ctx.fillStyle = hov ? '#d0563a' : '#6b2f22'; roundRect(ctx, 0, 0, w, h, 40); ctx.fill(); }
      ctx.fillStyle = '#fff8e1'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 34px system-ui, sans-serif'; ctx.fillText('Goodbye 👋', w / 2, h / 2 + 2);
    });
  }
}

import * as THREE from 'three';
import { CanvasPlane, roundRect } from './canvasText';

export interface MissionChoice {
  zone: string;
  title: string;
  blurb: string;
  found: number;
  total: number;
  /** Why it cannot be picked yet (shown instead of the blurb). */
  locked?: string;
}

const PX = 1024;
const M = 1.0;
const toM = (px: number) => (px / PX) * M;

/** "Choose a Mission!" board that opens from the Mission Jar. One big button per destination. */
export class MissionPanel {
  group = new THREE.Group();
  private bg = new CanvasPlane(PX, PX, M);
  private buttons: CanvasPlane[] = [];
  private close = new CanvasPlane(160, 160, toM(110));
  private choices: MissionChoice[] = [];
  private chosen = '';
  private hovered: THREE.Object3D | null = null;

  constructor(slots = 7) {
    this.group.visible = false;
    this.group.add(this.bg.mesh);
    for (let i = 0; i < slots; i++) {
      const b = new CanvasPlane(PX, 108, toM(900));
      b.mesh.position.set(0, M / 2 - toM(186 + i * 116 + 54), 0.004);
      b.mesh.userData.missionAction = { type: 'pick', index: i };
      this.buttons.push(b);
      this.group.add(b.mesh);
    }
    this.close.mesh.position.set(M / 2 - toM(80), M / 2 - toM(80), 0.004);
    this.close.mesh.userData.missionAction = { type: 'close' };
    this.group.add(this.close.mesh);
    this.bg.mesh.userData.missionAction = { type: 'none' };
    // Always drawn on top so desk props never poke through it
    this.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) { m.depthTest = false; o.renderOrder = o === this.bg.mesh ? 20 : 21; }
    });
  }

  get isOpen() { return this.group.visible; }
  get interactiveMeshes(): THREE.Object3D[] {
    return this.group.visible ? [this.close.mesh, ...this.buttons.filter((b) => b.mesh.visible).map((b) => b.mesh), this.bg.mesh] : [];
  }

  open(choices: MissionChoice[], chosen: string, head: THREE.Vector3, forward: THREE.Vector3) {
    this.choices = choices;
    this.chosen = chosen;
    const f = forward.clone().setY(0).normalize();
    this.group.position.copy(head).addScaledVector(f, 1.15);
    this.group.position.y = head.y - 0.1;
    this.group.lookAt(head.x, this.group.position.y, head.z);
    this.group.visible = true;
    this.redraw();
  }

  hide() { this.group.visible = false; }

  /** Returns the zone picked, 'close', or null. */
  activate(obj: THREE.Object3D): string | null {
    const act = obj.userData.missionAction as { type: string; index?: number } | undefined;
    if (!act) return null;
    if (act.type === 'close') { this.hide(); return 'close'; }
    if (act.type === 'pick' && act.index !== undefined && this.choices[act.index]) {
      this.hide();
      return this.choices[act.index].zone;
    }
    return null;
  }

  setHovered(obj: THREE.Object3D | null) {
    if (obj === this.hovered) return;
    this.hovered = obj;
    if (this.group.visible) this.redrawButtons();
  }

  private redraw() {
    this.bg.draw((ctx, w, h) => {
      ctx.fillStyle = 'rgb(54,30,70)';
      roundRect(ctx, 0, 0, w, h, 56);
      ctx.fill();
      ctx.strokeStyle = '#f7c95c';
      ctx.lineWidth = 10;
      roundRect(ctx, 8, 8, w - 16, h - 16, 50);
      ctx.stroke();
      ctx.fillStyle = '#fff8e1';
      ctx.textAlign = 'center';
      ctx.font = 'bold 76px system-ui, sans-serif';
      ctx.fillText('Choose a Mission!', w / 2, 112);
      ctx.fillStyle = '#e8c8ff';
      ctx.font = '34px system-ui, sans-serif';
      ctx.fillText('Pick where the Time Portal takes you', w / 2, 168);
    });
    this.redrawButtons();
  }

  private redrawButtons() {
    this.buttons.forEach((b, i) => {
      const c = this.choices[i];
      b.mesh.visible = !!c;
      if (!c) return;
      const hover = this.hovered === b.mesh;
      const done = c.total > 0 && c.found === c.total;
      const picked = c.zone === this.chosen;
      b.draw((ctx, w, h) => {
        ctx.fillStyle = c.locked ? '#3a2a44' : hover ? '#8a5ab8' : picked ? '#6a3f94' : '#4a2a66';
        roundRect(ctx, 4, 4, w - 8, h - 8, 30);
        ctx.fill();
        ctx.strokeStyle = hover || picked ? '#f7c95c' : 'rgba(247,201,92,0.4)';
        ctx.lineWidth = hover || picked ? 6 : 3;
        roundRect(ctx, 7, 7, w - 14, h - 14, 27);
        ctx.stroke();
        ctx.textBaseline = 'middle';
        ctx.fillStyle = c.locked ? '#b8a8c8' : '#fff8e1';
        ctx.font = 'bold 40px system-ui, sans-serif';
        ctx.fillText(c.locked ? `🔒 ${c.title}` : c.title, 40, 40);
        ctx.fillStyle = c.locked ? '#f7c95c' : '#e8c8ff';
        ctx.font = '26px system-ui, sans-serif';
        ctx.fillText(c.locked ?? c.blurb, 40, 82, w - 260);
        ctx.textAlign = 'right';
        ctx.fillStyle = done ? '#7ee08a' : '#f7c95c';
        ctx.font = 'bold 38px system-ui, sans-serif';
        ctx.fillText(c.locked ? '' : c.total === 0 ? 'New!' : done ? `✓ ${c.found}/${c.total}` : `${c.found}/${c.total}`, w - 40, h / 2 + 2);
        ctx.textAlign = 'left';
      });
    });
    const hc = this.hovered === this.close.mesh;
    this.close.draw((ctx, w, h) => {
      ctx.fillStyle = hc ? '#b4492f' : '#6b2f22';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2 - 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff8e1';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(52, 52); ctx.lineTo(w - 52, h - 52);
      ctx.moveTo(w - 52, 52); ctx.lineTo(52, h - 52);
      ctx.stroke();
    });
  }
}

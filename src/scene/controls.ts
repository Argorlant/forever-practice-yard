// WoW-style movement and camera.
// Keys: forward/back, turn, strafe, Space to jump. Left mouse drag orbits the
// camera; right mouse drag steers the character; both buttons run forward.
// Wheel zooms, unless that turn of the wheel is bound to a button. On touch: a
// joystick to move and one-finger drag to steer.
import * as THREE from 'three';
import { RUN, YARD } from '../engine/combat';

export interface MoveBindings {
  forward: string; back: string;
  turnLeft: string; turnRight: string;
  strafeLeft: string; strafeRight: string;
}

export const DEFAULT_MOVE: MoveBindings = {
  forward: 'KeyW', back: 'KeyS', turnLeft: 'KeyA', turnRight: 'KeyD', strafeLeft: 'KeyQ', strafeRight: 'KeyE',
};

const BACKPEDAL = 4.5 * YARD;
const TURN = Math.PI;        // rad/s with the keyboard
const JUMP_SPEED = 7.28;
const GRAVITY = 17.6;
const ARENA_RADIUS = 14.2;
const PLAYER_RADIUS = 0.35;
/** How far the camera keeps from a wall behind you, and the closest it comes to your head. */
const CAMERA_MARGIN = 0.25;
const CAMERA_CLOSEST = 0.5;

export interface MoveState {
  moving: boolean;
  backwards: boolean;
  speed: number;        // m/s along the ground
  airborne: boolean;
  bodyYaw: number;      // model turn for strafing
}

export class Controls {
  x = 0; z = -3.2; y = 0; facing = 0;
  private vy = 0;
  camYaw = 0;           // camera offset from the facing
  camPitch = 0.32;
  camDist = 6.5;
  /** How far back the camera stands now: camDist, or less with a wall behind you. */
  private camRoom = 6.5;
  private keys = new Set<string>();
  private lmb = false;
  private rmb = false;
  private dragged = 0;
  /** Both buttons were held during this press: running, not a click. */
  private chord = false;
  private touchSteer: { id: number; x: number; y: number } | null = null;
  private joy = { x: 0, y: 0 };
  bindings: MoveBindings = { ...DEFAULT_MOVE };
  /** Speed multiplier from auras (Sprint, stealth). */
  speedMultiplier: () => number = () => 1;
  immobilized = false;
  obstacles: { x: number; z: number; r: number }[] = [];
  /** How far from the center you can go (the fence; a place of your own is bigger). */
  arenaRadius = ARENA_RADIUS;
  /** The floor under (x, z) for someone at height y: flat at 0 in the yard; a place of your own has its own floors. */
  ground: (x: number, z: number, y: number) => number = () => 0;
  /** Whether a step is free: a place of your own has walls, and edges where its floors end. */
  canStep: (x: number, z: number, y: number, toX: number, toZ: number) => boolean = () => true;
  /** How far a line from your head runs before it meets something, up to `far`. */
  clearance: (from: THREE.Vector3, dir: THREE.Vector3, far: number) => number = (_from, _dir, far) => far;
  /** The floor under you, updated every frame. */
  private floor = 0;
  /** Thrown by a blow (Tail Sweep): a velocity that dies down. */
  private thrown = { x: 0, z: 0, left: 0 };
  /** Running in terror (Bellowing Roar): seconds left, and where to. */
  private fear = { left: 0, dir: 0, turnIn: 0 };
  /** A click or tap that did not drag; button 0 left, 2 right. */
  onClick: (clientX: number, clientY: number, button: number) => void = () => {};
  /** A turn of the wheel bound to an action button: true if it was used, and then the camera does not zoom. */
  wheelAction: (e: WheelEvent) => boolean = () => false;
  /** Keys that the UI is using right now (e.g. while rebinding). */
  paused = false;

  constructor(private canvas: HTMLCanvasElement, private camera: THREE.PerspectiveCamera) {
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('pointercancel', (e) => this.up(e));
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.wheelAction(e)) return;
      this.camDist = THREE.MathUtils.clamp(this.camDist * Math.exp(e.deltaY * 0.0012), 1.6, 22);
    }, { passive: false });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.lmb = this.rmb = this.pressed = false; });
  }

  /** Called by the key dispatcher for every keydown that is not an ability. */
  keyDown(code: string): void { if (!this.paused) this.keys.add(code); }
  isMovementKey(code: string): boolean {
    return Object.values(this.bindings).includes(code) || code === 'Space';
  }
  jump(): void {
    if (this.immobilized) return;
    if (this.y <= this.floor + 0.02 && this.vy <= 0) this.vy = JUMP_SPEED;
  }
  setJoystick(x: number, y: number): void { this.joy.x = x; this.joy.y = y; }

  /** The mouse press began on the scene; one that began on the HUD (a button being dragged) is not the camera's. */
  private pressed = false;

  private down(e: PointerEvent): void {
    this.canvas.setPointerCapture(e.pointerId);
    this.dragged = 0;
    if (e.pointerType === 'touch') {
      this.touchSteer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      return;
    }
    this.pressed = true;
    this.chord = false;
    this.syncButtons(e);
  }

  /**
   * The mouse buttons held right now. A second button pressed while the first
   * is down fires no pointerdown, only a pointermove with new `buttons`, so
   * every mouse event reads the whole set.
   */
  private syncButtons(e: PointerEvent): void {
    const lmb = (e.buttons & 1) !== 0;
    const rmb = (e.buttons & 2) !== 0;
    if (rmb && !this.rmb) {
      // The character snaps to where the camera looks.
      this.facing += this.camYaw;
      this.camYaw = 0;
    }
    this.lmb = lmb;
    this.rmb = rmb;
    if (lmb && rmb) this.chord = true;
  }

  private move(e: PointerEvent): void {
    const k = 0.006;
    if (e.pointerType === 'touch') {
      if (!this.touchSteer || this.touchSteer.id !== e.pointerId) return;
      const dx = e.clientX - this.touchSteer.x, dy = e.clientY - this.touchSteer.y;
      this.touchSteer.x = e.clientX; this.touchSteer.y = e.clientY;
      this.dragged += Math.abs(dx) + Math.abs(dy);
      this.facing -= dx * k;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * k, -0.3, 1.35);
      return;
    }
    if (!this.pressed) return;
    this.syncButtons(e);
    if (!this.lmb && !this.rmb) return;
    this.dragged += Math.abs(e.movementX) + Math.abs(e.movementY);
    if (this.rmb) this.facing -= e.movementX * k;
    else this.camYaw -= e.movementX * k;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * k, -0.3, 1.35);
  }

  private up(e: PointerEvent): void {
    if (e.pointerType !== 'touch' && !this.pressed) return;
    if (this.dragged < 6 && !this.chord) this.onClick(e.clientX, e.clientY, e.pointerType === 'touch' ? 0 : e.button);
    if (e.pointerType === 'touch') { this.touchSteer = null; return; }
    this.pressed = false;
    this.syncButtons(e);
  }

  /** Start a new encounter at its intended zoom, still respecting wall clearance. */
  snapZoom(): void { this.camRoom = this.camDist; }

  resetMotion(): void {
    this.thrown.left = this.fear.left = this.vy = 0;
    this.immobilized = false;
  }

  /** A blow throws you this far (meters) over half a second. */
  throw(dx: number, dz: number): void {
    this.thrown = { x: dx * 4, z: dz * 4, left: 0.5 };
  }

  /** You flee in terror for this long: no control, a new direction every second or so. */
  flee(seconds: number): void {
    this.fear = { left: seconds, dir: Math.random() * Math.PI * 2, turnIn: 0.8 + Math.random() * 0.6 };
  }

  update(dt: number): MoveState {
    const b = this.bindings;
    const fleeing = this.fear.left > 0;
    const on = (code: string) => !fleeing && this.keys.has(code);
    let fwd = 0, strafe = 0, turn = 0;
    if (on(b.forward) || (this.lmb && this.rmb)) fwd += 1;
    if (on(b.back)) fwd -= 1;
    if (on(b.strafeLeft)) strafe += 1;
    if (on(b.strafeRight)) strafe -= 1;
    // With the right button held, the turn keys strafe.
    if (on(b.turnLeft)) { if (this.rmb) strafe += 1; else turn += 1; }
    if (on(b.turnRight)) { if (this.rmb) strafe -= 1; else turn -= 1; }
    if (!fleeing) {
      fwd += -this.joy.y;
      strafe += -this.joy.x;
    }
    fwd = THREE.MathUtils.clamp(fwd, -1, 1);
    strafe = THREE.MathUtils.clamp(strafe, -1, 1);
    if (on('Space')) this.jump();
    if (fleeing) {
      // Terror: running forward, turning to a new way now and then.
      this.fear.left -= dt;
      this.fear.turnIn -= dt;
      if (this.fear.turnIn <= 0) { this.fear.dir += (Math.random() - 0.5) * 2.4; this.fear.turnIn = 0.8 + Math.random() * 0.6; }
      // Back toward the middle when near the edge.
      if (Math.hypot(this.x, this.z) > this.arenaRadius * 0.8) this.fear.dir = Math.atan2(-this.x, -this.z);
      this.facing = this.fear.dir;
      fwd = 1;
    }

    if (this.immobilized) fwd = strafe = turn = 0;
    this.facing += turn * TURN * dt;
    const fromX = this.x, fromZ = this.z;
    const moving = Math.hypot(fwd, strafe) > 0.05;
    // While moving, the camera swings back behind the character.
    if (moving && !this.lmb) this.camYaw *= Math.max(0, 1 - dt * 2.5);

    let speed = 0;
    let bodyYaw = 0;
    if (moving) {
      const backwards = fwd < -0.05;
      const base = backwards ? BACKPEDAL : RUN;
      speed = base * this.speedMultiplier() * Math.min(1, Math.hypot(fwd, strafe));
      // Movement direction in the character's frame (left = +X when facing +Z).
      const len = Math.hypot(fwd, strafe);
      const dirF = fwd / len, dirS = strafe / len;
      const sinF = Math.sin(this.facing), cosF = Math.cos(this.facing);
      // forward = (sin, cos); left = (cos, -sin)
      const vx = (sinF * dirF + cosF * dirS) * speed;
      const vz = (cosF * dirF - sinF * dirS) * speed;
      this.x += vx * dt;
      this.z += vz * dt;
      bodyYaw = backwards ? Math.atan2(-dirS, -dirF) : Math.atan2(dirS, dirF);
      bodyYaw = THREE.MathUtils.clamp(bodyYaw, -1.3, 1.3);
    }
    if (this.thrown.left > 0) {
      const k = Math.min(dt, this.thrown.left);
      this.x += this.thrown.x * k;
      this.z += this.thrown.z * k;
      this.thrown.left -= dt;
      // It slows as it goes: a throw, not a slide.
      this.thrown.x *= Math.max(0, 1 - dt * 3);
      this.thrown.z *= Math.max(0, 1 - dt * 3);
    }
    // Stay inside the fence and out of the dummies.
    const r = Math.hypot(this.x, this.z);
    if (r > this.arenaRadius) { this.x *= this.arenaRadius / r; this.z *= this.arenaRadius / r; }
    for (const o of this.obstacles) {
      const dx = this.x - o.x, dz = this.z - o.z;
      const d = Math.hypot(dx, dz), min = o.r + PLAYER_RADIUS;
      if (d < min && d > 1e-4) { this.x = o.x + (dx / d) * min; this.z = o.z + (dz / d) * min; }
    }
    this.stopAtWalls(fromX, fromZ);
    // Jump and fall; on the ground, follow it up steps and down slopes (a drop of more than a step is a fall).
    this.floor = this.ground(this.x, this.z, this.y);
    const grounded = this.vy <= 0 && this.y - this.floor < 0.35;
    if (grounded) {
      this.y = this.floor;
      this.vy = 0;
    } else {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= this.floor) { this.y = this.floor; this.vy = 0; }
    }

    this.placeCamera(dt);
    return { moving, backwards: fwd < -0.05, speed, airborne: this.y > this.floor + 0.02, bodyYaw };
  }

  /** A wall or an edge stops the step; along a wall it slides. */
  private stopAtWalls(fromX: number, fromZ: number): void {
    const { x, y, z } = this;
    if (this.canStep(fromX, fromZ, y, x, z)) return;
    if (this.canStep(fromX, fromZ, y, x, fromZ)) this.z = fromZ;
    else if (this.canStep(fromX, fromZ, y, fromX, z)) this.x = fromX;
    else { this.x = fromX; this.z = fromZ; }
  }

  private placeCamera(dt: number): void {
    const yaw = this.facing + this.camYaw;
    const target = new THREE.Vector3(this.x, this.y + 1.55, this.z);
    const horiz = Math.cos(this.camPitch) * this.camDist;
    const back = new THREE.Vector3(
      target.x - Math.sin(yaw) * horiz,
      Math.max(this.floor + 0.3, target.y + Math.sin(this.camPitch) * this.camDist),
      target.z - Math.cos(yaw) * horiz,
    ).sub(target);
    const far = back.length();
    back.normalize();
    const free = this.clearance(target, back, far);
    const room = free < far ? free - CAMERA_MARGIN : far;
    // In front of a wall at once, and easing back out so a passing pillar does not make it jump.
    this.camRoom = room < this.camRoom ? room : Math.min(room, this.camRoom + dt * 12);
    this.camera.position.copy(target).addScaledVector(back, Math.max(CAMERA_CLOSEST, this.camRoom));
    this.camera.lookAt(target);
  }
}

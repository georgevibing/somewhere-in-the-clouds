import { Box3, MathUtils, Vector3 } from 'three/webgpu';
import type { Input } from '../../core/input';
import type { StartRequest } from '../../core/sections';
import { TOUR } from './tour';

export const DOCK = new Vector3(165, -130, -909);
export const TUNING = { cruise: 33, boost: 28, turn: 1.04, pitch: 0.68, thrust: 1.4, radius: 2.4 };
export interface Obstacle {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}
export interface Body {
  center: Vector3;
  radius: number;
}
export const bearing = (dx: number, dz: number) => Math.atan2(dx, -dz);
export const wrap = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
const { damp, clamp } = MathUtils;
const tmp = new Vector3();
/** East, up, south. Positive bearing turns clockwise from north. */
export class Player {
  readonly pos = new Vector3();
  readonly previous = new Vector3();
  readonly velocity = new Vector3();
  readonly boxes: Box3[];
  readonly forward = new Vector3();
  heading = 0;
  pitch = 0;
  bank = 0;
  speed = 0;
  throttle = 0;
  health = 1;
  steam = 1;
  boosting = false;
  active = false;
  assist = false;
  docked = false;
  cleared = false;
  impact = 0;
  contactHeading = 0;
  cloud = 0;
  repair = 0;
  elapsed = 0;
  steerX = 0;
  steerY = 0;
  turnRate = 0;
  outside = false;
  private waypoint = -1;
  launching = false;
  private firstSection = false;
  private cooling = false;
  private respawn = new Vector3();
  private safeHeading = 0;
  private safeTime = 0;
  private recovery = 0;
  constructor(
    boxes: Obstacle[] = [],
    private bodies: Body[] = [],
    private tuning = TUNING,
  ) {
    this.boxes = boxes.map((b) =>
      new Box3()
        .setFromCenterAndSize(new Vector3(b.x, b.y, b.z), new Vector3(b.w, b.h, b.d))
        .expandByScalar(tuning.radius),
    );
  }
  get x() {
    return this.pos.x;
  }
  get distance() {
    return this.pos.distanceTo(DOCK);
  }
  get canTour() {
    return this.firstSection && this.elapsed === 0;
  }
  get touring() {
    return this.waypoint >= 0;
  }
  get destination() {
    return TOUR[this.waypoint]?.position ?? DOCK;
  }
  get leg() {
    return TOUR[this.waypoint]?.label ?? 'Dock at Brasswick';
  }
  private cancelAssist() {
    this.assist = false;
    this.waypoint = -1;
  }
  placeAt(s: StartRequest) {
    this.firstSection = s.completed.length === 0;
    this.pos.set(Number(s.x), Number(s.y), Number(s.z));
    this.heading = Number(s.heading);
    this.previous.copy(this.pos);
    this.respawn.copy(this.pos);
    this.safeHeading = this.heading;
  }
  step(dt: number, input: Input, t: number, sensitivity = 1) {
    const steer = clamp(input.axis('move_left', 'move_right') + this.steerX, -1, 1);
    const climb = clamp(input.axis('move_down', 'move_up') + this.steerY, -1, 1);
    const thrust = input.axis('slow', 'accelerate');
    const guide = input.justPressed('interact');
    if (input.justPressed('tour') && this.canTour) {
      this.waypoint = 0;
      this.assist = true;
    }
    if (guide && !this.cleared) {
      if (this.assist) this.cancelAssist();
      else if (!this.docked) this.assist = true;
    }
    if (steer || climb || thrust || input.isDown('boost')) this.cancelAssist();
    this.previous.copy(this.pos);
    this.impact = Math.max(0, this.impact - dt * 1.6);
    this.repair = Math.max(0, this.repair - dt);
    if (this.recovery > 0) {
      this.recovery -= dt;
      if (this.recovery <= 0) {
        this.pos.copy(this.respawn);
        this.previous.copy(this.pos);
        this.heading = this.safeHeading;
        this.velocity.setScalar(0);
        this.speed = this.bank = this.pitch = this.turnRate = 0;
        this.health = 1;
        this.active = false;
        this.elapsed = 1.65;
        this.cancelAssist();
      }
      return;
    }
    if (!this.active) {
      const requested = this.assist || thrust > 0 || steer || climb || input.isDown('boost');
      if (this.docked) {
        // Turn on the mooring before releasing, even for an immediate tap on launch.
        if (requested) this.launching = true;
        if (!this.launching) return;
        const angle = wrap(Math.PI - this.heading);
        this.heading = wrap(this.heading + clamp(angle, -1.9 * dt, 1.9 * dt));
        this.pitch = damp(this.pitch, 0.08, 4, dt);
        this.bank = this.turnRate = 0;
        if (Math.abs(angle) > 0.04) return;
        this.launching = false;
      } else if (!requested) return;
      this.active = true;
      this.docked = false;
      this.throttle = 0.68;
    }
    this.elapsed += dt;
    const { pos, tuning } = this;
    const next = TOUR[this.waypoint];
    if (next && pos.distanceToSquared(next.position) < next.radius ** 2) this.waypoint++;
    const destination = this.destination;
    const dist = pos.distanceTo(destination);
    const dx = destination.x - pos.x,
      dz = destination.z - pos.z;
    const away = Math.hypot(pos.x, pos.z + 600);
    this.outside = away > 2500 || pos.y > 540 || pos.y < -540;
    const back = away > 2700;
    const course = back ? bearing(-pos.x, -600 - pos.z) : bearing(dx, dz);
    const delta = wrap(course - this.heading);
    const auto = back || this.assist;
    const turn = auto ? clamp(delta * 2.7, -1, 1) : steer * sensitivity;
    this.turnRate = damp(this.turnRate, turn * tuning.turn, 6.8, dt);
    this.heading = wrap(this.heading + dt * this.turnRate);
    this.bank = damp(this.bank, -this.turnRate * 0.8, 4.7, dt);
    let target = climb * sensitivity * tuning.pitch;
    if (this.assist)
      target = clamp(Math.atan2(destination.y - pos.y, Math.hypot(dx, dz)), -0.75, 0.75);
    if (Math.abs(pos.y) > 570) target = -Math.sign(pos.y) * 0.6;
    this.pitch = damp(this.pitch, target, 3.8, dt);
    if (input.justPressed('repair') && this.repair === 0 && this.health < 1) {
      this.health = Math.min(1, this.health + 0.45);
      this.repair = 12;
    }
    if (this.assist)
      this.throttle =
        (destination === DOCK ? Math.min(0.91, Math.max(0.18, dist / 160)) : 0.91) *
        (Math.abs(delta) > 0.88 ? 0.27 : 1);
    else this.throttle = clamp(this.throttle + thrust * dt * 0.61, 0.07, 1);
    this.boosting = !this.cooling && input.isDown('boost') && this.steam > 0;
    this.steam = clamp(this.steam + dt * (this.boosting ? -0.19 : 0.079), 0, 1);
    if (this.steam <= 0) this.cooling = true;
    if (this.steam > 0.25) this.cooling = false;
    const desired =
      (tuning.cruise * this.throttle + (this.boosting ? tuning.boost : 0)) *
      (0.67 + 0.33 * this.health);
    this.speed = damp(this.speed, desired, tuning.thrust, dt);
    this.forward.set(
      Math.sin(this.heading) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.heading) * Math.cos(this.pitch),
    );
    this.velocity.lerp(tmp.copy(this.forward).multiplyScalar(this.speed), 1 - Math.exp(-dt * 5.7));
    this.velocity.x += Math.sin(t * 0.73) * dt * 1.8;
    this.velocity.y += Math.sin(t * 7.7) * dt * this.cloud * 8;
    // Substeps are bounded by proxy inflation, even for the thinnest bridge.
    const n = Math.max(1, Math.ceil((this.velocity.length() * dt) / tuning.radius));
    for (let i = 0; i < n; i++) {
      pos.addScaledVector(this.velocity, dt / n);
      if (this.collides(pos)) {
        pos.copy(this.previous);
        if (this.impact === 0)
          this.health = Math.max(0, this.health - Math.min(0.62, 0.07 + this.speed * 0.011));
        this.contactHeading = this.heading;
        this.impact = 1;
        this.cancelAssist();
        this.speed *= 0.23;
        this.throttle = 0.16;
        this.velocity.multiplyScalar(-0.65);
        this.heading = wrap(this.heading + Math.PI * 0.79);
        if (this.health === 0) this.recovery = 1.1;
        break;
      }
    }
    if (!this.impact && t - this.safeTime > 3 && this.speed > 8) {
      this.safeTime = t;
      this.respawn.copy(this.previous);
      this.safeHeading = this.heading;
    }
    if (destination === DOCK && this.distance < 8 && this.speed < 15 && !this.cleared) {
      this.cancelAssist();
      this.docked = true;
      this.cleared = true;
      this.active = this.boosting = false;
      this.velocity.setScalar(0);
      this.speed = this.throttle = 0;
    }
  }
  collides(v: Vector3) {
    for (const box of this.boxes) if (box.containsPoint(v)) return true;
    for (const body of this.bodies)
      if (body.center.distanceToSquared(v) < (body.radius + this.tuning.radius) ** 2) return true;
    return false;
  }
}

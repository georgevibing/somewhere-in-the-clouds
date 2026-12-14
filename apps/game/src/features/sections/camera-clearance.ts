import { Box3, MathUtils, Ray, Sphere, Vector3 } from 'three/webgpu';
import type { Body, Obstacle } from '../player/player';

// Covers the corners of the 0.16 m near plane even at boosted wide FOV
// on an ultrawide screen. The pilot's 2.4 m margin is too large here.
const PADDING = 0.65;
const COMFORT = 9;
const HOLD = 0.075;
const GAP = 0.025;
const LOOKAHEAD = 24; // 400 ms at the fixed 60 Hz simulation rate.
const SLIDE_RATE = 3.8; // rad/s at a tight corner
const EXTENSION_SPEED = 18; // m/s when leaving a slide
type MovingHull = { body: Body; previous: Vector3; delta: Vector3 };

/** Sweep a padded arm from the courier to the camera. All points are in world space. */
export class CameraClearance {
  private readonly bounds: Box3[];
  private readonly traffic: MovingHull[];
  private readonly nearby: Box3[] = [];
  private readonly crossing: MovingHull[] = [];
  private readonly area = new Box3();
  private readonly ray = new Ray();
  private readonly sphere = new Sphere();
  private readonly hit = new Vector3();
  private readonly arm = new Vector3();
  private readonly axis = new Vector3();
  private readonly candidate = new Vector3();
  private readonly lastFocus = new Vector3();
  private readonly lastArm = new Vector3();
  private readonly placed = new Vector3();
  private readonly futureFocus = new Vector3();
  private readonly futureArm = new Vector3();
  private readonly travel = new Vector3();
  private readonly swing = new Vector3();
  private tracking = false;
  private sliding = false;
  private range = Infinity;
  private velocity = 0;
  private hold = 0;
  private slide = -1;

  constructor(boxes: readonly Obstacle[], traffic: readonly Body[] = []) {
    this.bounds = boxes.map(({ x, y, z, w, h, d }) =>
      new Box3()
        .setFromCenterAndSize(new Vector3(x, y, z), new Vector3(w, h, d))
        .expandByScalar(PADDING),
    );
    this.traffic = traffic.map((body) => ({
      body,
      previous: body.center.clone(),
      delta: new Vector3(),
    }));
  }

  reset() {
    this.range = Infinity;
    this.velocity = this.hold = 0;
    this.tracking = false;
    this.sliding = false;
    this.placed.setScalar(0);
    this.slide = -1;
  }

  private gather(focus: Vector3, length: number, step: boolean) {
    // Swing cannot extend the arm. Allow up to one metre of travel per
    // tick for both the pilot and a passing airship. Open sky costs one scan.
    const reach = length + (step ? LOOKAHEAD : 0);
    this.area.min.copy(focus).addScalar(-reach);
    this.area.max.copy(focus).addScalar(reach);
    this.nearby.length = this.crossing.length = 0;
    for (const box of this.bounds) if (this.area.intersectsBox(box)) this.nearby.push(box);
    for (const hull of this.traffic) {
      const { center, radius } = hull.body;
      if (step) {
        if (this.tracking) hull.delta.subVectors(center, hull.previous).clampLength(0, 1);
        else hull.delta.setScalar(0);
        hull.previous.copy(center);
      }
      if (center.distanceToSquared(focus) <= (reach + radius + PADDING + LOOKAHEAD) ** 2)
        this.crossing.push(hull);
    }
  }

  private available(focus: Vector3, arm: Vector3, length: number, lead = 0) {
    const { ray, hit, sphere } = this;
    ray.origin.copy(focus);
    ray.direction.copy(arm).divideScalar(length);
    let nearest = length * length;
    // A ray starting inside a proxy returns its exit. Never pull the lens
    // back inside that volume if the wreck has already crossed its surface.
    for (const box of this.nearby) {
      if (ray.intersectBox(box, hit) && !box.containsPoint(focus))
        nearest = Math.min(nearest, hit.distanceToSquared(focus));
    }
    for (const { body, delta } of this.crossing) {
      sphere.center.copy(body.center).addScaledVector(delta, lead);
      const gap = sphere.center.distanceToSquared(focus);
      const r = body.radius + PADDING;
      if (gap > (length + r) ** 2 || gap <= r * r) continue;
      sphere.radius = r;
      if (ray.intersectSphere(sphere, hit))
        nearest = Math.min(nearest, hit.distanceToSquared(focus));
    }
    return nearest < length * length ? Math.max(0, Math.sqrt(nearest) - GAP) : length;
  }

  private predict(focus: Vector3, length: number, limit: number) {
    if (!this.nearby.length && !this.crossing.length) return limit;
    // Extend the *unobstructed* trajectory. Feeding the corrected eye back
    // into the prediction would amplify the zoom as we rounded a corner.
    this.travel.subVectors(focus, this.lastFocus);
    this.swing.subVectors(this.arm, this.lastArm);
    // Discontinuous poses do not contain a useful velocity estimate.
    if (this.travel.lengthSq() > 2.25 || this.swing.lengthSq() > 2.25) return limit;
    this.travel.clampLength(0, 1);
    this.swing.clampLength(0, 1);
    for (let i = 1; i < LOOKAHEAD; i++) {
      const future = this.futureFocus.copy(focus).addScaledVector(this.travel, i);
      const arm = this.futureArm.copy(this.arm).addScaledVector(this.swing, i).setLength(length);
      const distance = this.available(future, arm, length, i);
      if (distance < length) {
        // A tight corner requires extra time to lift out of the tail's path.
        const margin = Math.max(0, COMFORT - distance) * 1.5;
        limit = Math.min(
          limit,
          MathUtils.lerp(distance, length, MathUtils.smoothstep(i, margin, LOOKAHEAD)),
        );
      }
    }
    return limit;
  }

  /** Resolve the simulation eye in place. Retract immediately and release only after a clear interval. */
  solve(focus: Vector3, eye: Vector3, dt: number) {
    const length = this.arm.subVectors(eye, focus).length();
    if (!length) return;
    this.gather(focus, length, true);
    let limit = this.available(focus, this.arm, length);
    if (this.tracking && dt > 0) limit = this.predict(focus, length, limit);
    this.lastFocus.copy(focus);
    this.lastArm.copy(this.arm);
    this.tracking = true;
    if (limit < length && limit <= this.range) {
      this.range = limit;
      this.velocity = 0;
      this.hold = HOLD;
    } else if (this.range < length) {
      this.hold = Math.max(0, this.hold - dt);
      if (!this.hold) {
        // Critically damped extension starts gently even after a deep retraction.
        const decay = Math.exp(-8 * dt);
        const gap = length - this.range;
        const impulse = (this.velocity - 8 * gap) * dt;
        this.range = Math.min(limit, length + (impulse - gap) * decay);
        this.velocity = (this.velocity - 8 * impulse) * decay;
      }
    }
    if (this.range >= length || (limit === length && length - this.range < 0.001)) {
      this.range = Infinity;
      this.velocity = this.hold = 0;
      this.slide = -1;
    } else {
      this.slide = this.place(focus, eye, length, this.range);
    }
    // Two valid alternatives can be on opposite sides of the tail under
    // a low ceiling. Travel between them and recheck the intermediate arm.
    // An emergency pull-in still takes precedence over smooth movement.
    this.arm.subVectors(eye, focus);
    if (dt && this.placed.lengthSq() && (this.sliding || this.range < COMFORT)) {
      const step = SLIDE_RATE * dt;
      const redirect = this.placed.angleTo(this.arm) > step;
      const reach = this.placed.length() + EXTENSION_SPEED * dt;
      this.sliding = redirect || this.arm.lengthSq() > reach * reach;
      if (this.sliding) {
        const n = Math.min(this.arm.length(), reach);
        if (redirect) {
          this.axis.crossVectors(this.placed, this.arm).normalize();
          this.arm.copy(this.placed).applyAxisAngle(this.axis, step).setLength(n);
          this.arm.setLength(this.available(focus, this.arm, n));
        } else this.arm.setLength(n);
        eye.copy(focus).add(this.arm);
      }
    }
    this.placed.copy(this.arm);
  }

  /** Even a lerp between two safe eyes can cut a corner. Never advance history on render frames. */
  clip(focus: Vector3, eye: Vector3, alpha = 1) {
    const length = this.arm.subVectors(eye, focus).length();
    if (!length) return;
    this.gather(focus, length, false);
    // Sample hulls between the same two simulation ticks as the rendered traffic.
    const limit = this.available(focus, this.arm, length, alpha - 1);
    if (limit < length) eye.copy(focus).addScaledVector(this.arm, limit / length);
  }

  private place(focus: Vector3, eye: Vector3, length: number, distance: number) {
    const { arm, axis, candidate } = this;
    arm.divideScalar(length);
    eye.copy(focus).addScaledVector(arm, distance);
    if (distance >= COMFORT) return -1;

    // A straight pull-in can put the eye in the tail. Slide the contact
    // point along a wall or under a ceiling. Grow the correction from zero
    // with zero initial slope, keeping the arm outside the swept wings.
    const target = Math.min(length, distance + (COMFORT - distance) ** 2 / COMFORT);
    let best = distance;
    let selected = -1;
    for (let i = 0; i < 5; i++) {
      if (i === 0) axis.set(0, 1, 0);
      if (i === 1) axis.set(arm.x, 0, arm.z).normalize();
      if (i === 2) axis.set(arm.z, 0, -arm.x).normalize();
      if (i === 3) axis.negate();
      if (i === 4) axis.set(0, -1, 0);
      const along = arm.dot(axis) * distance;
      // Retain a viable slide as the boom crosses the horizon. Flipping
      // from above the tail to below it on a tiny pitch change is jarring.
      if ((along < -0.001 && i !== this.slide) || !axis.lengthSq()) continue;
      const extra = Math.sqrt(target * target - distance * distance + along * along) - along;
      candidate.copy(arm).multiplyScalar(distance).addScaledVector(axis, extra);
      const clear = this.available(focus, candidate, target);
      // Favour a small lift and the previous side to avoid swapping
      // shoulders every tick at a corner. Never trade away clearance.
      const score =
        clear - (clear - distance) * (i === this.slide ? 0 : i === 0 || i === 4 ? 0.02 : 0.07);
      if (score <= best || clear <= distance) continue;
      selected = i;
      best = score;
      eye.copy(focus).addScaledVector(candidate, clear / target);
    }
    return selected;
  }
}

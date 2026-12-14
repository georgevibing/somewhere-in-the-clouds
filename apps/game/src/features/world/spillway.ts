import { BufferGeometry, Float32BufferAttribute, MathUtils } from 'three/webgpu';
import { bankX, lipZ, STONES } from './river';

const { smoothstep, lerp } = MathUtils;
const { sin, cos, exp } = Math;
const SPEED = 10.4;

// The fall is parameterised by seconds since leaving the rock. Texture features
// travel equal intervals in time, so they stretch out as gravity pulls them down.
export function throwDistance(t: number) {
  return SPEED * (2.1 * (1 - exp(-t / 2.45)) + t / 7);
}

function rapids(x: number, z: number) {
  const edge = Math.min(x - bankX(-1, z), bankX(1, z) - x, z + 52);
  const spring = 1 - smoothstep(Math.hypot((x + 1.6) * 0.68, z + 49.6), 1.32, 6.24);
  let churn = Math.max(spring * 1.21, 1 - smoothstep(edge, -0.5, 3.4));
  let lift = 1.12 * spring,
    deflection = -(x + 1.6) * spring * 0.46;
  for (const rock of STONES) {
    const dx = (x - rock.x) / rock.rx;
    const dz = (z - rock.z) / rock.rz;
    const r = Math.hypot(dx, dz);
    // Bow wave upstream, a pair of receding wakes trailing the shoulders.
    const bow = 1 - smoothstep(r, 1, 1.94);
    const wake =
      smoothstep(dz, -0.8, 0.6) *
      (1 - smoothstep(dz, 1, 6.5)) *
      (1 - smoothstep(Math.abs(Math.abs(dx) - 0.9 - dz * 0.14), 0.06, 0.92));
    churn = Math.max(churn, bow, wake * 0.88);
    lift += 0.36 * bow * (1 - smoothstep(dz, -0.5, 0.65)) + 0.22 * wake;
    // Bend streamlines around the obstruction without moving the banks.
    deflection -= rock.rx * dx * (1 - smoothstep(r, 0.48, 3.1)) * 0.73;
  }
  return { churn, lift, deflection };
}

// Main flow is a flattened, round-edged tube. Its underside turns with the
// tangent of the arc, which also gives each outlying tongue a solid profile.
export function spillway(random: () => number) {
  const positions: number[] = [],
    coords: number[] = [],
    masks: number[] = [],
    indices: number[] = [];
  function joinRings(first: number, columns: number, row: number) {
    if (!row) return;
    for (let i = 0; i < columns; i++) {
      const a = first + i,
        b = first + ((i + 1) % columns);
      indices.push(a - columns, a, b - columns, b - columns, a, b);
    }
  }

  const runs = 58,
    bends = 70,
    width = 25.2;
  for (let j = -runs; j <= bends; j++) {
    const first = positions.length / 3;
    const z = Math.min(0, (j * 56) / runs);
    const t = Math.max(j, 0) * 0.086;
    const time = z / SPEED + t;
    const west = bankX(-1, z) - 2,
      east = bankX(1, z) + 2;
    const rim = smoothstep(z, -18, 0),
      drop = smoothstep(t, 0, 1.9);
    const theta = Math.atan2(9.81 * t, SPEED * (0.86 * exp(-t / 2.45) + 1 / 7));
    const advance = throwDistance(t);
    const out = 1 - smoothstep(time, -1.7, -0.05);
    function vertex(u: number, side: number, depth: number) {
      const lane = u * width;
      const split = sin(lane * 0.49 + 0.55 * sin(lane * 0.22)) + 0.46 * sin(lane * 1.29 - 0.8);
      const edge = Math.abs(u) ** 5;
      const x = lerp(west, east, (u + 1) * 0.5) + side;
      const along = z + lipZ(lane) * rim;
      const current = out ? rapids(x, along) : { lift: 0, deflection: 0, churn: 0 };
      const fold = sin(lane * 0.69 + 0.81 * t) * 0.49 + 0.27 * cos(lane * 1.51 - t * 1.8);
      const thickness = (3.4 + 0.38 * split - 0.95 * drop - 1.34 * rim * edge) * depth;
      const shade = Math.min(1, 0.52 + 0.29 * split + 0.24 * fold);
      positions.push(
        x -
          u ** 3 * (2.2 * rim + 5.2 * drop) +
          t * (0.3 + 0.23 * sin(lane * 0.21 + t)) +
          edge * drop * sin(3 * t + u * 4.7) * 1.1,
        -4.905 * t * t -
          cos(theta) * thickness -
          3.2 * smoothstep(-z, 51, 56) +
          current.lift * out +
          (0.17 * sin(x * 0.38 + z * 0.42) + 0.09 * cos(x * 0.76 - z * 0.68)) * out +
          rim * (0.39 * split + 0.3 * fold - 0.43 * edge),
        along + advance * (1 + 0.081 * split + 0.071 * fold - 0.31 * edge) - sin(theta) * thickness,
      );
      coords.push(
        lane + current.deflection * out + 0.55 * side,
        time * (1 - z * 0.009) + 0.062 * split * rim + 0.05 * sin(x * 0.57 + z * 0.34),
      );
      masks.push(current.churn * out, shade, depth, 0);
    }
    for (let i = 0; i <= 112; i++) vertex(i / 56 - 1, 0, 0);
    for (let i = 1; i < 6; i++)
      vertex(1, 1.15 * sin((i * Math.PI) / 6), 0.5 - 0.5 * cos((i * Math.PI) / 6));
    for (let i = 0; i <= 48; i++) vertex(1 - i / 24, 0, 1);
    for (let i = 5; i > 0; i--)
      vertex(-1, -1.15 * sin((i * Math.PI) / 6), 0.5 - 0.5 * cos((i * Math.PI) / 6));
    joinRings(first, positions.length / 3 - first, j + runs);
  }

  // A fast, broken outside layer peels away from the darker core. Sink its
  // roots into the river and close the tips before they dissolve in spray.
  const coreCount = indices.length;
  function tongue(x: number, radius: number, fan: number, reach: number, lifespan: number) {
    const phase = random() * 6.28,
      speed = 0.91 + 0.19 * random();
    const rows = Math.ceil((lifespan + 0.58) * 17),
      count = radius > 1 ? 10 : 6;
    for (let j = 0; j <= rows; j++) {
      const first = positions.length / 3;
      const time = ((lifespan + 0.58) * j) / rows - 0.58,
        t = Math.max(0, time);
      const emerge = smoothstep(time, -0.42, 0.73);
      const spread = smoothstep(t, 0, 2.4);
      const gain = (1 - smoothstep(t, lifespan * 0.35, lifespan)) ** 0.69;
      const theta = Math.atan2(9.81 * t, SPEED * (0.86 * exp(-t / 2.45) + 1 / 7));
      const size =
        radius * gain * (0.82 + 0.19 * cos(4.5 * t + phase) + 0.16 * sin(t * 7.7 + phase));
      const cx =
        x + fan * (0.43 * t + 0.45 * spread) + (0.49 * sin(1.7 * t + phase) + 0.33 * t) * spread;
      const cy =
        -4.905 * t * t - (1 - emerge) * (1.24 + 0.43 * radius) + 0.36 * sin(phase) + 0.44 * emerge;
      const cz =
        lipZ(x) +
        Math.min(0, time) * SPEED +
        throwDistance(t) * reach +
        spread * sin(2.5 * t + phase) * 0.67;
      for (let i = 0; i < count; i++) {
        const a = (i * Math.PI * 2) / count;
        const across = size * sin(a),
          lift = Math.min(1.14, size * 0.86) * cos(a);
        positions.push(cx + across, cy + lift * cos(theta), cz + lift * sin(theta));
        coords.push(x + across + phase * 5, time * speed + 0.13 * sin(phase));
        masks.push(1 - gain, 0.57 + 0.36 * cos(a), 0.32 - 0.32 * cos(a), 1);
      }
      joinRings(first, count, j);
    }
  }
  for (const sign of [-1, 1]) {
    tongue(sign * 20.8, 2.33, sign * 0.58, 0.76, 4.62);
    tongue(sign * 22.2, 0.86, sign * 1.94, 0.55 + random() * 0.13, 2.37 + sign * 0.25);
    tongue(sign * 18.6, 1.38, sign * 2.35, 0.93, 2.55);
    for (let i = 0; i < 11; i++)
      tongue(
        sign * (18 + random() * 4.6),
        0.14 + random() ** 2 * 0.55,
        sign * (1.1 + random() * 3.4),
        0.48 + random() * 0.64,
        0.89 + random() * 1.91,
      );
  }
  for (let i = 0; i < 21; i++)
    tongue(
      random() * 36 - 18,
      0.22 + random() ** 2 * 1.65,
      (random() - 0.5) * 1.56,
      0.94 + random() * 0.36,
      1.9 + random() * 3.6,
    );

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(coords, 2));
  geometry.setAttribute('water', new Float32BufferAttribute(masks, 4));
  geometry.setIndex(indices);
  geometry.addGroup(0, coreCount, 0);
  geometry.addGroup(coreCount, indices.length - coreCount, 1);
  geometry.computeVertexNormals();
  return geometry;
}

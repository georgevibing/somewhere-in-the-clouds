import { type PerspectiveCamera, Vector3 } from 'three/webgpu';
import type { Player } from '../features/player/player';

type Point = [number, number, number];
// Each row specifies world-space eye and subject with no scene substitutions.
const frames: Record<string, [Point, Point, number]> = {
  lateral: [[8, 1, 1], [-1, -1.7, -13], 49],
  reverse: [[20, 7, -66], [9, -4, 0], 46],
  aircraft: [[3.9, 0.8, -5], [-2.9, -1.9, -10.3], 53],
  pilot: [[-0.21, -0.8, -11.78], [-2.71, -0.92, -10.84], 48],
  portrait: [[-0.21, -0.95, -11.41], [-2.71, -0.762, -10.73], 26.5],
  outcrop: [[287, -188, -740], [311, -199, -834], 44],
  cliff: [[305, -205, -720], [236, -226, -831], 55],
  rim: [[202, -165, -797], [230, -191, -842], 54],
  grove: [[341, -159, -815], [315, -168, -853], 51],
  gulls: [[93, -115, -863], [87, -118, -879], 43],
  meadow: [[585, -145, 689], [642, -157, 636], 51],
  harvest: [[318, -169, -832], [301, -174, -851], 51],
  apiary: [[1091, -82, -394], [1108, -87, -392], 54],
  orchard: [[203, -136, -866], [209, -140, -901], 47],
  uplands: [[1060, -22, -178], [1246, -62, -378], 50],
  basalt: [[12, -192, -895], [-87, -232, -1022], 60],
  falls: [[334, -200, -653], [247, -224, -828], 58],
  city: [[61, -102, -864], [125, -63, -1086], 56],
  gatehouse: [[148, -108, -894], [120, -111, -933], 48],
  quay: [[22, -4, -21], [26.6, -5.45, -37], 42],
  workshop: [[130, -122, -910], [125, -124, -920], 46],
  arcade: [[148, -130, -944], [150, -132, -962], 51],
  foundry: [[302, -70, -826], [245, -98, -983], 56],
  arch: [[-25, -193, -946], [-25, -183, -1024], 62],
  abutments: [[-39, -223, -818], [-15, -196, -1020], 58],
  lowbridge: [[-6, -383, -779], [10, -375, -687], 74],
  causeway: [[21, -324, -754], [22, -326, -687], 62],
  westarch: [[-14, -177, -1110], [0, -156, -1020], 62],
  brackets: [[194, -161, -836], [165, -147, -882], 51],
  panorama: [[240, 365, 45], [116, -105, -980], 53],
  airship: [[43, 40, -160], [33, 43, -252], 53],
  cloud: [[-406, 189, -711], [-369, 191, -801], 61],
  dock: [[191, -124, -850], [165, -129, -920], 57],
  decking: [[181, -131.8, -895], [173, -135.5, -905], 47],
};
export function inspector() {
  const query = new URLSearchParams(location.search);
  const key = query.get('view') ?? '';
  if (key === 'promenade') {
    // Swing across the workshop to inspect specular motion and room parallax.
    const target = new Vector3(123.58, -124.6, -919.65);
    return (camera: PerspectiveCamera, player: Player) => {
      const progress = Math.min(1, player.elapsed / 6);
      const angle = -0.44 + progress * 1.41;
      const radius = 11.6 + 30 * (progress - 0.64) ** 2;
      camera.position.set(
        target.x + Math.sin(angle) * radius,
        -118 - 7 * progress,
        target.z + Math.cos(angle) * radius,
      );
      camera.lookAt(target);
      camera.fov = 43;
    };
  }
  const shot = frames[key];
  if (!shot) return;
  const [eye, target, fov] = shot;
  const point = new Vector3(...target);
  return (camera: PerspectiveCamera, _p: Player) => {
    camera.position.set(...eye);
    camera.lookAt(point);
    camera.fov = fov;
  };
}

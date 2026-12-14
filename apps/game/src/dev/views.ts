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
  spring: [[270, -128, -788], [258, -175, -849], 51],
  cascade: [[207, -151, -765], [259, -187, -824], 48],
  brink: [[310, -176, -793], [268, -182, -821], 48],
  plunge: [[406, -304, -613], [260, -313, -803], 74],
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
  // Inspect the decks and back streets from the pilot's return path.
  backside: [[154, -96, -1049], [191, -108, -1015], 50],
  roofs: [[130, -72, -1046], [166, -110, -1014], 51],
  service: [[165, -111, -1054], [165, -115, -1028], 49],
  eastwall: [[228, -100, -1033], [201, -113, -1016], 50],
  concourse: [[144, -105, -977], [158, -115, -1008], 51],
  train: [[153, -93, -1038], [168, -104, -1017], 51],
  yard: [[195, -102, -1061], [166, -118, -1029], 44],
  terrace: [[224, -95, -950], [161, -125, -980], 50],
  apron: [[146, -94, -966], [164, -127, -989], 59],
  machined: [[126, -49, -1035], [156, -62, -1071], 62],
  courtyard: [[-297, -233, -581], [-255, -232, -648], 52],
  gears: [[89, 18, -1044], [159, -30, -1096], 56],
  forge: [[167, 33, -1060], [165, -13, -1103], 54],
  mills: [[203, 10, -1269], [156, -54, -1136], 52],
  westbank: [[-179, -91, -941], [-123, -98, -1026], 55],
  outpost: [[-315, -212, -563], [-255, -222, -648], 48],
  quayback: [[44, 2, -52], [30, -5, -42], 45],
  keel: [[-15.77, 8.48, -226.53], [34.65, 29.08, -251.34], 46],
  stern: [[151, 106, -317], [37, 48, -251], 45],
  packet: [[-101.48, 18.47, -566.08], [-82.31, 44.71, -643.04], 44],
  lift: [[26.55, 11.08, -44.91], [34.08, 6.51, -61.86], 46],
  gyro: [[24.62, 3.56, -59.75], [23.99, 1.91, -68.99], 42],
  scout: [[-10.13, 11.29, -65.17], [-21, 8.39, -61], 46],
  belly: [[-8, -6, -17], [-2.9, -2.35, -10.2], 48],
  overhead: [[-1.6, 7, -6.8], [-2.9, -2.3, -10.3], 48],
  airship: [[51, 40, -150], [40, 43, -250], 53],
  cloud: [[-406, 189, -711], [-369, 191, -801], 61],
  dock: [[191, -124, -850], [165, -129, -920], 57],
  decking: [[181, -131.8, -895], [173, -135.5, -905], 47],
};
export function inspector() {
  const query = new URLSearchParams(location.search);
  const key = query.get('view') ?? '';
  if (key === 'roundhouse') {
    // Stay in the corridor between the wheel and the station. Track the
    // clock as we come down over the east wing and cross the goods doors.
    return (camera: PerspectiveCamera, player: Player) => {
      const t = Math.min(1, player.elapsed / 6);
      camera.position.set(
        132 + 64 * t,
        -88 - 16 * t - 6 * Math.sin(t * Math.PI),
        -1043 - 10 * Math.sin(t * Math.PI),
      );
      camera.lookAt(183 - 36 * t, -108 - 5 * t, -1021 - 7 * Math.sin(t * Math.PI));
      camera.fov = 52;
    };
  }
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
  if (key.includes(',')) {
    const shots = key.split(',').map((name) => {
      const shot = frames[name];
      if (!shot) throw new Error(`Unknown fixed view: ${name}`);
      return shot;
    });
    const target = new Vector3();
    return (camera: PerspectiveCamera) => {
      const shot = shots[Number(location.hash.slice(1))];
      if (!shot) return;
      camera.position.set(...shot[0]);
      camera.lookAt(target.set(...shot[1]));
      camera.fov = shot[2];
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

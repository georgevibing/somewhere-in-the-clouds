import { Vector3 } from 'three/webgpu';

// Target the centreline at constrictions. Elsewhere start turning before the
// waypoint, leaving room for the velocity vector to swing behind the nose.
const turn = (label: string, x: number, y: number, z: number, radius = 52) => ({
  label,
  position: new Vector3(x, y, z),
  radius,
});

/** Clockwise sightseeing circuit. The final leg resumes ordinary dock assistance. */
export const TOUR = [
  turn('Pass beneath the liner', 4, -18, -234),
  turn('Enter the lower clouds', 0, -171, -675),
  turn('Fly under the viaduct', -19, -184, -1020, 12),
  turn('Clear the west arch', -47, -178, -1230),
  turn('Climb past the cliffs', -318, -51, -1420),
  turn('Skim the north roofs', -983, -28, -1565),
  turn('Round the bell tower', -1189, 62, -1412),
  turn('Enter the high clouds', -415, 205, -735, 30),
  turn('Descend to the west', -736, 43, -50),
  turn('Circle the outer port', -755, 24, 156),
  turn('Cross the south wind', -426, -64, 402),
  turn('Visit the south isle', 483, -61, 561),
  turn('Bank over the rooftops', 654, -49, 426),
  turn('Find the eastern isle', 1072, 14, -274),
  turn('Round the east tower', 1146, 45, -517),
  turn('Cross the freight lane', 710, 39, -1268),
  turn('Pass the high spire', 548, 19, -1303),
  turn('Follow the city walls', 366, 19, -1030),
  turn('Dive toward the falls', 380, -80, -815),
  turn('Skim the waterfall', 242, -205, -780, 18),
  turn('Climb out of the mist', 31, -147, -756),
  turn('Turn south for landing', -53, -121, -587),
  turn('Line up with the quay', 141, -100, -514),
  turn('Approach the docks', 165, -118, -724),
];

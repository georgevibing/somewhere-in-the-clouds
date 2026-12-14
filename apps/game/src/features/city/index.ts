import { Group, InstancedMesh, Mesh, type Vector3 } from 'three/webgpu';
import { foundry } from './foundry';
import { harbour } from './harbour';
import type { Ironwork } from './ironwork';
import { skyline } from './skyline';

/** Build all permanent architecture, world-space collision proxies and stack outlets. */
export function createCity(ironwork?: Ironwork, eye?: Vector3, compact = false) {
  const factory = foundry(ironwork, eye, compact),
    root = new Group();
  const pier = harbour(factory),
    city = skyline(factory);
  root.add(pier.root, city.root, factory.details);
  return {
    root,
    boxes: factory.boxes,
    occluders: factory.occluders,
    smoke: factory.smoke,
    dispose() {
      const meshes = new Set<Mesh['geometry']>();
      root.traverse((part) => {
        if (part instanceof InstancedMesh) part.dispose();
        if (part instanceof Mesh) meshes.add(part.geometry);
      });
      for (const mesh of meshes) mesh.dispose();
      factory.dispose();
    },
    update(time: number) {
      factory.update(time);
      pier.update(time);
      city.update(time);
    },
  };
}

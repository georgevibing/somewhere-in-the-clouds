import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { type BufferGeometry, Mesh, type Object3D } from 'three/webgpu';

// These castings share a finish with the procedural trim. The individual
// colours of the enamel, brass and iron are baked into the vertices.
export async function loadIronwork() {
  const { scene } = await new GLTFLoader().loadAsync('assets/dock-ironwork.glb');
  return ironworkPatterns(scene);
}

export function ironworkPatterns(scene: Object3D) {
  function pattern(name: string): BufferGeometry {
    const mesh = scene.getObjectByName(name);
    if (!(mesh instanceof Mesh) || !mesh.geometry.hasAttribute('color'))
      throw new Error(`Invalid casting in dock-ironwork.glb: ${name}`);
    for (const material of [mesh.material].flat()) material.dispose();
    return mesh.geometry;
  }
  return {
    wingedKey: pattern('WingedKey'),
    volute: pattern('Console'),
    shellSill: pattern('ShellSill'),
    bowGallery: pattern('BowGallery'),
    flutedPier: pattern('FlutedPier'),
  };
}

export type Ironwork = ReturnType<typeof ironworkPatterns>;

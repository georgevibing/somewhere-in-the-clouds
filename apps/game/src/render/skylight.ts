import {
  DataTexture,
  DataUtils,
  EquirectangularReflectionMapping,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
} from 'three/webgpu';

// Radiance in linear colour. The lighting panorama shares the cloud deck, sunset
// and furnace colours with the world. The renderer prefilters it for rough metal.
export function skylight() {
  const width = 512,
    height = width / 2;
  const data = new Uint16Array(width * height * 4);
  const half = DataUtils.toHalfFloat;
  let i = 0;
  for (let v = 0; v < height; v++) {
    const latitude = Math.PI * ((v + 0.5) / height - 0.5);
    const y = Math.sin(latitude),
      r = Math.cos(latitude);
    for (let u = 0; u < width; u++) {
      const phi = 2 * Math.PI * ((u + 0.5) / width - 0.5);
      const x = r * Math.cos(phi),
        z = r * Math.sin(phi);
      const lobe = (a: number, b: number, c: number, concentration: number) =>
        Math.exp(concentration * ((a * x + b * y + c * z) / Math.hypot(a, b, c) - 1));
      const bank = Math.sin(17 * x + 12 * z) * 0.024 + Math.sin(33 * z - 27 * y) * 0.016;
      const horizon = Math.exp(-((y + bank + 0.075) ** 2) * 56);
      const sky = 0.09 + Math.max(0, y) * 0.27 + horizon * 0.17;
      const cool = 2.45 * lobe(1, 0.6, 0.24, 11) + 1.16 * lobe(-0.4, 1, 0.53, 7);
      const gold = 7 * lobe(-0.34, 0.11, -1, 18) + 96 * lobe(-0.36, 0.13, -1, 210);
      const amber = 2.9 * lobe(0.52, -0.5, 0.9, 22) + 0.49 * lobe(-1, -0.31, 0, 9);
      data[i++] = half(sky * 0.68 + cool * 0.53 + gold + amber + horizon * 0.13);
      data[i++] = half(sky * 0.86 + cool * 0.75 + gold * 0.59 + amber * 0.36);
      data[i++] = half(sky * 1.17 + cool + gold * 0.25 + amber * 0.14);
      data[i++] = half(1);
    }
  }
  const probe = new DataTexture(data, width, height, RGBAFormat, HalfFloatType);
  probe.mapping = EquirectangularReflectionMapping;
  probe.minFilter = probe.magFilter = LinearFilter;
  probe.needsUpdate = true;
  return probe;
}

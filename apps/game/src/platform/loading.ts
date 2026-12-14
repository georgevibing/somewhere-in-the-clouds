import { type TextureData, textureData } from './texture-data';

export async function prepareTextures(): Promise<TextureData> {
  let worker: Worker | undefined;
  try {
    const task = new Worker(new URL('./texture-worker.ts', import.meta.url), { type: 'module' });
    worker = task;
    return await new Promise<TextureData>((resolve, reject) => {
      task.onmessage = (event: MessageEvent<TextureData>) => resolve(event.data);
      task.onerror = (event) => {
        event.preventDefault();
        reject(event);
      };
      task.onmessageerror = reject;
    });
  } catch {
    // Some embedded game hosts disallow workers. Use the same full-resolution data.
    return textureData();
  } finally {
    worker?.terminate();
  }
}

/** Weighted, completed startup milestones. Give the browser a paint between
 * synchronous geometry construction, pipeline warmup and first presentation. */
export function loading() {
  const meter = document.querySelector<HTMLProgressElement>('#load-meter');
  const label = document.getElementById('stage');
  const percent = document.getElementById('percent');
  const flecks = document.getElementById('motes');
  for (let i = 0; i < 50; i++) {
    const mote = document.createElement('i');
    const size = 1 + (i % 3);
    mote.style.cssText = `left:${(i * 43) % 100}%;top:${(i * 61) % 110}%;
      width:${size}px;height:${size}px;animation-delay:${-i * 2.71}s;animation-duration:${7 + (i % 8)}s`;
    flecks?.append(mote);
  }
  return async (value: number, message: string) => {
    if (meter) meter.value = value;
    if (label) label.textContent = message;
    if (percent) percent.textContent = `${value}%`;
    await new Promise<void>((paint) =>
      requestAnimationFrame(() => requestAnimationFrame(() => paint())),
    );
  };
}

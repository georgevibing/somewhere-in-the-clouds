export const DEFAULT_SETTINGS = {
  masterVolume: 0.72,
  engines: 0.72,
  music: 0.4,
  ambience: 0.68,
  effects: 0.85,
  quality: 2,
  fov: 48,
  sensitivity: 1,
  hudScale: 1,
  reduced: false,
};
export type Settings = typeof DEFAULT_SETTINGS;
export interface SaveGame {
  completed: string[];
  section: string | null;
}
export const EMPTY_SAVE: SaveGame = { completed: [], section: null };

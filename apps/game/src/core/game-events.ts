/**
 * The catalog of cross-feature messages. Add an entry here before emitting a new event, so every
 * message the game sends is listed in one place. Calls inside a feature stay direct calls.
 */
export interface GameEvents {
  /** A section finished setting up from its start request. */
  'section.started': { id: string; x: number };
  /** The section's director entered a new story beat. */
  'section.beat': { id: string; beat: string; t: number; x: number };
}

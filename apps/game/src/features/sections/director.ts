import type { EventBus } from '../../core/events';
import type { GameEvents } from '../../core/game-events';
import type { RouteLog } from '../../core/route';
import type { Section, StartRequest } from '../../core/sections';
import { DOCK, type Player } from '../player/player';

export class Director {
  beat = '';
  constructor(
    private readonly section: Section,
    private readonly player: Player,
    private readonly route: RouteLog,
    private readonly events: EventBus<GameEvents>,
  ) {}
  start(request: StartRequest) {
    this.player.placeAt(request);
    this.events.emit('section.started', { id: this.section.id, x: this.player.x });
    this.step(0);
  }
  step(t: number) {
    const p = this.player;
    const beat = p.docked
      ? 'DOCKED'
      : p.cleared
        ? 'EXPLORE'
        : p.distance < 240 && p.destination === DOCK
          ? 'APPROACH'
          : p.active
            ? 'FLIGHT'
            : 'DEPARTURE';
    if (beat === this.beat) return;
    this.beat = beat;
    this.route.beat(this.section.id, beat, t, p.x);
    this.events.emit('section.beat', { id: this.section.id, beat, t, x: p.x });
  }
}

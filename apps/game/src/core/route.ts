/**
 * The route log: one greppable line per state change,
 * `[route] section=<id> beat=<NAME> t=<seconds> x=<player x>`, ending with `[route] END`.
 * Lines are always recorded (window.__game.route); they are printed only with ?route=1.
 */
export function routeLine(section: string, beat: string, t: number, x: number): string {
  return `[route] section=${section} beat=${beat} t=${t.toFixed(2)} x=${x.toFixed(2)}`;
}

export const ROUTE_END = '[route] END';

export class RouteLog {
  readonly lines: string[] = [];

  constructor(
    private readonly print: boolean,
    private readonly sink: (line: string) => void = (line) => console.log(line),
  ) {}

  beat(section: string, beat: string, t: number, x: number): void {
    this.write(routeLine(section, beat, t, x));
  }

  end(): void {
    this.write(ROUTE_END);
  }

  private write(line: string): void {
    this.lines.push(line);
    if (this.print) this.sink(line);
  }
}

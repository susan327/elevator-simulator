export class SimulationClock {
  declare scale: number;
  declare last: number;
  constructor() {
    this.scale = 1;
    this.last = performance.now();
  }
  setScale(value: number) {
    this.scale = [1, 2, 4, 8].includes(value) ? value : 1;
  }
  tick(now: number) {
    const real = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    return { real, sim: real * this.scale };
  }
}

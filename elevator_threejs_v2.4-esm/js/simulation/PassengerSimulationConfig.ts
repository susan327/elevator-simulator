export class PassengerSimulationConfig {
  declare enabled: boolean;
  declare spawnInterval: number;
  declare maxWaitingPerFloor: number;
  declare demandPattern: string;
  constructor() {
    this.enabled = false;
    this.spawnInterval = 12;
    this.maxWaitingPerFloor = 3;
    this.demandPattern = "auto";
  }
  setInterval(value: string | number) {
    this.spawnInterval = Math.max(4, Math.min(60, Number(value) || 12));
  }
  setMaxWaiting(value: string | number) {
    this.maxWaitingPerFloor = Math.max(1, Math.min(8, Number(value) || 3));
  }
  setPattern(value: string) {
    if (["auto", "morning", "midday", "evening"].includes(value))
      this.demandPattern = value;
  }
  currentPattern() {
    if (this.demandPattern !== "auto") return this.demandPattern;
    const hour = new Date().getHours();
    return hour < 10 ? "morning" : hour >= 17 ? "evening" : "midday";
  }
}

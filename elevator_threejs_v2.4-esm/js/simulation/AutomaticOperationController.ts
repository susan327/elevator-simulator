export class AutomaticOperationController {
  declare manager: import("./PassengerManager.ts").PassengerManager;
  declare config: import("./PassengerSimulationConfig.ts").PassengerSimulationConfig;
  declare elapsed: number;
  constructor(
    manager: import("./PassengerManager.ts").PassengerManager,
    config: import("./PassengerSimulationConfig.ts").PassengerSimulationConfig,
  ) {
    this.manager = manager;
    this.config = config;
    this.elapsed = 0;
  }
  setEnabled(enabled: boolean) {
    this.config.enabled = !!enabled;
    this.elapsed = 0;
  }
  update(dt: number) {
    if (!this.config.enabled) return;
    this.elapsed += dt;
    if (this.elapsed >= this.config.spawnInterval) {
      this.elapsed = 0;
      this.manager.spawn(this.config.currentPattern());
    }
  }
}

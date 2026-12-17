import test from "node:test";
import assert from "node:assert/strict";
import { PassengerManager } from "../js/simulation/PassengerManager.ts";
import { PassengerSimulationConfig } from "../js/simulation/PassengerSimulationConfig.ts";
import { ElevatorSystemConfig } from "../js/config/ElevatorSystemConfig.ts";

test("waiting limit follows live simulation settings per origin", () => {
  const simulation = new PassengerSimulationConfig();
  simulation.setMaxWaiting(1);
  const manager = new PassengerManager({
    simulation,
    config: new ElevatorSystemConfig(),
    bank: { units: new Map() },
    dispatch: { hasActiveCall: () => false, assign: () => "A" },
    renderer: { create() {}, layoutWaiting() {} },
    log() {},
  });
  manager.chooseTrip = () => ({ origin: 1, destination: 3 });
  assert.equal(manager.spawn("morning"), true);
  assert.equal(manager.spawn("morning"), false);
  simulation.setMaxWaiting(2);
  assert.equal(manager.spawn("morning"), true);
  assert.equal(manager.waitingAt(1), 2);
});

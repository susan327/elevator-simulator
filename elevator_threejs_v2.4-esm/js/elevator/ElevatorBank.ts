import type { BuildingBuilder } from "../world/BuildingBuilder.ts";
import { ElevatorCar } from "./ElevatorCar.ts";
import { DoorController } from "./DoorController.ts";
import { CallController } from "../control/CallController.ts";
import { ElevatorController } from "./ElevatorController.ts";

export type UnitId = "A" | "B";
export type Unit = {
  id: UnitId;
  car: ElevatorCar;
  controller: ElevatorController;
  calls: CallController;
  doors: DoorController;
};
export class ElevatorBank {
  declare building: BuildingBuilder;
  declare units: Map<UnitId, Unit>;
  declare activeId: UnitId;
  constructor(
    scene: import("three").Scene,
    building: BuildingBuilder,
    geometryConfig: import("./ElevatorGeometryConfig.ts").ElevatorGeometryConfig,
    {
      config,
      audio,
      log,
      shouldPlayArrival,
    }: {
      config: import("../config/ElevatorSystemConfig.ts").ElevatorSystemConfig;
      audio: import("../audio/AudioManager.ts").AudioManager;
      log: (text: string) => void;
      shouldPlayArrival?: (id: UnitId, floor: number) => boolean;
    },
  ) {
    this.building = building;
    this.units = new Map();
    for (const id of building.shaftIds) {
      const car = new ElevatorCar(scene, building, geometryConfig, {
          id,
          shaftX: building.getShaftCenter(id),
        }),
        doors = new DoorController(car, building, id),
        service = { isServed: (floor: number) => config.isServed(floor, id) },
        calls = new CallController(service),
        controller = new ElevatorController(
          car,
          doors,
          calls,
          building,
          (text) => log(`${id}号機：${text}`),
          config,
          audio,
          (floor: number) => shouldPlayArrival?.(id, floor) ?? true,
        );
      this.units.set(id, { id, car, doors, calls, controller });
    }
    this.activeId = "A";
    const standbyFloor = Math.min(
        building.floors,
        Math.max(1, Math.ceil(building.floors / 2)),
      ),
      b = this.get("B");
    b.controller.position = standbyFloor;
    b.doors.activeFloor = standbyFloor;
    b.controller.sync();
    building.setTravelIndicator(standbyFloor, 0, "B");
  }
  get(id: UnitId) {
    return this.units.get(id)!;
  }
  get active() {
    return this.get(this.activeId);
  }
  setActive(id: UnitId) {
    if (this.units.has(id)) this.activeId = id;
    return this.active;
  }
  applyMotion(config: import("./MotionPlanner.ts").MotionConfig) {
    for (const { controller } of this.units.values())
      controller.applyMotion(config);
  }
  isIdle() {
    return [...this.units.values()].every(
      ({ controller }) => controller.state === "IDLE",
    );
  }
  update(dt: number) {
    for (const unit of this.units.values()) unit.controller.update(dt);
  }
  findBoardable(floor: number) {
    return (
      [...this.units.values()].find(
        ({ controller, doors }) =>
          Math.abs(controller.position - floor) < 0.08 &&
          Math.abs(controller.velocity) < 0.035 &&
          doors.isBoardable(),
      ) || null
    );
  }
  dispose() {
    for (const { car } of this.units.values()) {
      car.disposeObject(car.group);
      car.scene.remove(car.group);
    }
    this.units.clear();
  }
}

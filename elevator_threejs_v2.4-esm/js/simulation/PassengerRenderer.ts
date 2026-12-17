import type { Unit } from "../elevator/ElevatorBank.ts";
import type { Passenger } from "./PassengerManager.ts";
import * as THREE from "three";
export class PassengerRenderer {
  declare scene: THREE.Scene;
  declare building: import("../world/BuildingBuilder.ts").BuildingBuilder;
  declare visuals: Map<number, THREE.Group>;
  declare version: number;
  declare colors: number[];
  constructor(
    scene: THREE.Scene,
    building: import("../world/BuildingBuilder.ts").BuildingBuilder,
  ) {
    this.scene = scene;
    this.building = building;
    this.visuals = new Map();
    this.version = 0;
    this.colors = [0x3976a8, 0x8f4e45, 0x447a58, 0x84629b, 0xa27b38];
  }
  material(color: THREE.ColorRepresentation) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.72,
      metalness: 0.03,
    });
  }
  create(passenger: Passenger) {
    const group = new THREE.Group(),
      color = this.colors[passenger.id % this.colors.length];
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.16, 0.55, 8),
      this.material(color),
    );
    body.position.y = 0.42;
    group.add(body);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 10, 8),
      this.material(0xd5ab89),
    );
    head.position.y = 0.96;
    group.add(head);
    this.building.floorGroups[passenger.origin].add(group);
    group.scale.setScalar(0.86);
    this.visuals.set(passenger.id, group);
    this.version++;
  }
  layoutWaiting(passengers: import("./PassengerManager.ts").Passenger[]) {
    passengers.forEach((passenger, index) => {
      const g = this.visuals.get(passenger.id);
      if (!g) return;
      const center = this.building.getShaftCenter(passenger.assignedId || "A"),
        col = index % 3,
        row = Math.floor(index / 3);
      g.position.set(center + (col - 1) * 0.34, 0, 4.02 + row * 0.28);
      g.rotation.y = Math.PI;
    });
    this.version++;
  }
  setPath(passenger: Passenger, points: THREE.Vector3[]) {
    passenger.visualPath = points.map((p) => p.clone());
    passenger.visualStart = points[0].clone();
    passenger.visualEnd = points.at(-1)!.clone();
  }
  beginApproach(passenger: Passenger, unit: Unit, index = 0) {
    const g = this.visuals.get(passenger.id);
    if (!g) return;
    const end = new THREE.Vector3(
        this.building.getShaftCenter(unit.id) + (index % 2 ? 0.22 : -0.22),
        0,
        1.92 + Math.floor(index / 2) * 0.1,
      ),
      start = g.position.clone();
    this.setPath(passenger, [start, new THREE.Vector3(end.x, 0, 3.18), end]);
  }
  beginBoarding(passenger: Passenger, unit: Unit) {
    const g = this.visuals.get(passenger.id);
    if (!g) return;
    const end = new THREE.Vector3(
      this.building.getShaftCenter(unit.id),
      0,
      1.42,
    );
    this.setPath(passenger, [g.position.clone(), end]);
  }
  returnToQueue(passenger: Passenger) {
    const g = this.visuals.get(passenger.id);
    if (!g) return;
    delete passenger.visualStart;
    delete passenger.visualEnd;
    delete passenger.visualPath;
    g.rotation.y = 0;
    this.version++;
  }
  board(passenger: Passenger, unit: Unit, riderIds: Set<number>) {
    const g = this.visuals.get(passenger.id);
    if (!g) return;
    g.removeFromParent();
    unit.car.group.add(g);
    g.rotation.y = Math.PI;
    this.layoutRiders(unit, riderIds);
    this.version++;
  }
  layoutRiders(unit: Unit, riderIds = new Set<number>()) {
    [...riderIds].forEach((id, slot) => {
      const g = this.visuals.get(id);
      if (!g || g.parent !== unit.car.group) return;
      const col = slot % 4,
        row = Math.floor(slot / 4);
      g.position.set((col - 1.5) * 0.34, 0, -0.12 + row * 0.22);
      g.scale.setScalar(0.78);
    });
    this.version++;
  }
  beginExit(passenger: Passenger, unit: Unit) {
    const g = this.visuals.get(passenger.id);
    if (!g) return;
    g.removeFromParent();
    this.building.floorGroups[passenger.destination].add(g);
    g.position.set(this.building.getShaftCenter(unit.id), 0, 1.42);
    g.rotation.y = 0;
    g.scale.setScalar(0.86);
    const start = g.position.clone(),
      side = passenger.id % 2 ? 0.5 : -0.5,
      end = new THREE.Vector3(
        side * (2.3 + (passenger.id % 3) * 0.35),
        0,
        8.25 + (passenger.id % 3) * 0.22,
      );
    this.setPath(passenger, [
      start,
      new THREE.Vector3(start.x, 0, 3.6),
      new THREE.Vector3(end.x, 0, 5.55),
      end,
    ]);
    this.version++;
  }
  updateTransition(passenger: Passenger, progress: number) {
    const g = this.visuals.get(passenger.id),
      path = passenger.visualPath;
    if (!g || !passenger.visualStart || !passenger.visualEnd) return;
    const t = THREE.MathUtils.smoothstep(progress, 0, 1);
    if (path && path.length > 1) {
      const scaled = t * (path.length - 1),
        segment = Math.min(path.length - 2, Math.floor(scaled)),
        local = scaled - segment;
      g.position.lerpVectors(path[segment], path[segment + 1], local);
    } else
      g.position.lerpVectors(passenger.visualStart, passenger.visualEnd, t);
    this.version++;
  }
  remove(passenger: Pick<Passenger, "id">) {
    const g = this.visuals.get(passenger.id);
    if (!g) return;
    g.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry?.dispose();
      o.material?.dispose();
    });
    g.removeFromParent();
    this.visuals.delete(passenger.id);
  }
  dispose() {
    for (const [id] of this.visuals) this.remove({ id });
  }
}

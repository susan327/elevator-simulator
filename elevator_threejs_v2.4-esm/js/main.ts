import { Exterior } from "./world/Exterior.ts";
import type { UnitId } from "./elevator/ElevatorBank.ts";
import * as THREE from "three";
import { AudioManager } from "./audio/AudioManager.js";
import { ElevatorSystemConfig } from "./config/ElevatorSystemConfig.js";
import { DesignSettingsStore } from "./config/DesignSettingsStore.js";
import { SimulationClock } from "./core/SimulationClock.js";
import { SceneManager } from "./core/SceneManager.js";
import { CameraController } from "./core/CameraController.js";
import { WalkController } from "./core/WalkController.js";
import { BuildingBuilder } from "./world/BuildingBuilder.js";
import { ElevatorGeometryConfig } from "./elevator/ElevatorGeometryConfig.js";
import { ElevatorBank } from "./elevator/ElevatorBank.js";
import { DoorController } from "./elevator/DoorController.js";
import { CallController } from "./control/CallController.js";
import { ElevatorController } from "./elevator/ElevatorController.js";
import { UIController } from "./ui/UIController.js";
import { DispatchController } from "./control/DispatchController.js";
import { PassengerSimulationConfig } from "./simulation/PassengerSimulationConfig.js";
import { PassengerRenderer } from "./simulation/PassengerRenderer.js";
import { PassengerManager } from "./simulation/PassengerManager.js";
import { AutomaticOperationController } from "./simulation/AutomaticOperationController.js";
import { PwaManager } from "./pwa/PwaManager.js";

export class ElevatorApp {
  declare playerFloor: number;
  declare inside: boolean;
  declare audio: AudioManager;
  declare boardingCloseTimer: ReturnType<typeof setTimeout> | null;
  declare clock: SimulationClock;
  declare config: ElevatorSystemConfig;
  declare passengerConfig: PassengerSimulationConfig;
  declare settingsStore: DesignSettingsStore;
  declare sceneManager: SceneManager;
  declare raycaster: THREE.Raycaster;
  declare pointer: THREE.Vector2;
  declare ui: UIController;
  declare designTimer: ReturnType<typeof setTimeout> | null;
  declare lastRender: number;
  declare frameInterval: number;
  declare fpsFrames: number;
  declare fpsTime: number;
  declare displayFps: number;
  declare lastVisualSignature: string;
  declare geometryConfig: ElevatorGeometryConfig;
  declare building: BuildingBuilder;
  declare bank: ElevatorBank;
  declare dispatch: DispatchController;
  declare passengerRenderer: PassengerRenderer;
  declare passengers: PassengerManager;
  declare automaticOperation: AutomaticOperationController;
  declare camera: CameraController;
  declare walker: WalkController;
  declare car: import("./elevator/ElevatorCar.ts").ElevatorCar;
  declare doors: DoorController;
  declare calls: CallController;
  declare elevator: ElevatorController;
  constructor() {
    this.playerFloor = 1;
    this.inside = false;
    this.audio = new AudioManager();
    this.boardingCloseTimer = null;
    this.clock = new SimulationClock();
    this.config = new ElevatorSystemConfig();
    this.passengerConfig = new PassengerSimulationConfig();
    this.settingsStore = new DesignSettingsStore();
    this.restoreDesignSettings();
    this.sceneManager = new SceneManager(document.getElementById("viewport")!);
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.createSimulation();
    this.ui = new UIController(this);
    this.bind3DInput();
    document.addEventListener("pointerdown", () => this.audio.unlock(), {
      capture: true,
    });
    this.designTimer = null;
    this.lastRender = 0;
    this.frameInterval = 1000 / 30;
    this.fpsFrames = 0;
    this.fpsTime = performance.now();
    this.displayFps = 0;
    this.lastVisualSignature = "";
    document.getElementById("loading")!.remove();
    this.log("v2.4起動。運行ロジック・着床・自動閉扉改善版");
    requestAnimationFrame((t) => this.loop(t));
  }
  exterior!: Exterior;
  applyPanorama() {
    const { landscape, time, detail, units } = this.config.panorama;
    const scene = this.sceneManager.scene;
    if (
      !this.exterior ||
      this.exterior.landscape !== landscape ||
      this.exterior.time !== time ||
      this.exterior.detail !== detail
    ) {
      this.exterior?.dispose();
      this.exterior = new Exterior(scene, landscape, time, detail);
    }
    for (const { id, car } of this.bank.units.values()) {
      car.setPanorama(units[id].mode);
      car.setGlass(units[id].glass, time === "night");
    }
    this.sceneManager.renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        detail === "low" ? 0.75 : detail === "high" ? 1.35 : 1,
      ),
    );
    this.sceneManager.resize();
    this.sceneManager.needsRender = true;
  }
  createSimulation() {
    this.geometryConfig = new ElevatorGeometryConfig(this.config);
    this.building = new BuildingBuilder(this.sceneManager.scene, {
      floors: this.config.floors,
      floorHeight: this.config.floorHeight,
      geometryConfig: this.geometryConfig,
      floorService: this.config.floorService,
    });
    this.bank = new ElevatorBank(
      this.sceneManager.scene,
      this.building,
      this.geometryConfig,
      {
        config: this.config,
        audio: this.audio,
        log: (t: string) => this.log(t),
        shouldPlayArrival: (id: string, floor: number) =>
          this.shouldPlayArrival(id, floor),
      },
    );
    this.applyPanorama();
    this.dispatch = new DispatchController(this.bank);
    this.passengerRenderer = new PassengerRenderer(
      this.sceneManager.scene,
      this.building,
    );
    this.passengers = new PassengerManager({
      simulation: this.passengerConfig,
      bank: this.bank,
      building: this.building,
      dispatch: this.dispatch,
      config: this.config,
      renderer: this.passengerRenderer,
      log: (t: string) => this.log(t),
      onNewHallCall: (call) => this.playPassengerHallCall(call),
    });
    this.automaticOperation = new AutomaticOperationController(
      this.passengers,
      this.passengerConfig,
    );
    this.syncActiveUnit(this.bank.active);
    this.camera = new CameraController(
      this.sceneManager,
      this.building,
      this.car,
    );
    this.camera.setHall(1);
    this.walker = new WalkController({
      app: this,
      viewport: document.getElementById("viewport")!,
    });
  }
  shouldPlayArrival(id: string, floor: number) {
    return this.inside
      ? this.bank?.activeId === id
      : Math.round(this.playerFloor) === Math.round(floor);
  }
  playPassengerHallCall({ floor }: { floor: number }) {
    if (this.inside || Math.round(this.playerFloor) !== Math.round(floor))
      return false;
    this.audio.unlock();
    this.audio.playCall();
    return true;
  }
  syncActiveUnit(unit: import("./elevator/ElevatorBank.ts").Unit) {
    const changed = this.bank.activeId !== unit.id;
    this.bank.setActive(unit.id);
    this.car = unit.car;
    this.doors = unit.doors;
    this.calls = unit.calls;
    this.elevator = unit.controller;
    if (this.camera) this.camera.car = this.car;
    if (changed && this.ui) this.ui.buildDynamicFloors();
  }
  restoreDesignSettings() {
    const saved = this.settingsStore.load();
    if (!saved) return;
    if (saved.useOffice30) this.config.applyBuildingPreset("office30");
    else if (!this.config.restore(saved.data)) this.config.reset();
    if (saved.migrated) this.saveDesignSettings();
  }
  saveDesignSettings() {
    this.settingsStore.save(this.config.snapshot());
  }
  bind3DInput() {
    const viewport = document.getElementById("viewport")!;
    const views = document.getElementById("views")!;
    const canvas = this.sceneManager.renderer.domElement;
    const choose = (view: CameraController["view"]) => {
      this.camera.cabinView(view);
      views
        .querySelectorAll("button")
        .forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.view === view)),
        );
    };
    views.addEventListener("click", (e) => {
      const key = (e.target as HTMLElement).dataset.view;
      if (
        key === "front" ||
        key === "back" ||
        key === "angle" ||
        key === "free"
      )
        choose(key);
    });
    let drag: {
      id: number;
      x: number;
      y: number;
      yaw: number;
      pitch: number;
      moved: boolean;
    } | null = null;
    canvas.addEventListener("pointerdown", (event) => {
      if (this.walker?.active) {
        this.walker.handleViewportPointer(event);
        return;
      }
      this.audio.unlock();
      if (!event.isPrimary) return;
      if (this.inside) {
        drag = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          yaw: this.camera.yaw,
          pitch: this.camera.pitch,
          moved: false,
        };
        canvas.setPointerCapture(event.pointerId);
      } else hitTest(event);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!drag || drag.id !== event.pointerId || !this.inside) return;
      const dx = event.clientX - drag.x,
        dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 7) return;
      drag.moved = true;
      this.camera.yaw =
        drag.yaw + (dx * Math.PI) / Math.min(480, canvas.clientWidth * 0.72);
      this.camera.pitch = THREE.MathUtils.clamp(
        drag.pitch + dy * 0.005,
        -1.25,
        1.15,
      );
      if (this.camera.view !== "free") choose("free");
      this.sceneManager.needsRender = true;
    });
    canvas.addEventListener("pointerup", (event) => {
      if (!drag || drag.id !== event.pointerId) return;
      if (!drag.moved && this.inside) hitTest(event);
      drag = null;
    });
    canvas.addEventListener("lostpointercapture", (event) => {
      if (drag?.id === event.pointerId) drag = null;
    });
    const hitTest = (event: PointerEvent) => {
      const rect = viewport.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera.camera);
      const objects = this.inside
        ? this.car.interactiveObjects || []
        : this.building.interactiveObjects || [];
      const hit = this.raycaster.intersectObjects(objects, false)[0];
      if (hit?.object?.userData?.interaction) {
        if (hit.object.userData.interaction.type !== "hallFocus")
          this.press3DButton(hit.object);
        this.handle3DInteraction(hit.object.userData.interaction);
      }
    };
  }
  press3DButton(button: THREE.Object3D) {
    const data = button.userData,
      label = data.labelMesh;
    if (data.restZ === undefined) data.restZ = button.position.z;
    if (label && data.labelRestZ === undefined)
      data.labelRestZ = label.position.z;
    clearTimeout(data.pressTimer);
    button.position.z = data.restZ - 0.018;
    if (label) label.position.z = data.labelRestZ - 0.018;
    this.sceneManager.needsRender = true;
    data.pressTimer = setTimeout(() => {
      button.position.z = data.restZ;
      if (label) label.position.z = data.labelRestZ;
      this.sceneManager.needsRender = true;
    }, 140);
  }
  handle3DInteraction(
    action:
      | { type: "doorOpen" | "doorClose" }
      | { type: "carCall"; floor: number }
      | { type: "hallFocus"; elevatorId: UnitId }
      | {
          type: "hallCall";
          floor: number;
          direction: "up" | "down";
          elevatorId: UnitId;
        },
  ) {
    if (action.type === "hallFocus") {
      const focused = this.camera.toggleHallFocus(action.elevatorId);
      this.log(
        focused
          ? `${action.elevatorId}号機を拡大表示。同じ案内板をタップすると全体表示へ戻ります`
          : "2台の全体表示へ戻しました",
      );
      return;
    }
    if (action.type === "hallCall") {
      if (Number(action.floor) !== this.playerFloor) {
        this.playerFloor = Number(action.floor);
        this.camera.setHall(this.playerFloor);
      }
      this.call(action.direction, action.elevatorId);
      return;
    }
    if (action.type === "carCall") {
      if (this.inside) this.selectFloor(Number(action.floor));
      return;
    }
    if (action.type === "doorOpen") {
      this.openDoor();
      return;
    }
    if (action.type === "doorClose") this.closeDoor();
  }
  sync3DButtonLights() {
    const activeFloors = new Set(
      [
        this.elevator.target,
        ...this.calls.queue.map(
          (x: import("./control/CallController.ts").Call) => x.floor,
        ),
      ].filter((x) => x != null),
    );
    if (this.inside)
      for (const f of this.config.servedFloors)
        this.car.setCarCallLight(f, activeFloors.has(f));
    else {
      const f = this.playerFloor,
        now = performance.now(),
        blinkOn = Math.floor(now / 250) % 2 === 0;
      for (const direction of ["up", "down"] as const) {
        if (this.config.hasDistinctServiceZones()) {
          for (const unit of this.bank.units.values()) {
            const e = unit.controller,
              queued =
                (e.target === f && e.currentRequestDirection === direction) ||
                e.calls.queue.some(
                  (x: import("./control/CallController.ts").Call) =>
                    x.floor === f && x.direction === direction,
                ),
              sameFloor =
                e.state === "SAME_FLOOR_RESPONSE" &&
                Math.round(e.position) === f &&
                e.sameFloorDirection === (direction === "up" ? 1 : -1),
              arriving =
                e.arrivalFloor === f &&
                now < e.arrivalFlashUntil &&
                e.arrivalDirection === (direction === "up" ? 1 : -1),
              active = queued || sameFloor || arriving;
            this.building.setHallCallLight(
              f,
              direction,
              arriving ? blinkOn : active,
              arriving,
              unit.id,
            );
          }
          continue;
        }
        const assignedId = this.dispatch.assignedTo(f, direction);
        const assigned = assignedId ? this.bank.get(assignedId) : null,
          assignedElevator = assigned?.controller;
        const queued =
          !!assignedElevator &&
          ((assignedElevator.target === f &&
            assignedElevator.currentRequestDirection === direction) ||
            assignedElevator.calls.queue.some(
              (x: import("./control/CallController.ts").Call) =>
                x.floor === f && x.direction === direction,
            ));
        const sameFloor =
          !!assignedElevator &&
          assignedElevator.state === "SAME_FLOOR_RESPONSE" &&
          Math.round(assignedElevator.position) === f &&
          assignedElevator.sameFloorDirection === (direction === "up" ? 1 : -1);
        const arrivalActive =
          !!assignedElevator &&
          assignedElevator.arrivalFloor === f &&
          now < assignedElevator.arrivalFlashUntil &&
          assignedElevator.arrivalDirection === (direction === "up" ? 1 : -1);
        const sharedActive = queued || sameFloor || arrivalActive;
        for (const unit of this.bank.units.values()) {
          const arriving = arrivalActive && assignedId === unit.id;
          this.building.setHallCallLight(
            f,
            direction,
            arriving ? blinkOn : sharedActive,
            arriving,
            unit.id,
          );
        }
      }
    }
  }
  destroySimulation() {
    if (this.walker) this.walker.dispose();
    if (this.passengers) this.passengers.dispose();
    if (this.bank) this.bank.dispose();
    if (this.building) this.building.dispose();
  }
  log(text: string) {
    const el = document.getElementById("log")!,
      time = new Date().toLocaleTimeString("ja-JP", { hour12: false });
    const lines = (`[${time}] ${text}\n` + el.textContent)
      .split("\n")
      .slice(0, 40);
    el.textContent = lines.join("\n");
  }
  call(
    direction: import("./control/CallController.ts").HallDirection,
    elevatorId: import("./elevator/ElevatorBank.ts").UnitId | null = null,
  ) {
    this.audio.unlock();
    const zoned = this.config.hasDistinctServiceZones(),
      requestedId = zoned ? elevatorId : null;
    if (requestedId && !this.config.isServed(this.playerFloor, requestedId)) {
      this.log(`${requestedId}号機は${this.playerFloor}Fに停止しません`);
      return;
    }
    if (!this.config.isServed(this.playerFloor)) {
      this.log(`${this.playerFloor}Fは通過階のため呼び出せません`);
      return;
    }
    const isNew = requestedId
      ? !this.dispatch.isUnitCallActive(
          requestedId,
          this.playerFloor,
          direction,
        )
      : !this.dispatch.hasActiveCall(this.playerFloor, direction);
    const id = requestedId
      ? this.dispatch.assignTo(requestedId, this.playerFloor, direction)
      : this.dispatch.assign(this.playerFloor, direction);
    if (isNew) this.audio.playCall();
    const mode = requestedId ? `${id}号機を指定` : `自動判定で${id}号機を配車`;
    this.log(
      isNew
        ? `${this.playerFloor}F ${direction === "up" ? "上" : "下"}呼び：${mode}`
        : `${this.playerFloor}F ${direction === "up" ? "上" : "下"}呼び：${id}号機で受付済み`,
    );
  }
  canEnter() {
    const unit = this.bank.findBoardable(this.playerFloor);
    return !this.inside && !!unit && this.walker.canBoard(unit.id);
  }
  enter() {
    this.audio.unlock();
    const unit = this.bank.findBoardable(this.playerFloor);
    if (!unit) {
      this.log("まだ乗車できません。停止とドア開を待ってください");
      return;
    }
    if (!this.walker.canBoard(unit.id)) {
      this.log(`${unit.id}号機の前まで歩いてから乗車してください`);
      return;
    }
    this.walker.deactivate();
    this.syncActiveUnit(unit);
    this.inside = true;
    this.camera.setCabin();
    document
      .querySelectorAll<HTMLButtonElement>("#views button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.view === "front")),
      );
    this.boardingCloseTimer = null;
    this.elevator.extendDoorHold(3.0);
    this.log(`${this.playerFloor}Fから${unit.id}号機へ乗車`);
  }
  exit() {
    if (!this.inside || !this.doors.isBoardable()) return;
    this.playerFloor = Math.round(this.elevator.position);
    this.inside = false;
    this.boardingCloseTimer = null;
    this.camera.setHall(this.playerFloor);
    this.log(`${this.playerFloor}Fで降車`);
  }
  selectFloor(floor: number) {
    this.audio.unlock();
    if (!this.inside) return;
    if (!this.config.isServed(floor, this.bank.activeId)) {
      this.log(`${floor}Fは${this.bank.activeId}号機の通過階です`);
      return;
    }
    this.boardingCloseTimer = null;
    this.elevator.request(floor, "car");
    this.doors.close();
    this.elevator.state = "DOOR";
    this.log(`かご呼び ${floor}F`);
  }
  openDoor() {
    if (
      this.inside &&
      Math.abs(this.elevator.position - Math.round(this.elevator.position)) <
        0.08 &&
      this.elevator.commandOpen()
    )
      this.log("開ボタン・保持時間延長");
  }
  closeDoor() {
    if (this.inside) {
      this.elevator.commandClose();
      this.log("閉ボタン");
    }
  }
  jump(floor: number) {
    if (this.inside) return;
    this.boardingCloseTimer = null;
    this.doors.forceClosed();
    this.playerFloor = floor;
    this.camera.setHall(floor);
    this.log(`試験用移動 ${floor}F`);
  }
  setSpeed(v: number) {
    this.clock.setScale(v);
    this.log(`時間倍率 ×${v}`);
  }
  scheduleDesignUpdate(kind = "geometry") {
    const result = this.config.validate();
    this.ui.updateValidation();
    if (kind === "motion") {
      this.saveDesignSettings();
      this.bank.applyMotion(this.config);
      this.ui.update();
      return;
    }
    if (!result.ok) return;
    this.saveDesignSettings();
    if (this.designTimer !== null) clearTimeout(this.designTimer);
    this.designTimer = setTimeout(
      () => this.rebuildFromDesign(),
      kind === "building" ? 420 : 180,
    );
  }
  rebuildFromDesign() {
    const result = this.config.validate();
    if (!result.ok) return;
    this.inside = false;
    this.boardingCloseTimer = null;
    this.playerFloor = 1;
    this.destroySimulation();
    this.createSimulation();
    this.lastVisualSignature = "";
    this.ui.buildDynamicFloors();
    this.ui.updateDesignValues();
    this.ui.updateValidation();
    this.log(
      `リアルタイム再生成：${this.config.floors}階・${this.config.capacity}人・最高${this.config.maxSpeed.toFixed(2)}m/s`,
    );
  }
  resetDesign() {
    this.config.reset();
    this.saveDesignSettings();
    this.ui.updateDesignValues();
    this.ui.updateValidation();
    this.scheduleDesignUpdate("building");
  }
  loop(now: number) {
    requestAnimationFrame((t) => this.loop(t));
    if (now - this.lastRender < this.frameInterval) return;
    const elapsed = now - this.lastRender;
    this.lastRender = now - (elapsed % this.frameInterval);
    const dt = this.clock.tick(now);
    const steps = Math.max(1, Math.min(12, Math.ceil(dt.sim / (1 / 60))));
    const step = dt.sim / steps;
    for (let i = 0; i < steps; i++) {
      this.automaticOperation.update(step);
      this.bank.update(step);
      this.passengers.update(step);
    }
    this.walker?.update(dt.sim);
    this.camera.update();
    this.exterior.follow(this.camera.camera);
    const units = this.config.panorama.units;
    this.exterior.root.visible = this.inside
      ? units[this.bank.activeId].mode !== "standard" &&
        (this.camera.view !== "front" ||
          units[this.bank.activeId].mode === "wide")
      : units.A.mode !== "standard" || units.B.mode !== "standard";
    this.audio.updateMotor(
      this.inside ? this.elevator.velocity : 0,
      this.inside ? this.elevator.acceleration : 0,
      this.inside ? this.elevator.direction : 0,
      this.config.motionPreset,
      this.config.maxSpeed,
      this.inside,
    );
    for (const unit of this.bank.units.values()) {
      unit.car.setTravelIndicator(
        unit.controller.position,
        unit.controller.direction,
      );
      this.building.setTravelIndicator(
        unit.controller.position,
        unit.controller.direction,
        unit.id,
      );
    }
    this.sync3DButtonLights();
    this.ui.update();
    const views = document.getElementById("views")!,
      hideViews =
        !this.inside || !document.getElementById("portraitFloorSheet")!.hidden;
    if (views.hidden !== hideViews) views.hidden = hideViews;
    const flashPhase =
      performance.now() < this.elevator.arrivalFlashUntil
        ? Math.floor(performance.now() / 250) % 2
        : -1;
    const bankSignature = [...this.bank.units.values()]
      .map(
        (u) =>
          `${u.id}:${u.controller.position.toFixed(4)}:${u.doors.progress.toFixed(4)}:${u.controller.target}:${u.controller.arrivalFloor}`,
      )
      .join("|");
    const walkSignature = this.walker?.active
        ? `${this.walker.position.x.toFixed(2)}:${this.walker.position.z.toFixed(2)}:${this.walker.yaw.toFixed(2)}`
        : "off",
      hallFocus = this.camera.hallFocus || "all";
    const visualSignature = `${bankSignature}|${this.camera.mode}|${this.camera.floor}|${hallFocus}|${this.inside}|${flashPhase}|${walkSignature}|${this.building.materialLibrary.version}|${this.passengerRenderer.version}`;
    if (
      this.sceneManager.needsRender ||
      visualSignature !== this.lastVisualSignature
    ) {
      this.sceneManager.render(this.camera.camera);
      this.lastVisualSignature = visualSignature;
      this.fpsFrames++;
    }
    if (now - this.fpsTime >= 1000) {
      this.displayFps = Math.round(
        (this.fpsFrames * 1000) / (now - this.fpsTime),
      );
      this.fpsFrames = 0;
      this.fpsTime = now;
      this.ui.updatePerformance();
    }
  }
}
addEventListener("DOMContentLoaded", () => new ElevatorApp());
new PwaManager({ serviceWorkerUrl: "../service-worker.js" });

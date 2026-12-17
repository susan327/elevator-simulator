import * as THREE from "three";

import { ControlPanelLayout } from "./ControlPanelLayout.ts";

export class ElevatorGeometryConfig {
  declare system: import("../config/ElevatorSystemConfig.ts").ElevatorSystemConfig;
  constructor(
    systemConfig: import("../config/ElevatorSystemConfig.ts").ElevatorSystemConfig,
  ) {
    this.system = systemConfig;
  }
  get carHeight() {
    return this.system.carHeight;
  }
  get carWidth() {
    return this.system.carWidth;
  }
  get carDepth() {
    return this.system.carDepth;
  }
  get doorTotalWidth() {
    return this.system.doorWidth;
  }
  get doorPanelTotalWidth() {
    return this.doorTotalWidth + Math.max(0.12, this.doorTotalWidth * 0.14);
  }
  get doorLeafWidth() {
    return this.doorPanelTotalWidth / 2;
  }
  get doorHeight() {
    return this.system.doorHeight;
  }
  get windowWidth() {
    return this.system.windowWidth;
  }
  get windowHeight() {
    return this.system.windowHeight;
  }
  get windowTop() {
    return this.doorHeight - this.system.windowTopMargin;
  }
  get frameSide() {
    return THREE.MathUtils.clamp(this.doorTotalWidth * 0.16, 0.13, 0.19);
  }
  get frameTop() {
    return THREE.MathUtils.clamp(this.doorHeight * 0.075, 0.14, 0.19);
  }
  get pocketClearance() {
    return 0.04;
  }
  get pocketWidth() {
    return this.doorLeafWidth + this.pocketClearance * 2;
  }
  get pocketCenterX() {
    return this.doorPanelTotalWidth / 2 + this.pocketWidth / 2;
  }
  get frameOuterWidth() {
    return this.doorPanelTotalWidth + this.frameSide * 2;
  }
  get frameOuterHeight() {
    return this.doorHeight + this.frameTop;
  }
  get openingWithPockets() {
    return this.frameOuterWidth + this.pocketWidth * 2;
  }
  get controlPanelColumns() {
    return ControlPanelLayout.forCount(
      this.system.servedFloors?.length ?? this.system.floors,
    ).columns;
  }
  get controlPanelWidth() {
    return ControlPanelLayout.forCount(
      this.system.servedFloors?.length ?? this.system.floors,
    ).panelWidth;
  }
  get controlPanelSideWidth() {
    return this.controlPanelWidth + 0.1;
  }
  get doorCenterX() {
    return 0;
  }
  get minimumCarWidth() {
    return this.frameOuterWidth + this.controlPanelSideWidth * 2;
  }
  get cabinDoorZ() {
    return 1.27;
  }
  get hallDoorZ() {
    return this.cabinDoorZ + 0.14;
  }
}

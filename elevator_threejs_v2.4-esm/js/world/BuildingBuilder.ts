type HallButton = THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
import * as THREE from "three";
import { OfficeFloorCatalog } from "./OfficeFloorCatalog.js";
import { FloorSceneBuilder } from "./FloorSceneBuilder.js";
import { MaterialLibrary } from "./MaterialLibrary.js";
import { FloorLayoutCatalog } from "../config/FloorLayoutCatalog.js";

export class BuildingBuilder {
  declare scene: THREE.Scene;
  declare floors: number;
  declare floorHeight: number;
  declare geometryConfig: import("../elevator/ElevatorGeometryConfig.ts").ElevatorGeometryConfig;
  declare floorService: import("../config/FloorServiceConfig.ts").FloorServiceConfig;
  declare shaftIds: import("../elevator/ElevatorBank.ts").UnitId[];
  declare elevatorPositions: Record<string, number>;
  declare materialLibrary: MaterialLibrary;
  declare floorSceneBuilder: FloorSceneBuilder;
  declare group: THREE.Group;
  declare hallDoors: Record<
    string,
    {
      group: THREE.Group;
      left: THREE.Group;
      right: THREE.Group;
      progress?: number;
    }[]
  >;
  declare shaftBacks: Record<string, THREE.Group[]>;
  declare hallButtons: Record<string, (Record<string, HallButton> | null)[]>;
  declare hallIndicators: Record<string, THREE.Mesh[]>;
  declare interiorDoors: Record<number, Record<string, THREE.Object3D>>;
  declare floorGroups: THREE.Group[];
  declare interactiveObjects: THREE.Object3D[];
  declare shaftWidth: number;
  declare shaftCenters: Record<string, number>;
  declare visibleFloorRange: string;
  constructor(
    scene: THREE.Scene,
    {
      floors = 20,
      floorHeight = 3.6,
      geometryConfig = null as
        | import("../elevator/ElevatorGeometryConfig.js").ElevatorGeometryConfig
        | null,
      floorService = null as
        import("../config/FloorServiceConfig.ts").FloorServiceConfig | null,
    } = {},
  ) {
    this.scene = scene;
    this.floors = floors;
    this.floorHeight = floorHeight;
    if (!geometryConfig || !floorService)
      throw new Error("Missing building configuration");
    this.geometryConfig = geometryConfig;
    this.floorService = floorService;
    this.shaftIds = ["A", "B"];
    this.elevatorPositions = { A: NaN, B: NaN };
    this.materialLibrary = new MaterialLibrary();
    this.floorSceneBuilder = new FloorSceneBuilder(this);
    this.group = new THREE.Group();
    scene.add(this.group);
    this.hallDoors = { A: [], B: [] };
    this.shaftBacks = { A: [], B: [] };
    this.hallButtons = { A: [], B: [] };
    this.hallIndicators = { A: [], B: [] };
    this.interiorDoors = {};
    this.floorGroups = [];
    this.interactiveObjects = [];
    this.build();
    this.setVisibleFloor(1);
  }
  getShaftCenter(id: string) {
    return this.shaftCenters?.[id] ?? 0;
  }
  floorY(floor: number) {
    const exact = Number(floor);
    if (Number.isInteger(exact) && this.floorService) {
      const data = this.floorService.getFloor(exact);
      if (data) return data.elevation;
    }
    return (exact - 1) * this.floorHeight;
  }
  mat(color: THREE.ColorRepresentation, props = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.78,
      metalness: 0.04,
      ...props,
    });
  }
  box(
    w: number,
    h: number,
    d: number,
    color: THREE.ColorRepresentation,
    x: number,
    y: number,
    z: number,
    props: THREE.MeshStandardMaterialParameters & {
      materialName?: string | null;
    } = {},
    parent = this.group,
  ) {
    const { materialName, ...materialProps } = props;
    const material = materialName
      ? (this.materialLibrary.get(materialName) ??
        this.mat(color, materialProps))
      : this.mat(color, materialProps);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    parent.add(mesh);
    return mesh;
  }
  shaftCurtain(
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    parent = this.group,
  ) {
    const group = new THREE.Group(),
      material = new THREE.MeshBasicMaterial({
        color: 0x000000,
        side: THREE.FrontSide,
        toneMapped: false,
      }),
      make = () => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, 1), material);
        mesh.renderOrder = 1;
        group.add(mesh);
        return mesh;
      };
    group.position.set(x, y - h / 2, z);
    group.userData = { height: h, bottom: make(), top: make() };
    parent.add(group);
    return group;
  }
  label(
    text: string,
    w: number,
    h: number,
    parent: THREE.Group,
    x = 0,
    y = 0,
    z = 0.061,
    color = "#182027",
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 150px sans-serif";
    ctx.fillText(String(text), 128, 132);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  sign(
    text: string,
    w: number,
    h: number,
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    background = "#17212a",
    foreground = "#e8f2fa",
    fontSize = 58,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 192;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 768, 192);
    ctx.strokeStyle = "#71869a";
    ctx.lineWidth = 8;
    ctx.strokeRect(7, 7, 754, 178);
    ctx.fillStyle = foreground;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${fontSize}px sans-serif`;
    ctx.fillText(text, 384, 100);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: texture }),
    );
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  makeTravelIndicator(
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    w = 1.3,
    h = 0.26,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.position.set(x, y, z);
    mesh.userData = { canvas, texture, text: "" };
    parent.add(mesh);
    this.drawTravelIndicator(mesh, 1, 0);
    return mesh;
  }
  drawTravelIndicator(mesh: THREE.Mesh, floor: number, direction: number) {
    const text = `${direction > 0 ? "▲" : direction < 0 ? "▼" : "■"}  ${Math.max(1, Math.min(this.floors, Math.round(floor)))}F`;
    if (mesh.userData.text === text) return;
    mesh.userData.text = text;
    const ctx = mesh.userData.canvas.getContext("2d")!;
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = "#ffd468";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 72px sans-serif";
    ctx.fillText(text, 256, 66);
    mesh.userData.texture.needsUpdate = true;
  }
  setTravelIndicator(floor: number, direction: number, id = "A") {
    for (const indicator of this.hallIndicators[id] || [])
      if (indicator) this.drawTravelIndicator(indicator, floor, direction);
  }
  serviceFloorLabel(id: string) {
    const floors = this.geometryConfig?.system?.servedFloorsFor?.(id) || [];
    if (!floors.length) return "停止なし";
    if (floors.length === this.floors) return "各階";
    const parts = [];
    for (let i = 0; i < floors.length;) {
      let j = i;
      while (j + 1 < floors.length && floors[j + 1] === floors[j] + 1) j++;
      const count = j - i + 1;
      parts.push(
        count >= 3
          ? `${floors[i]}〜${floors[j]}`
          : floors.slice(i, j + 1).join("・"),
      );
      i = j + 1;
    }
    return `${parts.join("・")}F`;
  }
  dispose() {
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(
          (m: THREE.Material) => m.dispose(),
        );
      }
    });
    this.scene.remove(this.group);
  }
  makeDoorLeaf(parent: THREE.Group, side: "left" | "right", z = 0) {
    const leaf = new THREE.Group(),
      c = this.geometryConfig,
      width = c.doorLeafWidth,
      doorHeight = c.doorHeight;
    const windowTop = c.windowTop,
      windowBottom = Math.max(0.26, windowTop - c.windowHeight);
    const visibleWindowWidth = Math.min(c.windowWidth, width - 0.08),
      sideFill = Math.max(0.025, (width - visibleWindowWidth) / 2),
      metal = {
        metalness: 0.35,
        roughness: 0.2,
        emissive: 0x454a4d,
        emissiveIntensity: 0.18,
      };
    this.box(
      sideFill,
      doorHeight,
      0.11,
      0xd5dadd,
      -width / 2 + sideFill / 2,
      doorHeight / 2,
      0,
      metal,
      leaf,
    );
    this.box(
      sideFill,
      doorHeight,
      0.11,
      0xd5dadd,
      width / 2 - sideFill / 2,
      doorHeight / 2,
      0,
      metal,
      leaf,
    );
    this.box(
      visibleWindowWidth,
      windowBottom,
      0.11,
      0xd5dadd,
      0,
      windowBottom / 2,
      0,
      metal,
      leaf,
    );
    this.box(
      visibleWindowWidth,
      doorHeight - windowTop,
      0.11,
      0xd5dadd,
      0,
      windowTop + (doorHeight - windowTop) / 2,
      0,
      metal,
      leaf,
    );
    this.box(
      visibleWindowWidth,
      0.065,
      0.11,
      0xd5dadd,
      0,
      windowBottom + 0.032,
      0,
      metal,
      leaf,
    );
    this.box(
      visibleWindowWidth,
      0.065,
      0.11,
      0xd5dadd,
      0,
      windowTop - 0.032,
      0,
      metal,
      leaf,
    );
    this.box(
      0.012,
      doorHeight - 0.025,
      0.008,
      0x111417,
      side === "left" ? width / 2 - 0.006 : -width / 2 + 0.006,
      doorHeight / 2,
      0.061,
      { metalness: 0.18, roughness: 0.82 },
      leaf,
    );
    this.box(
      Math.max(0.06, visibleWindowWidth - 0.025),
      Math.max(0.12, windowTop - windowBottom - 0.095),
      0.028,
      0x020609,
      0,
      (windowBottom + windowTop) / 2,
      -0.055,
      {
        transparent: true,
        opacity: 0.04,
        roughness: 0.08,
        metalness: 0.02,
        side: THREE.DoubleSide,
      },
      leaf,
    );
    leaf.userData.closedX = side === "left" ? -width / 2 : width / 2;
    // 扉中心を戸袋中心へ合わせ、外枠の外へ突き抜けない。
    leaf.userData.openX = side === "left" ? -c.pocketCenterX : c.pocketCenterX;
    leaf.position.set(leaf.userData.closedX, 0, z);
    parent.add(leaf);
    return leaf;
  }
  floorProfile(f: number) {
    const signature = OfficeFloorCatalog.get(
      f,
      this.geometryConfig?.system?.buildingPreset,
    );
    if (signature) return signature;
    const names = [
      "",
      "MAIN ENTRANCE",
      "VISITOR RECEPTION",
      "SALES",
      "CUSTOMER SUCCESS",
      "HUMAN RESOURCES",
      "CONFERENCE CENTER",
      "FINANCE",
      "LEGAL",
      "GENERAL AFFAIRS",
      "TRAINING CENTER",
      "SKY LOBBY",
      "ENGINEERING",
      "PRODUCT DESIGN",
      "QUALITY LAB",
      "IT OPERATIONS",
      "SECURITY CENTER",
      "DATA & AI",
      "RESEARCH & DEVELOPMENT",
      "MARKETING",
      "PROJECT HUB",
      "SKY LOBBY",
      "GLOBAL BUSINESS",
      "CORPORATE STRATEGY",
      "CONSULTING",
      "INNOVATION LAB",
      "EXECUTIVE SUPPORT",
      "BOARD OFFICE",
      "EXECUTIVE OFFICE",
      "PRESIDENT OFFICE",
      "OBSERVATION LOUNGE",
    ];
    let type = "office",
      zone =
        f <= 10
          ? "LOW-RISE OFFICE"
          : f <= 20
            ? "MID-RISE OFFICE"
            : "HIGH-RISE OFFICE";
    if (f === 1) type = "lobby";
    else if (f === 11 || f === 21) type = "lounge";
    else if (f === 6 || f === 10 || f === 16 || f === 20 || f === 25)
      type = "meeting";
    else if (f === 30) type = "observation";
    else if (f >= 27) type = "executive";
    const palette =
      f === 1
        ? {
            wall: 0xe1d5c4,
            floor: 0xc9bca9,
            ceiling: 0xf1eadf,
            trim: 0x806f5c,
            accent: 0x8b7257,
          }
        : f === 11
          ? {
              wall: 0xcbd8d8,
              floor: 0xaebbbb,
              ceiling: 0xe6eeee,
              trim: 0x66797d,
              accent: 0x58747c,
            }
          : f === 21
            ? {
                wall: 0xc7d0dc,
                floor: 0xa7b0bd,
                ceiling: 0xe3e8ef,
                trim: 0x606c80,
                accent: 0x536785,
              }
            : f === 30
              ? {
                  wall: 0xb8cad5,
                  floor: 0x8e9fab,
                  ceiling: 0xdce8ed,
                  trim: 0x536978,
                  accent: 0x49677d,
                }
              : f >= 27
                ? {
                    wall: 0xd2c8d2,
                    floor: 0xaaa0aa,
                    ceiling: 0xe9e2e9,
                    trim: 0x736979,
                    accent: 0x655a70,
                  }
                : f >= 22
                  ? {
                      wall: 0xcbd3d6,
                      floor: 0xadb6ba,
                      ceiling: 0xe6ebed,
                      trim: 0x65747b,
                      accent: 0x536b78,
                    }
                  : f >= 12
                    ? {
                        wall: 0xd2d4cf,
                        floor: 0xb5b7b1,
                        ceiling: 0xe9ebe6,
                        trim: 0x707874,
                        accent: 0x65716f,
                      }
                    : {
                        wall: 0xd9d2c8,
                        floor: 0xbdb4a8,
                        ceiling: 0xeee9e1,
                        trim: 0x7b7063,
                        accent: 0x6d7b80,
                      };
    return { type, zone, name: names[f] || `${f}F OFFICE`, ...palette };
  }
  buildFloorScenery(lobby: THREE.Group, f: number, lobbyH: number) {
    const backZ = 9.95,
      { type, zone, name, accent } = this.floorProfile(f);
    const profile = this.floorProfile(f);
    if (this.floorSceneBuilder.build(lobby, f, lobbyH, profile)) return;

    this.box(
      10.8,
      2.55,
      0.1,
      accent,
      0,
      1.42,
      backZ - 0.18,
      { roughness: 0.88 },
      lobby,
    );
    this.box(
      3.1,
      0.38,
      0.08,
      0x12171d,
      0,
      2.75,
      backZ - 0.1,
      { roughness: 0.75 },
      lobby,
    );
    this.sign(
      `${f}F  ${name}`,
      3.0,
      0.34,
      lobby,
      0,
      2.75,
      backZ - 0.045,
      "#111820",
      "#f0d994",
    );
    this.box(
      0.12,
      2.55,
      5.2,
      accent,
      -5.45,
      1.42,
      7.35,
      { roughness: 0.86 },
      lobby,
    );
    this.box(
      0.12,
      2.55,
      5.2,
      accent,
      5.45,
      1.42,
      7.35,
      { roughness: 0.86 },
      lobby,
    );
    this.box(
      1.05,
      2.18,
      0.1,
      0x30383f,
      -4.15,
      1.09,
      9.7,
      { metalness: 0.18, roughness: 0.48 },
      lobby,
    );
    this.box(
      1.05,
      2.18,
      0.1,
      0x30383f,
      4.15,
      1.09,
      9.7,
      { metalness: 0.18, roughness: 0.48 },
      lobby,
    );
    this.box(
      0.18,
      0.04,
      4.8,
      0xf4e2bd,
      -3.15,
      lobbyH - 0.25,
      7.15,
      { emissive: 0x8a5c25, emissiveIntensity: 1.15 },
      lobby,
    );
    this.box(
      0.18,
      0.04,
      4.8,
      0xf4e2bd,
      3.15,
      lobbyH - 0.25,
      7.15,
      { emissive: 0x8a5c25, emissiveIntensity: 1.15 },
      lobby,
    );

    if (type === "lobby") {
      this.box(
        3.8,
        0.85,
        0.9,
        0x71533d,
        0,
        0.43,
        7.8,
        { roughness: 0.72 },
        lobby,
      );
      this.box(
        1.0,
        1.35,
        0.55,
        0x304d2e,
        -4.0,
        0.68,
        7.7,
        { roughness: 0.85 },
        lobby,
      );
      this.box(
        1.0,
        1.35,
        0.55,
        0x304d2e,
        4.0,
        0.68,
        7.7,
        { roughness: 0.85 },
        lobby,
      );
      this.box(
        2.2,
        0.08,
        0.7,
        0xc9dce2,
        -3.5,
        1.48,
        9.54,
        { transparent: true, opacity: 0.28, roughness: 0.08 },
        lobby,
      );
      this.box(
        2.2,
        0.08,
        0.7,
        0xc9dce2,
        3.5,
        1.48,
        9.54,
        { transparent: true, opacity: 0.28, roughness: 0.08 },
        lobby,
      );
    } else if (type === "clinic") {
      this.box(
        4.8,
        0.92,
        0.68,
        0xe7eeeb,
        0,
        0.46,
        8.85,
        { roughness: 0.78 },
        lobby,
      );
      this.box(
        3.8,
        0.08,
        0.58,
        0x79a69e,
        0,
        0.94,
        8.72,
        { roughness: 0.55 },
        lobby,
      );
      for (const x of [-3.8, -2.55, 2.55, 3.8]) {
        this.box(
          0.82,
          0.48,
          0.64,
          0x789b95,
          x,
          0.24,
          7.65,
          { roughness: 0.82 },
          lobby,
        );
        this.box(
          0.82,
          0.72,
          0.1,
          0x91b2ac,
          x,
          0.6,
          7.94,
          { roughness: 0.82 },
          lobby,
        );
      }
      this.sign(
        "RECEPTION  /  EXAMINATION",
        4.2,
        0.38,
        lobby,
        0,
        1.7,
        9.58,
        "#e8f2ef",
        "#315b55",
      );
    } else if (type === "hotel") {
      for (const x of [-4.2, -2.1, 0, 2.1, 4.2]) {
        this.box(
          1.55,
          2.18,
          0.12,
          0x6e5948,
          x,
          1.1,
          9.58,
          { roughness: 0.62 },
          lobby,
        );
        this.box(
          0.07,
          0.07,
          0.04,
          0xd6b56e,
          x + 0.48,
          1.05,
          9.49,
          { metalness: 0.65, roughness: 0.2 },
          lobby,
        );
      }
      this.box(
        8.8,
        0.1,
        0.78,
        0x8d7964,
        0,
        0.08,
        8.25,
        { roughness: 0.88 },
        lobby,
      );
    } else if (type === "meeting") {
      this.box(
        4.6,
        0.12,
        1.45,
        0x76644f,
        0,
        0.78,
        7.8,
        { roughness: 0.72 },
        lobby,
      );
      for (let x = -1.8; x <= 1.8; x += 1.2) {
        this.box(
          0.52,
          0.7,
          0.52,
          0x39434d,
          x,
          0.35,
          6.85,
          { roughness: 0.7 },
          lobby,
        );
        this.box(
          0.52,
          0.7,
          0.52,
          0x39434d,
          x,
          0.35,
          8.75,
          { roughness: 0.7 },
          lobby,
        );
      }
      this.box(
        2.5,
        1.2,
        0.06,
        0x172534,
        0,
        1.55,
        9.61,
        { emissive: 0x183a58, emissiveIntensity: 0.42, roughness: 0.18 },
        lobby,
      );
      this.box(
        4.8,
        2.15,
        0.045,
        0xa7c5ce,
        0,
        1.38,
        9.5,
        { transparent: true, opacity: 0.18, roughness: 0.08 },
        lobby,
      );
    } else if (type === "lounge") {
      this.box(
        2.7,
        0.72,
        0.95,
        0x596a50,
        -2.3,
        0.36,
        7.9,
        { roughness: 0.82 },
        lobby,
      );
      this.box(
        2.7,
        0.72,
        0.95,
        0x596a50,
        2.3,
        0.36,
        7.9,
        { roughness: 0.82 },
        lobby,
      );
      this.box(
        1.4,
        0.25,
        0.75,
        0x755d43,
        0,
        0.25,
        7.5,
        { roughness: 0.75 },
        lobby,
      );
      for (let x = -4.2; x <= 4.2; x += 1.4)
        this.box(
          1.16,
          2.05,
          0.045,
          0x75a8be,
          x,
          1.42,
          9.54,
          { transparent: true, opacity: 0.32, roughness: 0.06 },
          lobby,
        );
    } else if (type === "cafe") {
      for (let x = -3; x <= 3; x += 2) {
        this.box(
          0.78,
          0.1,
          0.78,
          0x76533c,
          x,
          0.75,
          7.8,
          { roughness: 0.68 },
          lobby,
        );
        this.box(
          0.12,
          0.72,
          0.12,
          0x3a342e,
          x,
          0.36,
          7.8,
          { metalness: 0.2, roughness: 0.5 },
          lobby,
        );
      }
      this.box(
        4.6,
        0.95,
        0.72,
        0x5e4534,
        0,
        0.48,
        9.0,
        { roughness: 0.72 },
        lobby,
      );
    } else if (type === "executive") {
      this.box(
        3.2,
        0.82,
        1.05,
        0x4d4252,
        2.4,
        0.42,
        7.9,
        { roughness: 0.78 },
        lobby,
      );
      this.box(
        2.0,
        0.62,
        0.9,
        0x544735,
        -2.5,
        0.31,
        8.0,
        { roughness: 0.72 },
        lobby,
      );
      this.box(
        4.6,
        1.55,
        0.08,
        0x4b382c,
        0,
        1.35,
        9.55,
        { roughness: 0.58 },
        lobby,
      );
      this.box(
        1.2,
        0.72,
        0.08,
        0xd7bd86,
        0,
        1.48,
        9.49,
        { metalness: 0.12, roughness: 0.4 },
        lobby,
      );
    } else if (type === "observation") {
      for (let x = -4.5; x <= 4.5; x += 1.5)
        this.box(
          1.22,
          2.2,
          0.05,
          0x7fb3ca,
          x,
          1.35,
          backZ - 0.12,
          {
            transparent: true,
            opacity: 0.34,
            roughness: 0.08,
            metalness: 0.02,
          },
          lobby,
        );
      this.box(
        4.0,
        0.55,
        0.85,
        0x40566a,
        0,
        0.28,
        7.9,
        { roughness: 0.78 },
        lobby,
      );
    } else {
      const deskColor = [0x59656e, 0x67625d, 0x53636a][f % 3],
        partitionColor = [0xa9b5ba, 0xb9b0a5, 0x9fadb0][f % 3];
      for (let x = -4; x <= 4; x += 2) {
        this.box(
          1.35,
          0.72,
          0.72,
          deskColor,
          x,
          0.36,
          7.8,
          { roughness: 0.82 },
          lobby,
        );
        this.box(
          0.08,
          1.15,
          0.75,
          partitionColor,
          x,
          0.92,
          8.2,
          { roughness: 0.88 },
          lobby,
        );
      }
      if (f % 2 === 0)
        this.box(
          2.3,
          0.08,
          0.62,
          accent,
          2.8,
          1.18,
          9.25,
          { roughness: 0.72 },
          lobby,
        );
      else
        this.box(
          2.3,
          0.08,
          0.62,
          accent,
          -2.8,
          1.18,
          9.25,
          { roughness: 0.72 },
          lobby,
        );
      this.box(
        2.0,
        1.65,
        0.045,
        0xa9c5cc,
        -3.15,
        1.42,
        9.52,
        { transparent: true, opacity: 0.2, roughness: 0.07 },
        lobby,
      );
      this.box(
        2.0,
        1.65,
        0.045,
        0xa9c5cc,
        3.15,
        1.42,
        9.52,
        { transparent: true, opacity: 0.2, roughness: 0.07 },
        lobby,
      );
      for (let x = -4; x <= 4; x += 2)
        this.box(
          0.48,
          0.3,
          0.035,
          0x18242e,
          x,
          1.05,
          7.39,
          { emissive: 0x17364a, emissiveIntensity: 0.35, roughness: 0.25 },
          lobby,
        );
    }
    lobby.userData.floorVisualType = type;
    lobby.userData.floorZone = zone;
  }
  buildInteriorLayout(
    lobby: THREE.Group,
    f: number,
    profile: Parameters<FloorSceneBuilder["build"]>[3] & { type: string },
    lobbyH: number,
  ) {
    const layout = FloorLayoutCatalog.get(
      this.geometryConfig?.system?.buildingPreset || "custom",
      f,
      profile,
    );
    lobby.userData.floorLayout = layout;
    this.interiorDoors[f] = {};
    for (const blocker of layout.blockers) {
      const b = blocker.bounds,
        w = b.maxX - b.minX,
        d = b.maxZ - b.minZ;
      this.box(
        w,
        2.28,
        d,
        profile.wall,
        (b.minX + b.maxX) / 2,
        1.14,
        (b.minZ + b.maxZ) / 2,
        { roughness: 0.91 },
        lobby,
      );
    }
    for (const portal of layout.portals.filter((x) => x.kind === "door")) {
      this.box(
        1.06,
        0.1,
        0.16,
        profile.trim,
        portal.x,
        2.24,
        portal.z,
        { metalness: 0.12, roughness: 0.58 },
        lobby,
      );
      const door = this.box(
        0.94,
        2.08,
        0.075,
        profile.accent,
        portal.x,
        1.04,
        portal.z - 0.02,
        { metalness: 0.18, roughness: 0.48 },
        lobby,
      );
      this.interiorDoors[f][portal.target] = door;
      this.sign(
        portal.target === "left-room" ? "01" : "02",
        0.42,
        0.18,
        lobby,
        portal.x,
        2.05,
        portal.z - 0.09,
        "#182027",
        "#f3d99b",
      );
    }
    this.box(
      10.7,
      0.035,
      0.08,
      profile.trim,
      0,
      0.025,
      4.35,
      { roughness: 0.72 },
      lobby,
    );
    this.box(
      10.7,
      0.035,
      0.08,
      profile.accent,
      0,
      0.027,
      7.12,
      { roughness: 0.72 },
      lobby,
    );
  }
  private shaftWalls = new Map<string, THREE.Mesh[]>();
  setShaftOpening(id: string, mode: "standard" | "rear" | "wide") {
    this.shaftWalls
      .get(id)
      ?.forEach(
        (wall, i) =>
          (wall.visible = i === 0 ? mode === "standard" : mode !== "wide"),
      );
  }
  build() {
    const total = this.floorHeight * this.floors,
      c = this.geometryConfig,
      shaftW = Math.max(3.0, c.carWidth + 0.95),
      shaftD = Math.max(2.6, c.carDepth + 0.85),
      half = shaftW / 2,
      spacing = shaftW + 0.42;
    this.shaftWidth = shaftW;
    this.shaftCenters = { A: -spacing / 2, B: spacing / 2 };
    for (const id of this.shaftIds) {
      const x = this.shaftCenters[id];
      const walls: THREE.Mesh[] = [];
      this.shaftWalls.set(id, walls);
      walls.push(
        this.box(
          shaftW,
          total,
          0.35,
          0x090c10,
          x,
          total / 2 - this.floorHeight / 2,
          -shaftD / 2,
          { roughness: 1 },
        ),
      );
      walls.push(
        this.box(
          0.28,
          total,
          shaftD,
          0x171c22,
          x - half,
          total / 2 - this.floorHeight / 2,
          0,
          { roughness: 0.95 },
        ),
      );
      walls.push(
        this.box(
          0.28,
          total,
          shaftD,
          0x171c22,
          x + half,
          total / 2 - this.floorHeight / 2,
          0,
          { roughness: 0.95 },
        ),
      );
      this.box(
        0.12,
        total,
        0.12,
        0x747d84,
        x - c.carWidth / 2 - 0.2,
        total / 2 - this.floorHeight / 2,
        -0.45,
        { metalness: 0.82, roughness: 0.18 },
      );
      this.box(
        0.12,
        total,
        0.12,
        0x747d84,
        x + c.carWidth / 2 + 0.2,
        total / 2 - this.floorHeight / 2,
        -0.45,
        { metalness: 0.82, roughness: 0.18 },
      );
    }
    for (let f = 1; f <= this.floors; f++) this.buildFloor(f);
  }
  buildFloor(f: number) {
    const y = this.floorY(f),
      c = this.geometryConfig,
      lobby = new THREE.Group(),
      profile = this.floorProfile(f);
    lobby.position.y = y;
    this.group.add(lobby);
    this.floorGroups[f] = lobby;
    const { wall, trim } = profile,
      openingW = c.frameOuterWidth,
      openingH = c.frameOuterHeight,
      lobbyH = this.floorHeight,
      doorXs = this.shaftIds.map((id: string) => this.shaftCenters[id]);
    const floorMaterial =
      ("material" in profile ? profile.material : null) ||
      (f === 1 ? "entranceStone" : null);
    this.box(
      16.5,
      0.22,
      8.8,
      profile.floor,
      0,
      -0.11,
      5.85,
      { roughness: 0.92, materialName: floorMaterial },
      lobby,
    );
    this.box(
      16.5,
      0.22,
      8.8,
      profile.ceiling,
      0,
      lobbyH - 0.11,
      5.85,
      { roughness: 0.96 },
      lobby,
    );
    this.box(
      16.5,
      lobbyH,
      0.24,
      wall,
      0,
      lobbyH / 2,
      10.2,
      { roughness: 0.94 },
      lobby,
    );
    const facadeHalf = 8.25,
      edges = [
        -facadeHalf,
        doorXs[0] - openingW / 2,
        doorXs[0] + openingW / 2,
        doorXs[1] - openingW / 2,
        doorXs[1] + openingW / 2,
        facadeHalf,
      ];
    for (const [a, b] of [
      [edges[0], edges[1]],
      [edges[2], edges[3]],
      [edges[4], edges[5]],
    ])
      this.box(
        b - a,
        lobbyH,
        0.18,
        wall,
        (a + b) / 2,
        lobbyH / 2,
        1.48,
        { roughness: 0.92 },
        lobby,
      );
    for (const doorX of doorXs) {
      this.box(
        openingW,
        Math.max(0.15, lobbyH - openingH),
        0.18,
        wall,
        doorX,
        openingH + (lobbyH - openingH) / 2,
        1.48,
        { roughness: 0.92 },
        lobby,
      );
      this.box(
        c.frameSide,
        openingH,
        0.22,
        trim,
        doorX - openingW / 2 + c.frameSide / 2,
        openingH / 2,
        1.59,
        { roughness: 0.55, metalness: 0.14 },
        lobby,
      );
      this.box(
        c.frameSide,
        openingH,
        0.22,
        trim,
        doorX + openingW / 2 - c.frameSide / 2,
        openingH / 2,
        1.59,
        { roughness: 0.55, metalness: 0.14 },
        lobby,
      );
      this.box(
        openingW,
        c.frameTop,
        0.22,
        trim,
        doorX,
        openingH - c.frameTop / 2,
        1.59,
        { roughness: 0.55, metalness: 0.14 },
        lobby,
      );
      this.box(
        openingW - 0.08,
        0.1,
        0.28,
        0x454442,
        doorX,
        -0.05,
        1.54,
        { roughness: 0.75, metalness: 0.12 },
        lobby,
      );
    }
    for (let gx = -5.4; gx <= 5.4; gx += 1.35)
      this.box(
        0.025,
        0.018,
        8.2,
        0x8d857b,
        gx,
        0.015,
        5.9,
        { roughness: 1 },
        lobby,
      );
    for (let gz = 2.0; gz <= 9.6; gz += 1.25)
      this.box(
        12.8,
        0.018,
        0.025,
        0x8d857b,
        0,
        0.017,
        gz,
        { roughness: 1 },
        lobby,
      );
    this.buildFloorScenery(lobby, f, lobbyH);
    this.buildInteriorLayout(lobby, f, profile, lobbyH);
    this.box(
      0.58,
      1.05,
      0.58,
      0x493327,
      -3.75,
      0.52,
      6.7,
      { roughness: 0.9 },
      lobby,
    );
    this.box(
      0.85,
      0.64,
      0.85,
      0x3c6038,
      -3.75,
      1.23,
      6.7,
      { roughness: 0.82 },
      lobby,
    );
    for (let i = -2; i <= 2; i++)
      this.box(
        0.42,
        0.045,
        0.42,
        0xf4e1c5,
        i * 2.25,
        lobbyH - 0.23,
        5.1,
        { emissive: 0x7a4b18, emissiveIntensity: 1.35 },
        lobby,
      );
    // 乗場扉は壁内へ収納し、正面から戸袋の柱が見えない構成にする。
    for (const id of this.shaftIds) {
      const doorX = this.shaftCenters[id],
        doorGroup = new THREE.Group();
      doorGroup.position.set(doorX, 0, c.hallDoorZ);
      lobby.add(doorGroup);
      const left = this.makeDoorLeaf(doorGroup, "left"),
        right = this.makeDoorLeaf(doorGroup, "right");
      this.hallDoors[id][f] = { group: doorGroup, left, right };
      this.shaftBacks[id][f] = this.shaftCurtain(
        c.doorPanelTotalWidth,
        c.doorHeight,
        doorX,
        c.doorHeight / 2,
        c.cabinDoorZ - 0.12,
        lobby,
      );
      this.setHallDoorOpen(f, 0, id);
      this.box(
        1.38,
        0.42,
        0.1,
        0x0d0f12,
        doorX,
        openingH + 0.29,
        1.62,
        { metalness: 0.45, roughness: 0.23 },
        lobby,
      );
      const indicator = (this.hallIndicators[id][f] = this.makeTravelIndicator(
          lobby,
          doorX,
          openingH + 0.29,
          1.676,
          1.2,
          0.29,
        )),
        unitLabel = this.sign(
          `${id}号機`,
          1.06,
          0.28,
          lobby,
          doorX,
          openingH + 0.62,
          1.676,
          "#182027",
          "#f5db83",
          82,
        ),
        serviceLabel = this.sign(
          `停車 ${this.serviceFloorLabel(id)}`,
          1.72,
          0.27,
          lobby,
          doorX,
          openingH + 0.91,
          1.676,
          "#101820",
          "#e7f2f8",
          70,
        );
      for (const target of [indicator, unitLabel, serviceLabel]) {
        target.userData.interaction = { type: "hallFocus", elevatorId: id };
        this.interactiveObjects.push(target);
      }
    }
    for (const id of this.shaftIds)
      this.buildHallPanel(
        lobby,
        f,
        this.shaftCenters[id] + openingW / 2 + 0.28,
        id,
      );
  }

  makeInteractiveButton(
    parent: THREE.Group,
    {
      x,
      y,
      z,
      label,
      type,
      floor,
      direction,
      size = 0.15,
    }: {
      x: number;
      y: number;
      z: number;
      label: string;
      type: string;
      floor: number;
      direction: string;
      size?: number;
    },
  ) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    this.box(
      size * 1.5,
      size * 1.5,
      0.035,
      0x222930,
      0,
      0,
      0,
      { metalness: 0.55, roughness: 0.22 },
      group,
    );
    const face = this.box(
      size,
      size,
      0.045,
      0xc8d0d5,
      0,
      0,
      0.035,
      {
        metalness: 0.72,
        roughness: 0.2,
        emissive: 0x17242c,
        emissiveIntensity: 0.22,
      },
      group,
    );
    if (!(face.material instanceof THREE.MeshStandardMaterial))
      throw new Error("Missing button material");
    face.userData.labelMesh = this.label(
      label,
      size * 0.72,
      size * 0.72,
      group,
    );
    face.userData.interaction = { type, floor, direction, label };
    face.userData.buttonGroup = group;
    face.userData.baseEmissive = 0x17242c;
    this.interactiveObjects.push(face);
    return face as HallButton;
  }
  buildHallPanel(
    lobby: THREE.Group,
    f: number,
    panelX: number,
    elevatorId: string,
  ) {
    if (
      this.geometryConfig?.system &&
      !this.geometryConfig.system.isServed(f, elevatorId)
    ) {
      this.hallButtons[elevatorId][f] = null;
      return;
    }
    const dirs = [];
    if (f < this.floors) dirs.push("up");
    if (f > 1) dirs.push("down");
    const panelH = dirs.length === 2 ? 0.82 : 0.5;
    this.box(
      0.34,
      panelH,
      0.12,
      0x15181c,
      panelX,
      1.25,
      1.6,
      { metalness: 0.55, roughness: 0.24 },
      lobby,
    );
    const data: Record<string, HallButton> = {};
    dirs.forEach((dir, i) => {
      const y = dirs.length === 2 ? 1.43 - i * 0.34 : 1.25;
      data[dir] = this.makeInteractiveButton(lobby, {
        x: panelX,
        y,
        z: 1.69,
        label: dir === "up" ? "▲" : "▼",
        type: "hallCall",
        floor: f,
        direction: dir,
        size: 0.14,
      });
      data[dir].userData.interaction.elevatorId = elevatorId;
    });
    this.hallButtons[elevatorId][f] = data;
  }
  setHallCallLight(
    floor: number,
    direction: string,
    on: boolean,
    arriving = false,
    elevatorId: string | null = null,
  ) {
    for (const id of elevatorId ? [elevatorId] : this.shaftIds) {
      const b = this.hallButtons[id]?.[floor]?.[direction];
      if (!b) continue;
      b.material.emissive.setHex(on ? 0x8a3c00 : b.userData.baseEmissive);
      b.material.emissiveIntensity = on ? 1.7 : 0.22;
    }
  }
  setVisibleFloor(floor: number, radius = 0) {
    const active = Math.max(1, Math.min(this.floors, Math.round(floor))),
      range = Math.max(0, Math.round(radius)),
      key = `${active}:${range}`;
    if (this.visibleFloorRange === key) return;
    this.visibleFloorRange = key;
    for (let f = 1; f <= this.floors; f++)
      if (this.floorGroups[f])
        this.floorGroups[f].visible = Math.abs(f - active) <= range;
  }
  setCurtainPart(mesh: THREE.Mesh, height: number, centerY: number) {
    mesh.visible = height > 0.001;
    if (!mesh.visible) return;
    mesh.scale.y = height;
    mesh.position.y = centerY;
  }
  updateShaftAppearance(id: string, floor: number) {
    const d = this.hallDoors[id]?.[floor],
      back = this.shaftBacks[id]?.[floor];
    if (!d || !back) return;
    const h = back.userData.height,
      opening = (d.progress || 0) > 0.005;
    if (opening) {
      back.visible = false;
      return;
    }
    back.visible = true;
    const position = this.elevatorPositions[id];
    if (!Number.isFinite(position)) {
      this.setCurtainPart(back.userData.bottom, 0, 0);
      this.setCurtainPart(back.userData.top, h, h / 2);
      return;
    }
    const offsetY = this.floorY(position) - this.floorY(floor),
      carBottom = offsetY - 0.72,
      carTop = offsetY + this.geometryConfig.carHeight + 0.31,
      visibleBottom = THREE.MathUtils.clamp(carBottom, 0, h),
      visibleTop = THREE.MathUtils.clamp(carTop, 0, h);
    this.setCurtainPart(back.userData.bottom, visibleBottom, visibleBottom / 2);
    this.setCurtainPart(
      back.userData.top,
      h - visibleTop,
      (h + visibleTop) / 2,
    );
  }
  setHallDoorOpen(floor: number, progress: number, id = "A") {
    const d = this.hallDoors[id]?.[floor];
    if (!d) return;
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    d.progress = p;
    d.left.position.x = THREE.MathUtils.lerp(
      d.left.userData.closedX,
      d.left.userData.openX,
      p,
    );
    d.right.position.x = THREE.MathUtils.lerp(
      d.right.userData.closedX,
      d.right.userData.openX,
      p,
    );
    this.updateShaftAppearance(id, floor);
  }
  setInteriorDoorOpen(floor: number, target: string, open: boolean) {
    const door = this.interiorDoors[floor]?.[target];
    if (!door) return;
    door.visible = !open;
  }
  setElevatorPosition(id: string, floorPosition: number) {
    this.elevatorPositions[id] = floorPosition;
    for (let f = 1; f <= this.floors; f++) this.updateShaftAppearance(id, f);
  }
}

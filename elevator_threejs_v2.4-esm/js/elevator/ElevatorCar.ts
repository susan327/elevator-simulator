import * as THREE from "three";

import { ControlPanelLayout } from "./ControlPanelLayout.ts";

export class ElevatorCar {
  declare scene: THREE.Scene;
  declare building: import("../world/BuildingBuilder.ts").BuildingBuilder;
  declare config: import("../elevator/ElevatorGeometryConfig.ts").ElevatorGeometryConfig;
  declare id: string;
  declare shaftX: number;
  declare group: THREE.Group;
  declare travelIndicator: THREE.Mesh;
  declare interactiveObjects: THREE.Object3D[];
  declare carButtons: Map<
    number,
    THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  >;
  declare leftDoor: THREE.Group;
  declare rightDoor: THREE.Group;
  declare doorProgress: number;
  constructor(
    scene: THREE.Scene,
    building: import("../world/BuildingBuilder.ts").BuildingBuilder,
    geometryConfig: import("../elevator/ElevatorGeometryConfig.ts").ElevatorGeometryConfig,
    { id = "A", shaftX = 0 } = {},
  ) {
    this.scene = scene;
    this.building = building;
    this.config = geometryConfig;
    this.id = id;
    this.shaftX = shaftX;
    this.group = new THREE.Group();
    this.group.position.x = shaftX;
    this.group.userData.elevatorId = id;
    scene.add(this.group);
    this.group.position.y = building.floorY(1);
    this.build();
  }
  mat(color: THREE.ColorRepresentation, props = {}) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness: 0.44,
      metalness: 0.35,
      ...props,
    });
  }
  mesh(
    w: number,
    h: number,
    d: number,
    color: THREE.ColorRepresentation,
    x: number,
    y: number,
    z: number,
    props = {},
    parent = this.group,
  ) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      this.mat(color, props),
    );
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = false;
    parent.add(m);
    return m;
  }
  presencePanel(
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    color: THREE.ColorRepresentation,
  ) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.FrontSide,
        toneMapped: false,
      }),
    );
    mesh.position.set(x, y, z);
    this.rear.add(mesh);
    return mesh;
  }
  label(
    text: string | number,
    w: number,
    h: number,
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    color = "#f4f7f8",
    fontScale = 0.62,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${Math.round(canvas.height * fontScale)}px sans-serif`;
    ctx.fillText(String(text), canvas.width / 2, canvas.height / 2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    label.position.set(x, y, z);
    parent.add(label);
    return label;
  }
  makeTravelIndicator(
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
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
    mesh.rotation.y = Math.PI;
    mesh.userData = { canvas, texture, text: "" };
    parent.add(mesh);
    this.travelIndicator = mesh;
    this.setTravelIndicator(1, 0);
    return mesh;
  }
  setTravelIndicator(floor: number, direction: number) {
    const mesh = this.travelIndicator;
    if (!mesh) return;
    const text = `${direction > 0 ? "▲" : direction < 0 ? "▼" : "■"}  ${Math.max(1, Math.min(this.building.floors, Math.round(floor)))}F`;
    if (mesh.userData.text === text) return;
    mesh.userData.text = text;
    const ctx = mesh.userData.canvas.getContext("2d");
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = "#ffd468";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 72px sans-serif";
    ctx.fillText(text, 256, 66);
    mesh.userData.texture.needsUpdate = true;
  }
  disposeObject(root: THREE.Object3D) {
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m: THREE.Material) => m.dispose());
      }
    });
    while (root.children.length) root.remove(root.children[0]);
  }
  makeDoorLeaf(side: "left" | "right") {
    const c = this.config,
      leaf = new THREE.Group(),
      metal = { metalness: 0.74, roughness: 0.22 };
    const width = c.doorLeafWidth,
      rail = Math.min(0.12, width * 0.16),
      doorH = c.doorHeight;
    const windowTop = c.windowTop,
      windowBottom = Math.max(0.26, windowTop - c.windowHeight);
    const visibleWindowWidth = Math.min(
      c.windowWidth,
      width - rail * 2 - 0.035,
    );
    const sideFill = Math.max(0.025, (width - visibleWindowWidth) / 2);
    this.mesh(
      sideFill,
      doorH,
      0.1,
      0x162b43,
      -width / 2 + sideFill / 2,
      doorH / 2,
      0,
      metal,
      leaf,
    );
    this.mesh(
      sideFill,
      doorH,
      0.1,
      0x162b43,
      width / 2 - sideFill / 2,
      doorH / 2,
      0,
      metal,
      leaf,
    );
    this.mesh(
      visibleWindowWidth,
      windowBottom,
      0.1,
      0x162b43,
      0,
      windowBottom / 2,
      0,
      metal,
      leaf,
    );
    this.mesh(
      visibleWindowWidth,
      doorH - windowTop,
      0.1,
      0x162b43,
      0,
      windowTop + (doorH - windowTop) / 2,
      0,
      metal,
      leaf,
    );
    this.mesh(
      visibleWindowWidth,
      0.065,
      0.1,
      0x162b43,
      0,
      windowBottom + 0.032,
      0,
      metal,
      leaf,
    );
    this.mesh(
      visibleWindowWidth,
      0.065,
      0.1,
      0x162b43,
      0,
      windowTop - 0.032,
      0,
      metal,
      leaf,
    );
    this.mesh(
      0.012,
      doorH - 0.025,
      0.008,
      0x070b10,
      side === "left" ? width / 2 - 0.006 : -width / 2 + 0.006,
      doorH / 2,
      -0.055,
      { metalness: 0.14, roughness: 0.86 },
      leaf,
    );
    this.mesh(
      Math.max(0.06, visibleWindowWidth - 0.025),
      Math.max(0.12, windowTop - windowBottom - 0.095),
      0.028,
      0xb8c5ca,
      0,
      (windowBottom + windowTop) / 2,
      -0.055,
      {
        transparent: true,
        opacity: 0.2,
        roughness: 0.08,
        metalness: 0.02,
        side: THREE.DoubleSide,
      },
      leaf,
    );
    leaf.userData.closedX =
      c.doorCenterX + (side === "left" ? -width / 2 : width / 2);
    // 全開時は扉の中心を戸袋中心へ合わせ、外側へ突き抜けないようにする。
    leaf.userData.openX =
      c.doorCenterX + (side === "left" ? -c.pocketCenterX : c.pocketCenterX);
    leaf.position.set(leaf.userData.closedX, 0, c.cabinDoorZ);
    this.group.add(leaf);
    return leaf;
  }
  makeControlPanel(w: number, h: number, d: number) {
    const c = this.config,
      served =
        c.system?.servedFloorsFor?.(this.id) ||
        this.building.floorService?.servedNumbers ||
        Array.from({ length: this.building.floors }, (_, i) => i + 1);
    this.interactiveObjects = [];
    this.carButtons = new Map();
    const layout = ControlPanelLayout.forCount(served.length),
      cols = layout.columns,
      rows = layout.rows;
    const panelW = layout.panelWidth,
      availableH = Math.min(h - 0.64, layout.panelHeight),
      gridSpan = Math.max(0, availableH - 0.59),
      stepY = rows > 1 ? gridSpan / (rows - 1) : 0,
      cellW = (panelW - 0.06) / cols;
    const buttonSize = Math.max(
      0.04,
      Math.min(0.07, cellW * 0.66, rows > 1 ? stepY * 0.62 : 0.07),
    );
    // かご内からドアに向かって右側（Three.js座標では-X側）へ配置する。
    const panelLeftEdge = -w / 2 + 0.18,
      panelX = panelLeftEdge + panelW / 2;
    const panelCenterY = h / 2,
      panel = new THREE.Group();
    panel.position.set(panelX, panelCenterY, 1.03);
    panel.rotation.y = Math.PI;
    this.group.add(panel);
    this.mesh(
      panelW,
      availableH,
      0.085,
      0x1b1f23,
      0,
      0,
      0,
      { metalness: 0.48, roughness: 0.26 },
      panel,
    );
    this.mesh(
      panelW * 0.55,
      0.15,
      0.025,
      0x0b0d10,
      0,
      availableH / 2 - 0.13,
      0.055,
      { metalness: 0.25, roughness: 0.28 },
      panel,
    );
    served
      .slice()
      .reverse()
      .forEach((floor: number, index: number) => {
        const row = Math.floor(index / cols),
          col = index % cols,
          x = (col - (cols - 1) / 2) * cellW,
          y = availableH / 2 - 0.29 - row * stepY;
        const face = this.mesh(
          buttonSize,
          buttonSize,
          0.028,
          0xd2d9dd,
          x,
          y,
          0.075,
          {
            metalness: 0.72,
            roughness: 0.18,
            emissive: 0x15222a,
            emissiveIntensity: 0.2,
          },
          panel,
        );
        face.userData.labelMesh = this.label(
          floor,
          buttonSize * 0.94,
          buttonSize * 0.82,
          panel,
          x,
          y,
          0.092,
          "#090f13",
          0.92,
        );
        face.userData.interaction = {
          type: "carCall",
          floor,
          label: String(floor),
        };
        face.userData.baseEmissive = 0x15222a;
        this.interactiveObjects.push(face);
        this.carButtons.set(floor, face);
      });
    const doorY = -availableH / 2 + 0.11;
    const open = this.mesh(
      panelW * 0.34,
      0.07,
      0.028,
      0x78c786,
      -panelW * 0.2,
      doorY,
      0.075,
      { emissive: 0x183c22, emissiveIntensity: 0.55 },
      panel,
    );
    open.userData.interaction = { type: "doorOpen" };
    this.interactiveObjects.push(open);
    const close = this.mesh(
      panelW * 0.34,
      0.07,
      0.028,
      0xd6b16a,
      panelW * 0.2,
      doorY,
      0.075,
      { emissive: 0x4b3108, emissiveIntensity: 0.55 },
      panel,
    );
    close.userData.interaction = { type: "doorClose" };
    this.interactiveObjects.push(close);
    open.userData.labelMesh = this.label(
      "◀ 開 ▶",
      panelW * 0.3,
      0.046,
      panel,
      -panelW * 0.2,
      doorY,
      0.092,
      "#092414",
      0.56,
    );
    close.userData.labelMesh = this.label(
      "▶ 閉 ◀",
      panelW * 0.3,
      0.046,
      panel,
      panelW * 0.2,
      doorY,
      0.092,
      "#2a1b04",
      0.56,
    );
  }
  setCarCallLight(floor: number, on: boolean) {
    const b = this.carButtons?.get(Number(floor));
    if (!b) return;
    b.material.emissive.setHex(on ? 0x116f91 : b.userData.baseEmissive);
    b.material.emissiveIntensity = on ? 1.8 : 0.2;
  }

  private rear = new THREE.Group();
  private sides = new THREE.Group();
  private rearWindow = new THREE.Group();
  private sideWindows = new THREE.Group();
  // Approximate ceiling light reflections from view direction without a second render pass.
  private glass = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      tint: { value: new THREE.Color(0xe3f6ff) },
      density: { value: 0.035 },
      shine: { value: 0.12 },
    },
    vertexShader: `varying vec3 view,n;void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      view=-p.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `varying vec3 view,n;uniform vec3 tint;uniform float density,shine;
    void main(){
      vec3 v=normalize(view), normalV=normalize(n);
      vec3 r=reflect(-v,normalV);
      float edge=pow(1.-abs(dot(v,normalV)),3.);
      float light=(1.-smoothstep(.009,.035,abs(abs(r.x)-.32)))*smoothstep(.21,.61,r.y);
      gl_FragColor=vec4(mix(tint,vec3(1.,.89,.68),light),density+edge*.27+shine*light);
      #include <colorspace_fragment>
    }`,
  });
  setGlass(tint: "clear" | "blue" | "gray", night: boolean) {
    const u = this.glass.uniforms;
    u.tint.value.setHex(
      { clear: 0xd6efff, blue: 0x2578bd, gray: 0x1f2730 }[tint],
    );
    u.density.value = { clear: 0.025, blue: 0.17, gray: 0.23 }[tint];
    u.shine.value = night ? 0.19 : 0.095;
  }
  setPanorama(mode: "standard" | "rear" | "wide") {
    this.rear.visible = mode === "standard";
    this.sides.visible = mode !== "wide";
    this.rearWindow.visible = !this.rear.visible;
    this.sideWindows.visible = !this.sides.visible;
    this.building.setShaftOpening(this.id, mode);
  }
  private windowPanel(
    parent: THREE.Group,
    width: number,
    height: number,
    x: number,
    z: number,
    angle: number,
  ) {
    const frame = new THREE.Group();
    parent.add(frame);
    frame.position.set(x, 0, z);
    frame.rotation.y = angle;
    const steel = { metalness: 0.62, roughness: 0.24 };
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height - 0.16),
      this.glass,
    );
    pane.position.y = height / 2;
    frame.add(pane);
    for (const sign of [-1, 1]) {
      this.mesh(
        0.073,
        height,
        0.09,
        0x9faab1,
        sign * (width / 2 - 0.04),
        height / 2,
        0,
        steel,
        frame,
      );
      this.mesh(
        width,
        0.12,
        0.1,
        0x55616b,
        0,
        sign < 0 ? 0.06 : height - 0.06,
        0,
        steel,
        frame,
      );
      this.mesh(
        width - 0.14,
        0.018,
        0.11,
        0xc7aa81,
        0,
        sign < 0 ? 0.128 : height - 0.128,
        0,
        steel,
        frame,
      );
      this.mesh(
        0.035,
        0.055,
        0.12,
        0x92969a,
        sign * (width / 2 - 0.18),
        1.02,
        0.06,
        steel,
        frame,
      );
    }
    this.mesh(
      width - 0.14,
      0.048,
      0.055,
      0xc2cbd0,
      0,
      1.02,
      0.13,
      steel,
      frame,
    );
  }
  build() {
    const c = this.config,
      w = c.carWidth,
      h = c.carHeight,
      d = c.carDepth,
      frontZ = c.cabinDoorZ - 0.09,
      floorBackZ = -d / 2 - 0.02,
      floorFrontZ = c.cabinDoorZ + 0.04,
      fullFloorDepth = floorFrontZ - floorBackZ,
      fullFloorCenterZ = (floorFrontZ + floorBackZ) / 2;
    this.mesh(w, 0.16, fullFloorDepth, 0x766d63, 0, -0.08, fullFloorCenterZ, {
      roughness: 0.78,
      metalness: 0.06,
    });
    this.group.add(this.sides, this.rear, this.rearWindow, this.sideWindows);
    this.windowPanel(this.rearWindow, w, h, 0, -d / 2 + 0.06, 0);
    for (const sign of [-1, 1])
      this.windowPanel(
        this.sideWindows,
        fullFloorDepth,
        h,
        sign * (w / 2 - 0.06),
        fullFloorCenterZ,
        (-sign * Math.PI) / 2,
      );
    this.mesh(
      0.14,
      h,
      fullFloorDepth,
      0xb9ad9e,
      -w / 2 + 0.07,
      h / 2,
      fullFloorCenterZ,
      { roughness: 0.76, metalness: 0.07 },
      this.sides,
    );
    this.mesh(
      0.14,
      h,
      fullFloorDepth,
      0xb9ad9e,
      w / 2 - 0.07,
      h / 2,
      fullFloorCenterZ,
      { roughness: 0.76, metalness: 0.07 },
      this.sides,
    );
    this.mesh(
      w,
      h,
      0.14,
      0xd2c7b8,
      0,
      h / 2,
      -d / 2 + 0.07,
      {
        roughness: 0.84,
        metalness: 0.02,
      },
      this.rear,
    );
    // 乗場窓から見える暖色の内装面。無彩色の昇降路と、移動するかごを判別しやすくする。
    this.presencePanel(
      Math.max(0.72, w - 0.32),
      h - 0.24,
      0,
      h / 2 + 0.06,
      -d / 2 + 0.145,
      0x968a77,
    );
    this.presencePanel(
      0.026,
      h - 0.4,
      -c.doorLeafWidth / 2,
      h / 2 + 0.05,
      -d / 2 + 0.149,
      0xd6b36f,
    );
    this.presencePanel(
      0.026,
      h - 0.4,
      c.doorLeafWidth / 2,
      h / 2 + 0.05,
      -d / 2 + 0.149,
      0xd6b36f,
    );
    this.mesh(
      Math.max(0.8, w - 0.55),
      0.055,
      0.07,
      0x9c8d7c,
      0,
      1.02,
      -d / 2 + 0.13,
      { metalness: 0.65, roughness: 0.25 },
      this.rear,
    );
    this.setPanorama(c.system.panorama.units[this.id === "A" ? "A" : "B"].mode);
    this.mesh(
      Math.max(0.65, w * 0.48),
      0.045,
      Math.max(0.42, d * 0.34),
      0xffe0b1,
      0,
      h - 0.05,
      -0.15,
      {
        emissive: 0x9a571d,
        emissiveIntensity: 1.15,
        roughness: 0.35,
        metalness: 0.02,
      },
    );
    const cabinLight = new THREE.PointLight(0xffead2, 0.55, 4.2, 1.75);
    cabinLight.position.set(0, h - 0.58, -0.1);
    cabinLight.castShadow = false;
    this.group.add(cabinLight);

    // かご前面の内壁。扉開口以外を完全に覆い、上段構造や台車を見せない。
    const openingW = c.frameOuterWidth,
      openingH = c.frameOuterHeight,
      doorX = c.doorCenterX;

    // かご下部：戸口下エプロンと支持フレーム。乗場窓から通過するかごの下端を判別できる。
    this.mesh(
      c.doorPanelTotalWidth + 0.1,
      0.48,
      0.1,
      0x687178,
      doorX,
      -0.38,
      c.cabinDoorZ - 0.1,
      { metalness: 0.58, roughness: 0.34 },
    );
    this.mesh(Math.max(0.82, w - 0.34), 0.13, 0.3, 0x4b535a, 0, -0.65, 0.86, {
      metalness: 0.66,
      roughness: 0.3,
    });
    this.mesh(
      c.doorPanelTotalWidth - 0.04,
      0.045,
      0.025,
      0x9ba3a8,
      doorX,
      -0.57,
      c.cabinDoorZ - 0.042,
      { metalness: 0.62, roughness: 0.24 },
    );

    // v1.8.2: 既存の屋根は客室本体の奥行きまでしかなく、ドア前室の上が抜けていた。
    // 内装天井と外側屋根をドア前まで延長し、かご内から上部フレームを完全に遮蔽する。
    const roofBackZ = -d / 2 - 0.02;
    const roofFrontZ = c.cabinDoorZ + 0.04;
    const fullRoofDepth = roofFrontZ - roofBackZ;
    const fullRoofCenterZ = (roofFrontZ + roofBackZ) / 2;
    this.mesh(
      w - 0.02,
      0.12,
      fullRoofDepth,
      0xe7dfd3,
      0,
      h + 0.015,
      fullRoofCenterZ,
      { roughness: 0.86, metalness: 0.01 },
    );
    this.mesh(
      0.018,
      0.014,
      fullRoofDepth - 0.1,
      0xaaa092,
      -w * 0.25,
      h - 0.052,
      fullRoofCenterZ,
      { roughness: 0.9, metalness: 0.02 },
    );
    this.mesh(
      0.018,
      0.014,
      fullRoofDepth - 0.1,
      0xaaa092,
      w * 0.25,
      h - 0.052,
      fullRoofCenterZ,
      { roughness: 0.9, metalness: 0.02 },
    );
    this.mesh(w - 0.1, 0.014, 0.018, 0xaaa092, 0, h - 0.052, fullRoofCenterZ, {
      roughness: 0.9,
      metalness: 0.02,
    });
    this.mesh(
      w + 0.08,
      0.16,
      fullRoofDepth + 0.08,
      0x687178,
      0,
      h + 0.25,
      fullRoofCenterZ,
      { metalness: 0.48, roughness: 0.31 },
    );
    const leftSideW = Math.max(0.08, doorX - openingW / 2 + w / 2),
      rightSideW = Math.max(0.08, w / 2 - (doorX + openingW / 2));
    this.mesh(
      leftSideW,
      h,
      0.16,
      0xb9ad9e,
      -w / 2 + leftSideW / 2,
      h / 2 + 0.08,
      frontZ,
      { roughness: 0.76, metalness: 0.07 },
    );
    this.mesh(
      rightSideW,
      h,
      0.16,
      0xb9ad9e,
      w / 2 - rightSideW / 2,
      h / 2 + 0.08,
      frontZ,
      { roughness: 0.76, metalness: 0.07 },
    );
    const headerH = Math.max(0.1, h - openingH + 0.08);
    this.mesh(
      openingW,
      headerH,
      0.16,
      0xb9ad9e,
      doorX,
      openingH + headerH / 2,
      frontZ,
      { roughness: 0.76, metalness: 0.07 },
    );
    const indicatorW = Math.min(0.86, openingW * 0.72),
      indicatorY = Math.min(h - 0.13, openingH + 0.13);
    this.mesh(
      indicatorW,
      0.2,
      0.04,
      0x0d0f12,
      doorX,
      indicatorY,
      frontZ - 0.105,
      { metalness: 0.46, roughness: 0.22 },
    );
    this.makeTravelIndicator(
      this.group,
      doorX,
      indicatorY,
      frontZ - 0.128,
      indicatorW * 0.86,
      0.14,
    );
    this.mesh(
      c.frameSide,
      openingH,
      0.18,
      0x4b443d,
      doorX - openingW / 2 + c.frameSide / 2,
      openingH / 2,
      frontZ + 0.02,
      { roughness: 0.48, metalness: 0.18 },
    );
    this.mesh(
      c.frameSide,
      openingH,
      0.18,
      0x4b443d,
      doorX + openingW / 2 - c.frameSide / 2,
      openingH / 2,
      frontZ + 0.02,
      { roughness: 0.48, metalness: 0.18 },
    );
    this.mesh(
      openingW,
      c.frameTop,
      0.18,
      0x4b443d,
      doorX,
      openingH - c.frameTop / 2,
      frontZ + 0.02,
      { roughness: 0.48, metalness: 0.18 },
    );

    // かご内側の戸袋。開扉時に扉が壁内へ収納されて見える。
    const pocketDepth = 0.18,
      pocketZ = c.cabinDoorZ - 0.04;
    this.mesh(
      c.pocketWidth,
      h + 0.02,
      pocketDepth,
      0x2d3136,
      doorX - (c.doorPanelTotalWidth / 2 + c.pocketWidth / 2),
      h / 2,
      pocketZ,
      { metalness: 0.62, roughness: 0.3 },
    );
    this.mesh(
      c.pocketWidth,
      h + 0.02,
      pocketDepth,
      0x2d3136,
      doorX + (c.doorPanelTotalWidth / 2 + c.pocketWidth / 2),
      h / 2,
      pocketZ,
      { metalness: 0.62, roughness: 0.3 },
    );
    this.mesh(
      c.doorPanelTotalWidth + 0.05,
      0.13,
      pocketDepth,
      0x252a2f,
      doorX,
      h + 0.03,
      pocketZ,
      { metalness: 0.55, roughness: 0.28 },
    );

    this.leftDoor = this.makeDoorLeaf("left");
    this.rightDoor = this.makeDoorLeaf("right");
    this.makeControlPanel(w, h, d);
    this.mesh(
      w + 0.02,
      0.14,
      fullFloorDepth + 0.04,
      0x596168,
      0,
      -0.1,
      fullFloorCenterZ,
      { metalness: 0.48, roughness: 0.31 },
    );
    this.setDoorOpen(this.doorProgress || 0);
  }
  rebuild() {
    const y = this.group.position.y;
    this.disposeObject(this.group);
    for (const group of [
      this.sides,
      this.rear,
      this.rearWindow,
      this.sideWindows,
    ])
      group.clear();
    this.group.position.y = y;
    this.build();
  }
  setFloorPosition(floorPosition: number) {
    this.group.position.y = this.building.floorY(floorPosition);
    this.building.setElevatorPosition?.(this.id, floorPosition);
  }
  setDoorOpen(progress: number) {
    this.doorProgress = THREE.MathUtils.clamp(progress, 0, 1);
    if (!this.leftDoor || !this.rightDoor) return;
    this.leftDoor.position.x = THREE.MathUtils.lerp(
      this.leftDoor.userData.closedX,
      this.leftDoor.userData.openX,
      this.doorProgress,
    );
    this.rightDoor.position.x = THREE.MathUtils.lerp(
      this.rightDoor.userData.closedX,
      this.rightDoor.userData.openX,
      this.doorProgress,
    );
  }
}

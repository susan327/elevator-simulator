type Profile = {
  name: string;
  zone: string;
  scene?: string;
  accent: number;
  trim: number;
  wall: number;
  floor: number;
  ceiling: number;
};
export class FloorSceneBuilder {
  declare b: import("../world/BuildingBuilder.ts").BuildingBuilder;
  constructor(builder: import("../world/BuildingBuilder.ts").BuildingBuilder) {
    this.b = builder;
  }
  build(
    lobby: import("three").Group,
    floor: number,
    height: number,
    profile: Profile,
  ) {
    const { scene } = profile;
    if (
      scene !== "entrance" &&
      scene !== "designStudio" &&
      scene !== "skyLobby" &&
      scene !== "observationLounge"
    )
      return false;
    const method = this[scene];
    if (typeof method !== "function") return false;
    method.call(this, lobby, floor, height, profile);
    lobby.userData.floorVisualType = profile.scene;
    lobby.userData.floorZone = profile.zone;
    return true;
  }
  header(
    lobby: import("three").Group,
    floor: number,
    height: number,
    profile: Profile,
  ) {
    const b = this.b;
    b.box(
      3.8,
      0.42,
      0.09,
      0x11161b,
      0,
      2.72,
      9.84,
      { metalness: 0.25, roughness: 0.3 },
      lobby,
    );
    b.sign(
      `${floor}F  ${profile.name}`,
      3.65,
      0.35,
      lobby,
      0,
      2.72,
      9.9,
      "#10171d",
      "#f3d99b",
    );
    b.box(
      0.16,
      0.035,
      5.5,
      0xffe1ad,
      -3.6,
      height - 0.24,
      7.1,
      { emissive: 0x9b5a20, emissiveIntensity: 1.25 },
      lobby,
    );
    b.box(
      0.16,
      0.035,
      5.5,
      0xffe1ad,
      3.6,
      height - 0.24,
      7.1,
      { emissive: 0x9b5a20, emissiveIntensity: 1.25 },
      lobby,
    );
  }
  entrance(
    lobby: import("three").Group,
    floor: number,
    height: number,
    p: Profile,
  ) {
    const b = this.b;
    this.header(lobby, floor, height, p);
    b.box(
      10.8,
      2.45,
      0.06,
      0x9fc8db,
      0,
      1.42,
      9.72,
      { emissive: 0x315f78, emissiveIntensity: 0.42, roughness: 0.05 },
      lobby,
    );
    for (let x = -5; x <= 5; x += 1.25)
      b.box(
        0.045,
        2.45,
        0.075,
        0x263a46,
        x,
        1.42,
        9.66,
        { metalness: 0.65, roughness: 0.18 },
        lobby,
      );
    b.box(4.4, 0.88, 1.0, 0x785b43, 0, 0.44, 7.85, { roughness: 0.55 }, lobby);
    b.box(3.7, 0.07, 0.75, 0xc8ad84, 0, 0.91, 7.72, { roughness: 0.32 }, lobby);
    b.sign(
      "NORTH TOWER",
      2.8,
      0.48,
      lobby,
      0,
      1.65,
      9.57,
      "#5b4637",
      "#fff0c9",
    );
    for (const x of [-4.15, 4.15]) {
      b.box(
        1.3,
        0.48,
        0.78,
        0x394f58,
        x,
        0.24,
        7.75,
        { roughness: 0.78 },
        lobby,
      );
      b.box(
        0.72,
        0.78,
        0.62,
        0x355638,
        x,
        0.62,
        8.75,
        { roughness: 0.84 },
        lobby,
      );
    }
    for (const x of [-2.6, 2.6])
      b.box(
        0.1,
        2.35,
        0.1,
        0xbda57f,
        x,
        1.18,
        9.42,
        { metalness: 0.18, roughness: 0.42 },
        lobby,
      );
  }
  designStudio(
    lobby: import("three").Group,
    floor: number,
    height: number,
    p: Profile,
  ) {
    const b = this.b;
    this.header(lobby, floor, height, p);
    for (const x of [-4.2, -2.8, 2.8, 4.2])
      b.box(
        1.15,
        2.18,
        0.045,
        0xa8d3dd,
        x,
        1.42,
        9.62,
        { transparent: true, opacity: 0.28, roughness: 0.05 },
        lobby,
      );
    for (const x of [-4.85, -2.15, 2.15, 4.85])
      b.box(
        0.055,
        2.35,
        0.07,
        0x35474d,
        x,
        1.42,
        9.58,
        { metalness: 0.65, roughness: 0.2 },
        lobby,
      );
    for (const x of [-2.5, 0, 2.5]) {
      b.box(
        1.75,
        0.1,
        0.82,
        0xb89a72,
        x,
        0.76,
        7.75,
        { roughness: 0.52 },
        lobby,
      );
      b.box(
        0.1,
        0.72,
        0.1,
        0x3c4549,
        x - 0.65,
        0.36,
        7.75,
        { metalness: 0.4 },
        lobby,
      );
      b.box(
        0.1,
        0.72,
        0.1,
        0x3c4549,
        x + 0.65,
        0.36,
        7.75,
        { metalness: 0.4 },
        lobby,
      );
      b.box(
        0.58,
        0.36,
        0.035,
        0x172b3a,
        x,
        1.1,
        7.35,
        { emissive: 0x224d6d, emissiveIntensity: 0.55 },
        lobby,
      );
    }
    const colors = [0xef6b62, 0xf3c85b, 0x67bfa0, 0x5b91d1, 0xa978c5];
    colors.forEach((color, i) =>
      b.box(
        0.46,
        0.62,
        0.035,
        color,
        -1.18 + i * 0.59,
        1.72,
        9.53,
        { roughness: 0.65 },
        lobby,
      ),
    );
    b.box(2.2, 1.25, 0.05, 0xf0eee7, 0, 1.75, 9.49, { roughness: 0.88 }, lobby);
    b.box(
      1.9,
      0.92,
      0.06,
      0x20282d,
      -4.15,
      0.82,
      7.55,
      { roughness: 0.75 },
      lobby,
    );
  }
  observationLounge(
    lobby: import("three").Group,
    floor: number,
    height: number,
    p: Profile,
  ) {
    const b = this.b;
    this.header(lobby, floor, height, p);
    b.box(
      11.0,
      2.5,
      0.055,
      0xffffff,
      0,
      1.42,
      9.78,
      { materialName: "cityBlueHour" },
      lobby,
    );
    for (let x = -5; x <= 5; x += 1.25)
      b.box(
        0.045,
        2.48,
        0.08,
        0x263b48,
        x,
        1.42,
        9.6,
        { metalness: 0.72, roughness: 0.16 },
        lobby,
      );
    b.box(9.8, 0.12, 0.55, 0x4a5962, 0, 0.12, 9.05, { roughness: 0.62 }, lobby);
    for (const x of [-3.4, 0, 3.4]) {
      b.box(
        2.25,
        0.58,
        0.92,
        0x3f5260,
        x,
        0.29,
        7.75,
        { roughness: 0.76 },
        lobby,
      );
      b.box(
        1.0,
        0.22,
        0.68,
        0x9b7650,
        x,
        0.2,
        6.75,
        { roughness: 0.55 },
        lobby,
      );
    }
    b.box(4.6, 0.98, 0.62, 0x4d3e36, 0, 0.49, 9.02, { roughness: 0.52 }, lobby);
    b.box(
      4.1,
      0.055,
      0.48,
      0xd0b17e,
      0,
      1.01,
      8.92,
      { roughness: 0.28 },
      lobby,
    );
  }
  skyLobby(
    lobby: import("three").Group,
    floor: number,
    height: number,
    p: Profile,
  ) {
    const b = this.b;
    this.header(lobby, floor, height, p);
    b.box(
      10.8,
      2.45,
      0.06,
      0xaed1db,
      0,
      1.42,
      9.72,
      { transparent: true, opacity: 0.34, roughness: 0.06 },
      lobby,
    );
    for (const x of [-4.2, -2.1, 0, 2.1, 4.2])
      b.box(
        0.06,
        2.45,
        0.08,
        0x435b63,
        x,
        1.42,
        9.66,
        { metalness: 0.58, roughness: 0.22 },
        lobby,
      );
    for (const x of [-3.2, 0, 3.2]) {
      b.box(
        2.25,
        0.62,
        0.92,
        0x526e70,
        x,
        0.31,
        7.85,
        { roughness: 0.78 },
        lobby,
      );
      b.box(
        1.05,
        0.22,
        0.65,
        0x957351,
        x,
        0.2,
        6.82,
        { roughness: 0.58 },
        lobby,
      );
    }
    b.sign(
      "LOW-RISE  ⇄  HIGH-RISE",
      4.4,
      0.42,
      lobby,
      0,
      1.72,
      9.58,
      "#203238",
      "#f3d99b",
    );
  }
}

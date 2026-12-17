import { panoramaSettings } from "./Panorama.ts";
import { FloorServiceConfig } from "./FloorServiceConfig.ts";
import { ControlPanelLayout } from "../elevator/ControlPanelLayout.ts";
import { BuildingTemplateCatalog } from "./BuildingTemplateCatalog.ts";

export class ElevatorSystemConfig {
  declare decelJerk: number;
  declare doorWidth: number;
  declare carWidth: number;
  declare doorHeight: number;
  declare carHeight: number;
  declare windowWidth: number;
  declare windowHeight: number;
  declare windowTopMargin: number;
  declare maxSpeed: number;
  declare capacity: number;
  declare load: number;
  declare carDepth: number;
  declare acceleration: number;
  declare deceleration: number;
  declare accelJerk: number;
  declare landingSpeed: number;
  declare landingDistance: number;
  declare maxLandingDeceleration: number;
  declare maxLandingJerk: number;
  declare minLandingTime: number;

  declare floors: number;
  declare floorHeight: number;
  declare buildingPreset: string;
  declare floorService: FloorServiceConfig;
  declare unitFloorServices: Record<string, FloorServiceConfig>;
  declare cabinPreset: string;
  declare motionPreset: string;
  declare jerk: number;

  cabinPresets = {
    small: {
      label: "小型 9人",
      capacity: 9,
      load: 600,
      carWidth: 2.25,
      carDepth: 1.35,
      carHeight: 2.3,
      doorWidth: 0.8,
      doorHeight: 2.0,
      windowWidth: 0.2,
      windowHeight: 1.4,
      windowTopMargin: 0.16,
    },
    medium: {
      label: "中型 15人",
      capacity: 15,
      load: 1000,
      carWidth: 2.4,
      carDepth: 1.5,
      carHeight: 2.3,
      doorWidth: 0.9,
      doorHeight: 2.1,
      windowWidth: 0.32,
      windowHeight: 1.47,
      windowTopMargin: 0.2,
    },
    large: {
      label: "大型 20人",
      capacity: 20,
      load: 1350,
      carWidth: 2.7,
      carDepth: 1.7,
      carHeight: 2.4,
      doorWidth: 1.1,
      doorHeight: 2.1,
      windowWidth: 0.28,
      windowHeight: 1.47,
      windowTopMargin: 0.15,
    },
  };
  motionPresets = {
    low: {
      label: "低速",
      maxSpeed: 1.0,
      acceleration: 0.4,
      deceleration: 0.35,
      accelJerk: 0.28,
      decelJerk: 0.22,
      landingSpeed: 0.04,
      landingDistance: 0.2,
      maxLandingDeceleration: 0.22,
      maxLandingJerk: 0.26,
      minLandingTime: 1.15,
    },
    medium: {
      label: "中速",
      maxSpeed: 1.75,
      acceleration: 0.52,
      deceleration: 0.45,
      accelJerk: 0.36,
      decelJerk: 0.28,
      landingSpeed: 0.035,
      landingDistance: 0.25,
      maxLandingDeceleration: 0.26,
      maxLandingJerk: 0.31,
      minLandingTime: 1.2,
    },
    high: {
      label: "高速",
      maxSpeed: 3.0,
      acceleration: 0.65,
      deceleration: 0.55,
      accelJerk: 0.45,
      decelJerk: 0.35,
      landingSpeed: 0.03,
      landingDistance: 0.3,
      maxLandingDeceleration: 0.3,
      maxLandingJerk: 0.36,
      minLandingTime: 1.25,
    },
    ultra: {
      label: "超高速",
      maxSpeed: 5.0,
      acceleration: 0.78,
      deceleration: 0.65,
      accelJerk: 0.55,
      decelJerk: 0.42,
      landingSpeed: 0.025,
      landingDistance: 0.38,
      maxLandingDeceleration: 0.34,
      maxLandingJerk: 0.42,
      minLandingTime: 1.3,
    },
  };
  defaults = {
    floors: 30,
    floorHeight: 3.6,
    cabinPreset: "medium",
    motionPreset: "high",
    buildingPreset: "office30",
  };
  constructor() {
    this.reset();
  }
  panorama = panoramaSettings();
  reset() {
    this.panorama = panoramaSettings();
    this.floors = this.defaults.floors;
    this.floorHeight = this.defaults.floorHeight;
    this.buildingPreset = this.defaults.buildingPreset;
    this.applyCabinPreset(this.defaults.cabinPreset);
    this.applyMotionPreset(this.defaults.motionPreset);
    this.setupFloorServices();
    this.applyZonedServiceDefaults();
  }
  setupFloorServices() {
    if (!this.floorService)
      this.floorService = new FloorServiceConfig(this.floors, this.floorHeight);
    else this.floorService.updateBuilding(this.floors, this.floorHeight);
    this.floorService.applyPreset("all");
    if (!this.unitFloorServices)
      this.unitFloorServices = {
        A: new FloorServiceConfig(this.floors, this.floorHeight, {
          requireTerminals: false,
        }),
        B: new FloorServiceConfig(this.floors, this.floorHeight, {
          requireTerminals: false,
        }),
      };
    else
      for (const service of Object.values(this.unitFloorServices))
        service.updateBuilding(this.floors, this.floorHeight);
  }
  applyZonedServiceDefaults() {
    const transfer = Math.min(15, this.floors),
      a = `1-${transfer}`,
      b =
        this.floors > transfer
          ? `1,2,${transfer}-${this.floors}`
          : `1-${this.floors}`;
    this.applyUnitServiceExpression("A", a);
    this.applyUnitServiceExpression("B", b);
  }
  applyBuildingPreset(key: string) {
    const preset = BuildingTemplateCatalog.definitions[key];
    if (!preset) return false;
    this.floors = preset.floors;
    this.floorHeight = preset.floorHeight;
    this.buildingPreset = key;
    this.applyCabinPreset(
      key === "ryokan" ? "small" : key === "hospital" ? "large" : "medium",
    );
    this.applyMotionPreset(
      this.floors <= 8 ? "low" : this.floors <= 20 ? "medium" : "high",
    );
    this.setupFloorServices();
    for (const id of ["A", "B"])
      this.applyUnitServiceExpression(id, preset.services[id]);
    return true;
  }
  applyCabinPreset(key: string) {
    const p =
      this.cabinPresets[key as keyof ElevatorSystemConfig["cabinPresets"]];
    if (!p) return false;
    this.cabinPreset = key;
    Object.assign(this, p);
    return true;
  }
  applyMotionPreset(key: string) {
    const p =
      this.motionPresets[key as keyof ElevatorSystemConfig["motionPresets"]];
    if (!p) return false;
    this.motionPreset = key;
    Object.assign(this, p);
    this.jerk = this.decelJerk;
    return true;
  }
  set(key: string, value: number) {
    const rules = {
      floors: [2, 60, 1],
      floorHeight: [2.8, 5.0, 0.1],
      carWidth: [1.5, 3.0, 0.05],
      carDepth: [1.2, 2.4, 0.05],
      carHeight: [2.1, 2.8, 0.05],
      doorWidth: [0.7, 1.4, 0.05],
      doorHeight: [1.9, 2.4, 0.05],
      windowWidth: [0.12, 0.5, 0.02],
      windowHeight: [0.4, 1.75, 0.05],
      windowTopMargin: [0.08, 0.4, 0.02],
      maxSpeed: [0.5, 8, 0.25],
      acceleration: [0.35, 1.3, 0.05],
      deceleration: [0.35, 1.4, 0.05],
      accelJerk: [0.2, 1.8, 0.05],
      decelJerk: [0.2, 1.8, 0.05],
      landingSpeed: [0.015, 0.1, 0.005],
      landingDistance: [0.15, 0.8, 0.05],
    };
    const r = rules[key as keyof typeof rules];
    if (!r) return false;
    let n = Number(value);
    n = Math.max(r[0], Math.min(r[1], n));
    n = Math.round(n / r[2]) * r[2];
    this[key as keyof typeof rules] = Number(n.toFixed(3));
    if (key === "floors") {
      this.buildingPreset = "custom";
      this.setupFloorServices();
      this.applyZonedServiceDefaults();
    } else if (key === "floorHeight") {
      this.buildingPreset = "custom";
      this.setupFloorServices();
    }
    if (
      [
        "carWidth",
        "carDepth",
        "carHeight",
        "doorWidth",
        "doorHeight",
        "windowWidth",
        "windowHeight",
        "windowTopMargin",
      ].includes(key)
    )
      this.cabinPreset = "custom";
    if (
      [
        "maxSpeed",
        "acceleration",
        "deceleration",
        "accelJerk",
        "decelJerk",
        "landingSpeed",
        "landingDistance",
      ].includes(key)
    )
      this.motionPreset = "custom";
    this.jerk = this.decelJerk;
    return true;
  }
  adjust(key: string, direction: number) {
    const steps = {
      floors: 1,
      floorHeight: 0.1,
      carWidth: 0.05,
      carDepth: 0.05,
      carHeight: 0.05,
      doorWidth: 0.05,
      doorHeight: 0.05,
      windowWidth: 0.02,
      windowHeight: 0.05,
      windowTopMargin: 0.02,
      maxSpeed: 0.25,
      acceleration: 0.05,
      deceleration: 0.05,
      accelJerk: 0.05,
      decelJerk: 0.05,
      landingSpeed: 0.005,
      landingDistance: 0.05,
    };
    return this.set(
      key,
      this[key as keyof typeof steps] +
        Math.sign(direction) * (steps[key as keyof typeof steps] || 0),
    );
  }
  validate() {
    const errors = [],
      warnings = [];
    if (this.doorWidth > this.carWidth - 0.2)
      errors.push("ドア幅は、かご内幅より0.20m以上小さくしてください。");
    if (this.doorHeight > this.carHeight - 0.05)
      errors.push("ドア高さは、かご内高さより0.05m以上低くしてください。");
    if (this.windowWidth > this.doorWidth / 2 - 0.08)
      errors.push("窓幅が片側ドア幅に収まりません。");
    if (this.windowHeight + this.windowTopMargin > this.doorHeight - 0.18)
      errors.push("窓高さと上端余白の組み合わせがドア内に収まりません。");
    const doorPanelWidth =
        this.doorWidth + Math.max(0.12, this.doorWidth * 0.14),
      frameSide = Math.max(0.13, Math.min(0.19, this.doorWidth * 0.16)),
      panelWidth = ControlPanelLayout.forCount(
        Math.max(...["A", "B"].map((id) => this.servedFloorsFor(id).length)),
      ).panelWidth;
    if (this.carWidth < doorPanelWidth + frameSide * 2 + (panelWidth + 0.1) * 2)
      errors.push(
        "かご幅が、中央ドアの左右同幅と右側操作盤スペースを両立する必要幅に足りません。",
      );
    if (this.floors <= 8 && this.maxSpeed >= 5)
      warnings.push("低層建物では超高速設定の効果がほとんど出ません。");
    if (this.floors >= 30 && this.maxSpeed <= 1)
      warnings.push("高層建物に低速設定のため、所要時間が長くなります。");
    return { ok: errors.length === 0, errors, warnings };
  }
  applyServicePreset(key: string) {
    return this.floorService.applyPreset(key);
  }
  applyServiceExpression(text: string) {
    return this.floorService.applyExpression(text);
  }
  applyUnitServiceExpression(id: string, text: string) {
    const service = this.unitFloorServices?.[id];
    if (!service) return false;
    return service.applyExpression(text);
  }
  restore(input: unknown) {
    const saved = input as Record<string, unknown> & {
      buildingPreset: string;
      cabinPreset: keyof ElevatorSystemConfig["cabinPresets"];
      motionPreset: keyof ElevatorSystemConfig["motionPresets"];
      unitServedFloors?: Record<string, number[]>;
    };
    if (!saved || typeof saved !== "object") return false;
    this.panorama = panoramaSettings(saved.panorama);
    if (this.cabinPresets[saved.cabinPreset])
      this.applyCabinPreset(saved.cabinPreset);
    if (this.motionPresets[saved.motionPreset])
      this.applyMotionPreset(saved.motionPreset);
    this.buildingPreset = saved.buildingPreset || "custom";
    const keys = [
      "floors",
      "floorHeight",
      "carWidth",
      "carDepth",
      "carHeight",
      "doorWidth",
      "doorHeight",
      "windowWidth",
      "windowHeight",
      "windowTopMargin",
      "maxSpeed",
      "acceleration",
      "deceleration",
      "accelJerk",
      "decelJerk",
      "landingSpeed",
      "landingDistance",
    ];
    for (const key of keys)
      if (Number.isFinite(Number(saved[key])))
        this.set(key, Number(saved[key]));
    if (Array.isArray(saved.servedFloors))
      this.applyServiceExpression(saved.servedFloors.join(","));
    if (saved.unitServedFloors)
      for (const id of ["A", "B"])
        if (Array.isArray(saved.unitServedFloors[id]))
          this.applyUnitServiceExpression(
            id,
            saved.unitServedFloors[id].join(","),
          );
    this.buildingPreset = BuildingTemplateCatalog.definitions[
      saved.buildingPreset
    ]
      ? saved.buildingPreset
      : "custom";
    this.cabinPreset = this.cabinPresets[saved.cabinPreset]
      ? saved.cabinPreset
      : "custom";
    this.motionPreset = this.motionPresets[saved.motionPreset]
      ? saved.motionPreset
      : "custom";
    return this.validate().ok;
  }
  isServed(floor: number, id: string | null = null) {
    if (id) return !!this.unitFloorServices?.[id]?.isServed(Number(floor));
    return ["A", "B"].some((unitId) =>
      this.unitFloorServices?.[unitId]?.isServed(Number(floor)),
    );
  }
  servedFloorsFor(id: string) {
    return this.unitFloorServices?.[id]?.servedNumbers || [];
  }
  hasDistinctServiceZones() {
    return (
      this.servedFloorsFor("A").join(",") !==
      this.servedFloorsFor("B").join(",")
    );
  }
  get servedFloors() {
    return this.floorService.servedNumbers;
  }
  snapshot() {
    return structuredClone({
      panorama: this.panorama,
      floors: this.floors,
      floorHeight: this.floorHeight,
      buildingPreset: this.buildingPreset,
      cabinPreset: this.cabinPreset,
      motionPreset: this.motionPreset,
      capacity: this.capacity,
      load: this.load,
      carWidth: this.carWidth,
      carDepth: this.carDepth,
      carHeight: this.carHeight,
      doorWidth: this.doorWidth,
      doorHeight: this.doorHeight,
      windowWidth: this.windowWidth,
      windowHeight: this.windowHeight,
      windowTopMargin: this.windowTopMargin,
      maxSpeed: this.maxSpeed,
      acceleration: this.acceleration,
      deceleration: this.deceleration,
      accelJerk: this.accelJerk,
      decelJerk: this.decelJerk,
      landingSpeed: this.landingSpeed,
      landingDistance: this.landingDistance,
      maxLandingDeceleration: this.maxLandingDeceleration,
      maxLandingJerk: this.maxLandingJerk,
      minLandingTime: this.minLandingTime,
      servicePreset: this.floorService.preset,
      servedFloors: this.floorService.servedNumbers,
      unitServedFloors: Object.fromEntries(
        ["A", "B"].map((id) => [id, this.servedFloorsFor(id)]),
      ),
    });
  }
}

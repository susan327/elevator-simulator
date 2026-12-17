export class DesignSettingsStore {
  declare storage: Pick<Storage, "getItem" | "setItem">;
  declare key: string;
  declare legacyKey: string;
  constructor(storage = window.localStorage) {
    this.storage = storage;
    this.key = "elevator-design-v3";
    this.legacyKey = "elevator-design-v2";
  }
  load() {
    try {
      const current: unknown = JSON.parse(
        this.storage.getItem(this.key) || "null",
      );
      if (current) return { data: current, migrated: false };
      const legacy: unknown = JSON.parse(
        this.storage.getItem(this.legacyKey) || "null",
      );
      if (!legacy || typeof legacy !== "object") return null;
      return {
        data: legacy,
        migrated: true,
        useOffice30:
          (!("buildingPreset" in legacy) || !legacy.buildingPreset) &&
          "floors" in legacy &&
          Number(legacy.floors) === 20,
      };
    } catch {
      return null;
    }
  }
  save(
    snapshot: ReturnType<
      import("./ElevatorSystemConfig.ts").ElevatorSystemConfig["snapshot"]
    >,
  ) {
    try {
      this.storage.setItem(
        this.key,
        JSON.stringify({ ...snapshot, schemaVersion: 3 }),
      );
      return true;
    } catch {
      return false;
    }
  }
}

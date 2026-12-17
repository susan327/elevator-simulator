import test from "node:test";
import assert from "node:assert/strict";
import { DesignSettingsStore } from "../js/config/DesignSettingsStore.ts";
import { ElevatorSystemConfig } from "../js/config/ElevatorSystemConfig.ts";

function store() {
  const data = new Map();
  return new DesignSettingsStore({
    getItem: (key) => data.get(key),
    setItem: (key, value) => data.set(key, value),
  });
}
test("v3 restores building and separate stop lists", () => {
  const s = store(),
    original = new ElevatorSystemConfig(),
    restored = new ElevatorSystemConfig();
  original.applyBuildingPreset("office20");
  original.applyUnitServiceExpression("A", "1,3,5,10");
  assert.ok(s.save(original.snapshot()));
  assert.ok(restored.restore(s.load().data));
  assert.equal(restored.floors, 20);
  assert.deepEqual(restored.servedFloorsFor("A"), [1, 3, 5, 10]);
  assert.deepEqual(
    restored.servedFloorsFor("B"),
    original.servedFloorsFor("B"),
  );
});
test("v2 default and named templates migrate separately and v3 wins", () => {
  const s = store();
  s.storage.setItem(s.legacyKey, JSON.stringify({ floors: 20 }));
  assert.equal(s.load().useOffice30, true);
  s.storage.setItem(
    s.legacyKey,
    JSON.stringify({ floors: 20, buildingPreset: "office20" }),
  );
  assert.equal(s.load().useOffice30, false);
  const config = new ElevatorSystemConfig();
  config.restore(s.load().data);
  s.save(config.snapshot());
  assert.equal(s.load().migrated, false);
  assert.equal(s.load().data.buildingPreset, "office20");
});

test("panorama restores independent cabins and rejects invalid settings", () => {
  const s = store(),
    original = new ElevatorSystemConfig(),
    restored = new ElevatorSystemConfig();
  original.panorama.units.A = { mode: "standard", glass: "gray" };
  original.panorama.units.B = { mode: "wide", glass: "blue" };
  Object.assign(original.panorama, {
    landscape: "coast",
    time: "night",
    detail: "high",
  });
  s.save(original.snapshot());
  assert.ok(restored.restore(s.load().data));
  assert.deepEqual(restored.panorama, original.panorama);
  const bad = original.snapshot();
  bad.panorama.units.A.mode = "invalid";
  bad.panorama.time = "invalid";
  restored.restore(bad);
  assert.equal(restored.panorama.units.A.mode, "rear");
  assert.equal(restored.panorama.time, "day");
  assert.equal(restored.panorama.units.B.glass, "blue");
  restored.reset();
  assert.equal(restored.panorama.units.B.mode, "rear");
});

import type { UnitId } from "../elevator/ElevatorBank.ts";
import type { Landscape, Daylight, Detail } from "../world/Exterior.ts";
type Cabin = {
  mode: "standard" | "rear" | "wide";
  glass: "clear" | "blue" | "gray";
};
export type Panorama = {
  units: Record<UnitId, Cabin>;
  landscape: Landscape;
  time: Daylight;
  detail: Detail;
};
function option<T extends string>(value: unknown, options: readonly T[]): T {
  return options.find((key) => key === value) ?? options[0];
}
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}
export function panoramaSettings(value?: unknown): Panorama {
  const raw = record(value),
    units = record(raw.units);
  function cabin(id: UnitId): Cabin {
    const item = record(units[id]);
    return {
      mode: option(item.mode, ["rear", "standard", "wide"]),
      glass: option(item.glass, ["clear", "blue", "gray"]),
    };
  }
  return {
    units: { A: cabin("A"), B: cabin("B") },
    landscape: option(raw.landscape, ["city", "coast", "mountains"]),
    time: option(raw.time, ["day", "morning", "sunset", "night"]),
    detail: option(raw.detail, ["normal", "low", "high"]),
  };
}

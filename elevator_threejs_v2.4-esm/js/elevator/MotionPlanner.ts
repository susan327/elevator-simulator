export type MotionConfig = {
  maxSpeed: number;
  acceleration: number;
  deceleration: number;
  jerk?: number;
  accelJerk?: number;
  decelJerk?: number;
  landingSpeed?: number;
  landingDistance?: number;
  maxLandingTime?: number;
  maxLandingDeceleration?: number;
  maxLandingJerk?: number;
  minLandingTime?: number;
};
import * as THREE from "three";

export class MotionPlanner {
  declare maxSpeed: number;
  declare accel: number;
  declare decel: number;
  declare accelJerk: number;
  declare decelJerk: number;
  declare landingSpeed: number;
  declare landingDistance: number;
  declare maxLandingTime: number;
  declare maxLandingDeceleration: number;
  declare maxLandingJerk: number;
  declare minLandingTime: number;
  constructor(config: MotionConfig) {
    this.applyConfig(config);
  }
  applyConfig(c: MotionConfig) {
    this.maxSpeed = c.maxSpeed;
    this.accel = Math.max(0.05, c.acceleration);
    this.decel = Math.max(0.05, c.deceleration);
    this.accelJerk = Math.max(0.05, c.accelJerk ?? 0.6);
    this.decelJerk = Math.max(0.05, c.decelJerk ?? 0.5);
    this.landingSpeed = Math.max(0.005, c.landingSpeed ?? 0.03);
    this.landingDistance = Math.max(0.05, c.landingDistance ?? 0.4);
    this.maxLandingTime = Math.max(0.8, c.maxLandingTime ?? 3.2);
    this.maxLandingDeceleration = Math.max(
      0.1,
      c.maxLandingDeceleration ?? 0.32,
    );
    this.maxLandingJerk = Math.max(0.1, c.maxLandingJerk ?? 0.38);
    this.minLandingTime = Math.max(0.6, c.minLandingTime ?? 1.2);
  }
  smooth(u: number) {
    u = THREE.MathUtils.clamp(u, 0, 1);
    return 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5;
  }
  smoothDerivative(u: number) {
    u = THREE.MathUtils.clamp(u, 0, 1);
    return 30 * u * u * (1 - u) * (1 - u);
  }
  smoothIntegral(u: number) {
    u = THREE.MathUtils.clamp(u, 0, 1);
    return 2.5 * u ** 4 - 3 * u ** 5 + u ** 6;
  }
  rampTime(speed: number, accel: number, jerk: number) {
    // quintic速度ランプの最大加速度・最大ジャークを超えない時間。
    const byAccel = (1.875 * speed) / Math.max(0.05, accel);
    const byJerk = Math.sqrt((5.78 * speed) / Math.max(0.05, jerk));
    // 余裕時間を加え、数値上の上限より穏やかな発進・停止感にする。
    return Math.max(0.35, byAccel, byJerk) * 1.25;
  }
  distancesFor(speed: number) {
    const tAccel = this.rampTime(speed, this.accel, this.accelJerk);
    const tDecel = this.rampTime(speed, this.decel, this.decelJerk);
    return {
      tAccel,
      tDecel,
      dAccel: 0.5 * speed * tAccel,
      dDecel: 0.5 * speed * tDecel,
    };
  }
  create(distanceMeters: number) {
    const D = Math.max(0, distanceMeters);
    let peak = this.maxSpeed;
    const measure = (speed: number) => {
      const a = this.rampTime(speed, this.accel, this.accelJerk),
        d = this.rampTime(speed, this.decel, this.decelJerk);
      return {
        tAccel: a,
        tDecel: d,
        dAccel: 0.5 * speed * a,
        dDecel: 0.5 * speed * d,
      };
    };
    let parts = measure(peak);
    if (parts.dAccel + parts.dDecel > D) {
      let lo = 0,
        hi = this.maxSpeed;
      for (let i = 0; i < 48; i++) {
        const mid = (lo + hi) / 2,
          p = measure(mid);
        if (p.dAccel + p.dDecel > D) hi = mid;
        else lo = mid;
      }
      peak = lo;
      parts = measure(peak);
    }
    const dCruise = Math.max(0, D - parts.dAccel - parts.dDecel);
    const tCruise = peak > 0.0001 ? dCruise / peak : 0;
    const dLanding = Math.min(this.landingDistance, parts.dDecel);
    return {
      distance: D,
      peakSpeed: peak,
      landingSpeed: 0,
      tAccel: parts.tAccel,
      tCruise,
      tDecel: parts.tDecel,
      tLanding: 0,
      dAccel: parts.dAccel,
      dCruise,
      dDecel: parts.dDecel,
      dLanding,
      totalTime: parts.tAccel + tCruise + parts.tDecel,
    };
  }
  sample(plan: ReturnType<MotionPlanner["create"]>, time: number) {
    const t = THREE.MathUtils.clamp(time, 0, plan.totalTime);
    if (t <= plan.tAccel) {
      const u = t / plan.tAccel;
      return {
        distance: plan.peakSpeed * plan.tAccel * this.smoothIntegral(u),
        velocity: plan.peakSpeed * this.smooth(u),
        acceleration: (plan.peakSpeed / plan.tAccel) * this.smoothDerivative(u),
        phase: "ACCELERATING",
      };
    }
    if (t <= plan.tAccel + plan.tCruise) {
      const tc = t - plan.tAccel;
      return {
        distance: plan.dAccel + plan.peakSpeed * tc,
        velocity: plan.peakSpeed,
        acceleration: 0,
        phase: "CRUISING",
      };
    }
    if (t <= plan.tAccel + plan.tCruise + plan.tDecel) {
      const td = t - plan.tAccel - plan.tCruise;
      const u = plan.tDecel > 0 ? td / plan.tDecel : 1;
      const decelDistance =
        plan.peakSpeed * plan.tDecel * (u - this.smoothIntegral(u));
      const remaining = plan.dDecel - decelDistance;
      return {
        distance: plan.dAccel + plan.dCruise + decelDistance,
        velocity: plan.peakSpeed * (1 - this.smooth(u)),
        acceleration:
          (-plan.peakSpeed / plan.tDecel) * this.smoothDerivative(u),
        phase: remaining <= plan.dLanding ? "LANDING" : "DECELERATING",
      };
    }
    return {
      distance: plan.distance,
      velocity: 0,
      acceleration: 0,
      phase: "LANDING",
    };
  }
}

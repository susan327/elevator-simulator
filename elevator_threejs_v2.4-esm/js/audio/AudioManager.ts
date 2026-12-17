import { ElevatorSoundConfig } from "./ElevatorSoundConfig.js";
import { ToneSynth } from "./ToneSynth.js";
import { MotorSoundSynth } from "./MotorSoundSynth.js";

export class AudioManager {
  declare config: ElevatorSoundConfig;
  declare synth: ToneSynth;
  declare motor: MotorSoundSynth;
  declare context: AudioContext | null;
  constructor() {
    this.config = new ElevatorSoundConfig();
    this.synth = new ToneSynth(this.config);
    this.motor = new MotorSoundSynth();
    this.context = null;
  }
  unlock() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return Promise.resolve(false);
    if (!this.context || this.context.state === "closed")
      this.context = new Ctx();
    this.synth.context = this.context;
    this.motor.context = this.context;
    this.synth.ensure();
    this.motor.ensure();
    return this.context.state !== "running"
      ? this.context
          .resume()
          .then(() => true)
          .catch(() => false)
      : Promise.resolve(true);
  }
  playCall() {
    this.synth.playCall();
  }
  playArrival(direction: number) {
    if (direction !== 0) this.synth.playArrival(direction);
  }
  updateMotor(
    velocity: number,
    acceleration: number,
    direction: number,
    motionPreset: string,
    maxSpeed: number,
    audible: boolean,
  ) {
    this.motor.update(
      velocity,
      acceleration,
      direction,
      motionPreset,
      maxSpeed,
      audible,
    );
  }
}

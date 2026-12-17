export {};
const DEFAULT = {
  schema: "elevator-motor-sound/v1",
  name: "標準ロープ式インバーター",
  masterGain: 0.115,
  motor: {
    baseFrequency: 74,
    frequencyRange: 51,
    speedExponent: 0.9,
    attack: 0.18,
    release: 0.55,
    harmonics: [{ type: "sine", ratio: 1, gain: 1 }],
  },
  inverter: {
    enabled: true,
    baseFrequency: 95,
    frequencyRange: 520,
    gain: 0.008,
  },
  mechanical: { frequency: 31, gain: 0.15 },
  ambience: { noiseGain: 0.1, lowpass: 850 },
  direction: { upPitch: 1.035, downPitch: 0.965 },
  speedClasses: {
    low: { gainScale: 0.72, pitchScale: 0.86 },
    medium: { gainScale: 0.86, pitchScale: 0.94 },
    high: { gainScale: 1.08, pitchScale: 1.06 },
    ultra: { gainScale: 1.18, pitchScale: 1.12 },
  },
};
const PRESETS = {
  rope: DEFAULT,
  machineRoom: {
    ...DEFAULT,
    name: "機械室あり・力強い音",
    masterGain: 0.19,
    motor: {
      ...DEFAULT.motor,
      baseFrequency: 40,
      frequencyRange: 315,
      harmonics: [
        { type: "sine", ratio: 1, gain: 1 },
        { type: "triangle", ratio: 2, gain: 0.34 },
        { type: "sawtooth", ratio: 3, gain: 0.055 },
      ],
    },
    inverter: { ...DEFAULT.inverter, gain: 0.052 },
    mechanical: { frequency: 27, gain: 0.082 },
    ambience: { noiseGain: 0.028, lowpass: 720 },
  },
  quiet: {
    ...DEFAULT,
    name: "静音ギヤレス",
    masterGain: 0.11,
    motor: {
      ...DEFAULT.motor,
      baseFrequency: 52,
      frequencyRange: 410,
      harmonics: [
        { type: "sine", ratio: 1, gain: 1 },
        { type: "sine", ratio: 2, gain: 0.14 },
      ],
    },
    inverter: { ...DEFAULT.inverter, gain: 0.022 },
    mechanical: { frequency: 34, gain: 0.018 },
    ambience: { noiseGain: 0.008, lowpass: 1100 },
  },
};
const WAVEFORMS: Record<
  string,
  { label: string; harmonics: typeof DEFAULT.motor.harmonics }
> = {
  sine: { label: "柔らかい", harmonics: [{ type: "sine", ratio: 1, gain: 1 }] },
  triangle: {
    label: "穏やか",
    harmonics: [{ type: "triangle", ratio: 1, gain: 1 }],
  },
  sawtooth: {
    label: "明るい",
    harmonics: [{ type: "sawtooth", ratio: 1, gain: 0.72 }],
  },
  square: {
    label: "硬い",
    harmonics: [{ type: "square", ratio: 1, gain: 0.55 }],
  },
  sineTriangle: {
    label: "厚み",
    harmonics: [
      { type: "sine", ratio: 1, gain: 1 },
      { type: "triangle", ratio: 2, gain: 0.22 },
    ],
  },
  sineSaw: {
    label: "機械的",
    harmonics: [
      { type: "sine", ratio: 1, gain: 1 },
      { type: "sawtooth", ratio: 2, gain: 0.12 },
    ],
  },
};
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
let config = structuredClone(DEFAULT),
  engine: MotorEngine | null = null,
  animation = 0,
  speedClass: keyof typeof DEFAULT.speedClasses = "high";

function finite(value: unknown, min: number, max: number, label: string) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max)
    throw new Error(`${label}は${min}〜${max}で指定してね`);
  return n;
}
function validate(raw: typeof DEFAULT): typeof DEFAULT {
  if (!raw || raw.schema !== "elevator-motor-sound/v1")
    throw new Error("schema は elevator-motor-sound/v1 を指定してね");
  const c = structuredClone(raw);
  c.name = String(c.name || "名称未設定");
  c.masterGain = finite(c.masterGain, 0, 0.5, "masterGain");
  c.motor.baseFrequency = finite(
    c.motor?.baseFrequency,
    15,
    200,
    "motor.baseFrequency",
  );
  c.motor.frequencyRange = finite(
    c.motor.frequencyRange,
    20,
    1200,
    "motor.frequencyRange",
  );
  c.motor.speedExponent = finite(
    c.motor.speedExponent,
    0.2,
    2,
    "motor.speedExponent",
  );
  c.motor.attack = finite(c.motor.attack, 0.01, 3, "motor.attack");
  c.motor.release = finite(c.motor.release, 0.05, 5, "motor.release");
  if (!Array.isArray(c.motor.harmonics) || !c.motor.harmonics.length)
    throw new Error("motor.harmonicsを1つ以上指定してね");
  c.motor.harmonics = c.motor.harmonics.map(
    (h: (typeof DEFAULT.motor.harmonics)[number], i: number) => ({
      type: ["sine", "triangle", "square", "sawtooth"].includes(h.type)
        ? h.type
        : "sine",
      ratio: finite(h.ratio, 0.25, 12, `harmonics[${i}].ratio`),
      gain: finite(h.gain, 0, 1, `harmonics[${i}].gain`),
    }),
  );
  c.inverter.enabled = Boolean(c.inverter?.enabled);
  c.inverter.baseFrequency = finite(
    c.inverter.baseFrequency,
    20,
    2000,
    "inverter.baseFrequency",
  );
  c.inverter.frequencyRange = finite(
    c.inverter.frequencyRange,
    0,
    4000,
    "inverter.frequencyRange",
  );
  c.inverter.gain = finite(c.inverter.gain, 0, 0.3, "inverter.gain");
  c.mechanical.frequency = finite(
    c.mechanical?.frequency,
    10,
    150,
    "mechanical.frequency",
  );
  c.mechanical.gain = finite(c.mechanical.gain, 0, 0.3, "mechanical.gain");
  c.ambience.noiseGain = finite(
    c.ambience?.noiseGain,
    0,
    0.2,
    "ambience.noiseGain",
  );
  c.ambience.lowpass = finite(
    c.ambience.lowpass,
    100,
    8000,
    "ambience.lowpass",
  );
  c.direction.upPitch = finite(
    c.direction?.upPitch,
    0.5,
    1.5,
    "direction.upPitch",
  );
  c.direction.downPitch = finite(
    c.direction.downPitch,
    0.5,
    1.5,
    "direction.downPitch",
  );
  c.speedClasses = c.speedClasses || structuredClone(DEFAULT.speedClasses);
  for (const key of ["low", "medium", "high", "ultra"] as const) {
    c.speedClasses[key] =
      c.speedClasses[key] ||
      structuredClone(
        DEFAULT.speedClasses[key as keyof typeof DEFAULT.speedClasses],
      );
    c.speedClasses[key].gainScale = finite(
      c.speedClasses[key].gainScale,
      0.2,
      2,
      `speedClasses.${key}.gainScale`,
    );
    c.speedClasses[key].pitchScale = finite(
      c.speedClasses[key].pitchScale,
      0.5,
      1.5,
      `speedClasses.${key}.pitchScale`,
    );
  }
  return c;
}
class MotorEngine {
  declare c: typeof DEFAULT;
  declare speedClass: keyof typeof DEFAULT.speedClasses;
  declare ctx: AudioContext | null;
  declare nodes: {
    osc: OscillatorNode;
    gain: GainNode;
    h: (typeof DEFAULT.motor.harmonics)[number];
  }[];
  declare started: boolean;
  declare inverter: OscillatorNode;
  declare inverterGain: GainNode;
  declare master: GainNode;
  declare mechanical: OscillatorNode;
  declare mechanicalGain: GainNode;
  declare noise: AudioBufferSourceNode;
  declare noiseFilter: BiquadFilterNode;
  declare noiseGain: GainNode;
  constructor(
    c: typeof DEFAULT,
    selectedClass: keyof typeof DEFAULT.speedClasses,
  ) {
    this.c = c;
    this.speedClass = selectedClass;
    this.ctx = null;
    this.nodes = [];
    this.started = false;
  }
  async start() {
    if (this.started) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) throw new Error("このブラウザはWeb Audio APIに対応していません");
    this.ctx = this.ctx || new Ctx();
    await this.ctx!.resume();
    const now = this.ctx!.currentTime;
    this.master = this.ctx!.createGain();
    this.master.gain.setValueAtTime(0, now);
    this.master.connect(this.ctx!.destination);
    this.c.motor.harmonics.forEach((h) => {
      const osc = this.ctx!.createOscillator(),
        gain = this.ctx!.createGain();
      osc.type = h.type as OscillatorType;
      gain.gain.value = h.gain;
      osc.connect(gain).connect(this.master);
      osc.start();
      this.nodes.push({ osc, gain, h });
    });
    if (this.c.inverter.enabled) {
      this.inverter = this.ctx!.createOscillator();
      this.inverter.type = "sawtooth";
      this.inverterGain = this.ctx!.createGain();
      this.inverterGain.gain.value = this.c.inverter.gain;
      this.inverter.connect(this.inverterGain).connect(this.master);
      this.inverter.start();
    }
    this.mechanical = this.ctx!.createOscillator();
    this.mechanical.type = "triangle";
    this.mechanicalGain = this.ctx!.createGain();
    this.mechanicalGain.gain.value = this.c.mechanical.gain;
    this.mechanical.connect(this.mechanicalGain).connect(this.master);
    this.mechanical.start();
    const noiseBuffer = this.ctx!.createBuffer(
        1,
        this.ctx!.sampleRate * 2,
        this.ctx!.sampleRate,
      ),
      data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = this.ctx!.createBufferSource();
    this.noise.buffer = noiseBuffer;
    this.noise.loop = true;
    this.noiseFilter = this.ctx!.createBiquadFilter();
    this.noiseFilter.type = "lowpass";
    this.noiseFilter.frequency.value = this.c.ambience.lowpass;
    this.noiseGain = this.ctx!.createGain();
    this.noiseGain.gain.value = this.c.ambience.noiseGain;
    this.noise
      .connect(this.noiseFilter)
      .connect(this.noiseGain)
      .connect(this.master);
    this.noise.start();
    this.started = true;
  }
  update(speed: number, accel = 0, direction = 1) {
    if (!this.started) return 0;
    const now = this.ctx!.currentTime,
      s = Math.max(0, Math.min(1, speed)),
      tuning = this.c.speedClasses[this.speedClass] || this.c.speedClasses.high,
      pitch =
        (direction >= 0
          ? this.c.direction.upPitch
          : this.c.direction.downPitch) * tuning.pitchScale,
      base =
        (this.c.motor.baseFrequency +
          this.c.motor.frequencyRange * s ** this.c.motor.speedExponent) *
        pitch;
    this.nodes.forEach(({ osc, h }) =>
      osc.frequency.setTargetAtTime(base * h.ratio, now, 0.035),
    );
    if (this.inverter)
      this.inverter.frequency.setTargetAtTime(
        (this.c.inverter.baseFrequency +
          this.c.inverter.frequencyRange * (0.18 + 0.82 * s)) *
          pitch,
        now,
        0.025,
      );
    this.mechanical.frequency.setTargetAtTime(
      this.c.mechanical.frequency * tuning.pitchScale * (1 + s * 0.16),
      now,
      0.06,
    );
    const motionGain =
      this.c.masterGain *
      tuning.gainScale *
      (s > 0.001 ? Math.min(1, 0.22 + s * 0.78 + Math.abs(accel) * 0.1) : 0);
    this.master.gain.setTargetAtTime(
      motionGain,
      now,
      s > 0.001 ? this.c.motor.attack : this.c.motor.release,
    );
    return base;
  }
  stop() {
    if (!this.started) return;
    const now = this.ctx!.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0, now, this.c.motor.release);
    const nodes = [
      ...this.nodes.map((n) => n.osc),
      this.inverter,
      this.mechanical,
      this.noise,
    ].filter(Boolean);
    setTimeout(
      () => {
        nodes.forEach((n) => {
          try {
            n.stop();
          } catch {}
        });
        try {
          this.master.disconnect();
        } catch {}
        this.started = false;
      },
      Math.max(250, this.c.motor.release * 5000),
    );
  }
}
function stringify() {
  return JSON.stringify(config, null, 2);
}
function renderJson() {
  $("json").value = stringify();
  syncSliders();
}
function message(text: string, error = false) {
  $("message").textContent = text;
  $("message").style.color = error ? "#ff9ba2" : "var(--ok)";
}
function syncSliders() {
  const map = {
    masterGain: config.masterGain,
    baseFrequency: config.motor.baseFrequency,
    frequencyRange: config.motor.frequencyRange,
    inverterGain: config.inverter.gain,
    mechanicalGain: config.mechanical.gain,
    noiseGain: config.ambience.noiseGain,
  };
  for (const [id, value] of Object.entries(map)) {
    const input = $(id);
    input.value = String(value);
    (input.nextElementSibling as HTMLOutputElement).value = Number(
      value,
    ).toFixed(id.toLowerCase().includes("frequency") ? 0 : 3);
  }
  const first = config.motor.harmonics[0]?.type || "sine",
    mixed = config.motor.harmonics.length > 1;
  const key = mixed
    ? config.motor.harmonics.some((h) => h.type === "sawtooth")
      ? "sineSaw"
      : "sineTriangle"
    : first;
  $("waveform").value = WAVEFORMS[key] ? key : "sine";
  $("waveformLabel").value = WAVEFORMS[$("waveform").value].label;
}
function applyJson() {
  try {
    config = validate(JSON.parse($("json").value));
    stop();
    renderJson();
    message(`「${config.name}」を適用したよ`);
    return true;
  } catch (e) {
    message((e as Error).message, true);
    return false;
  }
}
function replaceEngine() {
  if (engine) engine.stop();
  engine = new MotorEngine(config, speedClass);
  return engine.start();
}
function setMeter(phase: string, speed: number, frequency: number) {
  $("phase").textContent = phase;
  $("speed").textContent = `${Math.round(speed * 100)}%`;
  $("frequency").textContent = `${Math.round(frequency || 0)} Hz`;
  $("meterBar").style.width = `${Math.round(speed * 100)}%`;
}
function curve(t: number) {
  if (t < 0.24) {
    const u = t / 0.24;
    return { phase: "加速", speed: u * u * (3 - 2 * u), accel: 1 };
  }
  if (t < 0.67) return { phase: "定速", speed: 1, accel: 0 };
  if (t < 0.91) {
    const u = (t - 0.67) / 0.24;
    return { phase: "減速", speed: 1 - u * u * (3 - 2 * u), accel: -1 };
  }
  const u = (t - 0.91) / 0.09;
  return { phase: "着床", speed: 0.12 * (1 - u) ** 2, accel: -0.25 };
}
async function playCycle() {
  if (!applyJson()) return;
  await replaceEngine();
  cancelAnimationFrame(animation);
  const start = performance.now(),
    duration = 12000;
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / duration),
      v = curve(t),
      f = engine!.update(v.speed, v.accel, 1);
    setMeter(v.phase, v.speed, f);
    if (t < 1) animation = requestAnimationFrame(tick);
    else stop();
  };
  animation = requestAnimationFrame(tick);
}
async function preview(type: string) {
  if (!applyJson()) return;
  await replaceEngine();
  cancelAnimationFrame(animation);
  const states: Record<string, [string, number, number]> = {
      accel: ["加速", 0.55, 1],
      cruise: ["定速", 1, 0],
      decel: ["減速", 0.48, -1],
      landing: ["着床", 0.09, -0.2],
    },
    v = states[type],
    f = engine!.update(v[1], v[2], 1);
  setMeter(v[0], v[1], f);
}
function stop() {
  cancelAnimationFrame(animation);
  if (engine) engine.stop();
  engine = null;
  setMeter("停止", 0, 0);
}

$("apply").onclick = applyJson;
$("cycle").onclick = playCycle;
$("stop").onclick = stop;
document
  .querySelectorAll<HTMLButtonElement>("[data-preview]")
  .forEach((b) => (b.onclick = () => preview(b.dataset.preview!)));
document.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach(
  (b) =>
    (b.onclick = () => {
      config = validate(
        structuredClone(PRESETS[b.dataset.preset as keyof typeof PRESETS]),
      );
      stop();
      renderJson();
      message(`「${config.name}」を読み込んだよ`);
    }),
);
const sliderPaths = {
  masterGain: ["masterGain"],
  baseFrequency: ["motor", "baseFrequency"],
  frequencyRange: ["motor", "frequencyRange"],
  inverterGain: ["inverter", "gain"],
  mechanicalGain: ["mechanical", "gain"],
  noiseGain: ["ambience", "noiseGain"],
};
for (const [id, path] of Object.entries(sliderPaths)) {
  $(id).oninput = (e) => {
    let target: Record<string, unknown> = config;
    for (let i = 0; i < path.length - 1; i++)
      target = target[path[i]] as Record<string, unknown>;
    target[path.at(-1)!] = Number((e.target as HTMLInputElement).value);
    renderJson();
    message("調整値をJSONへ反映したよ");
  };
}
$("waveform").onchange = (e) => {
  const wave = WAVEFORMS[(e.target as HTMLInputElement).value];
  config.motor.harmonics = structuredClone(wave.harmonics);
  stop();
  renderJson();
  message(
    `${(e.target as HTMLSelectElement).selectedOptions[0].text}を基本波形へ設定したよ`,
  );
};
document.querySelectorAll<HTMLButtonElement>("[data-speed-class]").forEach(
  (button) =>
    (button.onclick = () => {
      speedClass = button.dataset
        .speedClass as keyof typeof DEFAULT.speedClasses;
      document
        .querySelectorAll<HTMLButtonElement>("[data-speed-class]")
        .forEach((b) => b.classList.toggle("active", b === button));
      stop();
      const t = config.speedClasses[speedClass];
      message(
        `${button.textContent}：音量×${t.gainScale.toFixed(2)}・音程×${t.pitchScale.toFixed(2)}`,
      );
    }),
);
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("json").value);
    message("JSONをクリップボードへコピーしたよ");
  } catch {
    message("コピーできなかったため、JSON欄を手動でコピーしてね", true);
  }
};
$("download").onclick = () => {
  if (!applyJson()) return;
  const blob = new Blob([stringify() + "\n"], { type: "application/json" }),
    a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "motor-sound-preset.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  message("motor-sound-preset.json を保存したよ");
};
addEventListener("beforeunload", stop);
renderJson();

export class ElevatorSoundConfig {
  master = {
    pitchCents: 37,
    octave: 5,
    volume: 0.5,
    waveform: "triangle" as OscillatorType,
    attackSeconds: 0.015,
    releaseSeconds: 1.5,
  };
  call = {
    notes: ["Eb", "G", "Bb"],
    durationSeconds: 0.6,
    spreadCents: 0,
  };
  arrivalUp = {
    notes: ["Eb", "G"],
    firstNoteDurationSeconds: 0.6,
    secondNoteDurationSeconds: 0.7,
    firstReleaseSeconds: 1.6,
    secondReleaseSeconds: 2.5,
    secondNoteStartSeconds: 0.3,
    firstVolumeScale: 1,
    secondVolumeScale: 1,
  };
  arrivalDown = {
    notes: ["G", "Eb"],
    firstNoteDurationSeconds: 0.6,
    secondNoteDurationSeconds: 0.7,
    firstReleaseSeconds: 1.6,
    secondReleaseSeconds: 2.5,
    secondNoteStartSeconds: 0.3,
    firstVolumeScale: 1,
    secondVolumeScale: 1,
  };
}

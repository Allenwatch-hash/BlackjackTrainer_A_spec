const KEY = "bjt:sound:v1";

export function loadSound(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

export function saveSound(on: boolean): void {
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // The toggle still works for this visit.
  }
}

let context: AudioContext | undefined;

function tone(audio: AudioContext, frequency: number, start: number, length: number, volume: number) {
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const at = audio.currentTime + start;
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(at);
  oscillator.stop(at + length);
}

/** Made in the browser, so there are no files to download and it works offline. Call from a tap or key press. */
export function playResult(correct: boolean): void {
  if (typeof AudioContext === "undefined") return;
  try {
    context ??= new AudioContext();
    if (context.state !== "running") void context.resume();
    if (correct) {
      tone(context, 880, 0, 0.09, 0.12);
      tone(context, 1319, 0.06, 0.14, 0.12);
    } else {
      tone(context, 196, 0, 0.22, 0.16);
    }
  } catch {
    // Sound is a bonus; never let it block an answer.
  }
}

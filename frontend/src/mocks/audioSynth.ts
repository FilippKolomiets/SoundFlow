/**
 * Generates clean, warm ambient/electronic WAV audio streams in-memory as Blob URLs
 * so the HTML5 Audio API works deterministically offline and in sandboxed previews.
 */

const generatedAudioCache = new Map<number, string>();

interface SynthProfile {
  chords: number[][];
  tempoSec: number;
  waveform: 'sine' | 'warm' | 'pluck';
  durationSec: number;
}

const PROFILES: Record<string, SynthProfile> = {
  ambient: {
    chords: [
      [220.0, 261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 246.94, 293.66, 392.0],
    ],
    tempoSec: 4,
    waveform: 'warm',
    durationSec: 28,
  },
  acoustic: {
    chords: [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 440.0],
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 246.94, 293.66, 392.0],
    ],
    tempoSec: 2.5,
    waveform: 'pluck',
    durationSec: 24,
  },
  jazz: {
    chords: [
      [146.83, 220.0, 261.63, 329.63],
      [196.0, 246.94, 349.23, 440.0],
      [130.81, 196.0, 246.94, 329.63],
      [164.81, 220.0, 293.66, 392.0],
    ],
    tempoSec: 3,
    waveform: 'sine',
    durationSec: 24,
  },
  electronic: {
    chords: [
      [130.81, 196.0, 261.63, 311.13],
      [116.54, 174.61, 233.08, 293.66],
      [103.83, 155.56, 207.65, 261.63],
      [116.54, 174.61, 233.08, 293.66],
    ],
    tempoSec: 2,
    waveform: 'warm',
    durationSec: 24,
  },
};

function getProfileForTrack(trackId: number, genreName: string): SynthProfile {
  const lower = genreName.toLowerCase();
  if (lower.includes('джаз') || lower.includes('неоклассика')) return PROFILES.jazz;
  if (lower.includes('инди') || lower.includes('фолк') || lower.includes('акустика')) return PROFILES.acoustic;
  if (lower.includes('электро') || lower.includes('даунтемпо')) return PROFILES.electronic;
  const keys = Object.keys(PROFILES);
  return PROFILES[keys[trackId % keys.length] ?? 'ambient'] ?? PROFILES.ambient;
}

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], {type: 'audio/wav'});
}

export function getOrCreateMockAudioUrl(trackId: number, genreName: string): string {
  if (typeof window === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return `mock://audio/${trackId}`;
  }

  const cached = generatedAudioCache.get(trackId);
  if (cached) return cached;

  const profile = getProfileForTrack(trackId, genreName);
  const sampleRate = 16000;
  const totalSamples = Math.floor(sampleRate * profile.durationSec);
  const samples = new Float32Array(totalSamples);

  const pitchShift = 1 + ((trackId % 5) - 2) * 0.03;

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate;
    const chordIndex = Math.floor(t / profile.tempoSec) % profile.chords.length;
    const localT = t % profile.tempoSec;
    const chord = profile.chords[chordIndex] ?? profile.chords[0]!;

    const barFadeIn = Math.min(1, localT / 0.28);
    const barFadeOut = Math.min(1, (profile.tempoSec - localT) / 0.35);
    const globalFadeIn = Math.min(1, t / 0.6);
    const globalFadeOut = Math.min(1, (profile.durationSec - t) / 0.8);
    const env = barFadeIn * barFadeOut * globalFadeIn * globalFadeOut;

    let value = 0;
    for (let n = 0; n < chord.length; n += 1) {
      const freq = (chord[n] ?? 220) * pitchShift;
      if (profile.waveform === 'pluck') {
        const arpDelay = n * 0.16;
        if (localT >= arpDelay) {
          const dt = localT - arpDelay;
          const pluckEnv = Math.exp(-dt * 2.1);
          value += (Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(4 * Math.PI * freq * t)) * pluckEnv;
        }
      } else if (profile.waveform === 'warm') {
        value += Math.sin(2 * Math.PI * freq * t) * 0.85 + Math.sin(2 * Math.PI * (freq * 0.5) * t) * 0.35;
      } else {
        value += Math.sin(2 * Math.PI * freq * t);
      }
    }

    samples[i] = (value / chord.length) * env * 0.28;
  }

  const blob = encodeWav(samples, sampleRate);
  const url = URL.createObjectURL(blob);
  generatedAudioCache.set(trackId, url);
  return url;
}

export interface EdlSegment {
  start: number;
  end: number;
  duration: number;
}

export interface SilenceCutResult {
  originalDuration: number;
  keptDuration: number;
  removedSilenceSeconds: number;
  segments: EdlSegment[];
  waveformPeaks: number[];
}

/**
 * KCut Offline Silence Cutter (100% Local Web Audio API)
 * Scans waveform in 20ms windows, strips silence below -35dB lasting > 0.4s
 */
export async function analyzeAudioSilenceLocal(
  file: File,
  thresholdDb = -35,
  minSilenceSec = 0.4
): Promise<SilenceCutResult> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const buf = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(buf);
    const channelData = audioBuffer.getChannelData(0);
    const sampleRate = audioBuffer.sampleRate;
    const totalDuration = audioBuffer.duration;

    const windowSec = 0.02; // 20ms analysis window
    const samplesPerWin = Math.max(1, Math.floor(sampleRate * windowSec));
    const totalWindows = Math.floor(channelData.length / samplesPerWin);
    const thresholdAmp = Math.pow(10, thresholdDb / 20);

    const isSpeech: boolean[] = new Array(totalWindows).fill(false);
    const allRms: number[] = new Array(totalWindows).fill(0);

    for (let w = 0; w < totalWindows; w++) {
      let sumSq = 0;
      const startIdx = w * samplesPerWin;
      for (let i = 0; i < samplesPerWin; i++) {
        const v = channelData[startIdx + i] || 0;
        sumSq += v * v;
      }
      const rms = Math.sqrt(sumSq / samplesPerWin);
      allRms[w] = rms;
      isSpeech[w] = rms >= thresholdAmp;
    }

    // Bridge short pauses <= minSilenceSec so natural word gaps aren't chopped
    const minSilenceWins = Math.ceil(minSilenceSec / windowSec);
    let i = 0;
    while (i < totalWindows) {
      if (!isSpeech[i]) {
        let j = i;
        while (j < totalWindows && !isSpeech[j]) j++;
        const silentLen = j - i;
        if (silentLen <= minSilenceWins && i > 0 && j < totalWindows) {
          for (let k = i; k < j; k++) isSpeech[k] = true;
        }
        i = j;
      } else {
        i++;
      }
    }

    // Build EDL segments with small 60ms padding
    const segments: EdlSegment[] = [];
    const padSec = 0.06;
    let idx = 0;
    while (idx < totalWindows) {
      if (isSpeech[idx]) {
        let endIdx = idx;
        while (endIdx < totalWindows && isSpeech[endIdx]) endIdx++;
        const s = Math.max(0, idx * windowSec - padSec);
        const e = Math.min(totalDuration, endIdx * windowSec + padSec);
        if (e - s >= 0.15) {
          if (segments.length > 0 && s <= segments[segments.length - 1].end) {
            segments[segments.length - 1].end = e;
            segments[segments.length - 1].duration = e - segments[segments.length - 1].start;
          } else {
            segments.push({ start: s, end: e, duration: e - s });
          }
        }
        idx = endIdx;
      } else {
        idx++;
      }
    }

    // Fallback if entire track was below threshold
    if (segments.length === 0 && totalDuration > 0) {
      segments.push({ start: 0, end: totalDuration, duration: totalDuration });
    }

    const keptDuration = segments.reduce((acc, seg) => acc + seg.duration, 0);
    const removedSilenceSeconds = Math.max(0, totalDuration - keptDuration);

    // Downsample 80 bars for mobile waveform visualizer
    const barCount = 80;
    const step = Math.max(1, Math.floor(totalWindows / barCount));
    const waveformPeaks: number[] = [];
    for (let b = 0; b < barCount; b++) {
      let maxRms = 0;
      for (let k = 0; k < step; k++) {
        const val = allRms[b * step + k] || 0;
        if (val > maxRms) maxRms = val;
      }
      waveformPeaks.push(Math.min(1, maxRms * 4.5));
    }

    return {
      originalDuration: totalDuration,
      keptDuration,
      removedSilenceSeconds,
      segments,
      waveformPeaks,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Local synthesized Pop SFX when product badges appear (zero external audio files needed)
 */
export function playLocalPopSfx(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.08);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
    setTimeout(() => ctx.close().catch(() => {}), 200);
  } catch {
    // Ignore audio context restriction if not user-gestured
  }
}

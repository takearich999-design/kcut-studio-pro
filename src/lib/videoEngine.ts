import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';
import { SceneTemplate, drawTemplateBackdrop } from './templates';
import { EdlSegment } from './audioCutter';

export interface VideoRenderInput {
  template: SceneTemplate;
  scriptLines: [string, string, string];
  productName: string;
  salePrice: string;
  originalPrice: string;
  showSafeZone: boolean;
  durationSec: number;
  modelImg?: HTMLImageElement | null;
  productImg?: HTMLImageElement | null;
  adImageEl?: HTMLImageElement | null;
  hookVideo?: HTMLVideoElement | null;
  bodyVideo?: HTMLVideoElement | null;
  ctaVideo?: HTMLVideoElement | null;
  audioFile?: File | null;
  edlSegments?: EdlSegment[];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawMediaWithZoom(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  W: number,
  H: number,
  zoom: number
) {
  const mw =
    media instanceof HTMLVideoElement
      ? media.videoWidth || 1080
      : media.naturalWidth || media.width || 1080;
  const mh =
    media instanceof HTMLVideoElement
      ? media.videoHeight || 1920
      : media.naturalHeight || media.height || 1920;

  const baseScale = Math.max(W / mw, H / mh) * zoom;
  const dw = mw * baseScale;
  const dh = mh * baseScale;
  const dx = (W - dw) / 2;
  const dy = (H - dh) / 2;
  ctx.drawImage(media, dx, dy, dw, dh);
}

/**
 * Renders a single 9:16 frame at time tSec (0 .. durationSec)
 */
export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  input: VideoRenderInput,
  tSec: number
) {
  const s = W / 1080;
  const total = Math.max(3, input.durationSec || 9);
  const segDur = total / 3;
  const segIdx = Math.min(2, Math.max(0, Math.floor(tSec / segDur)));
  const segProgress = Math.min(1, Math.max(0, (tSec - segIdx * segDur) / segDur));

  // 1. Template Backdrop
  drawTemplateBackdrop(ctx, W, H, input.template, tSec);

  // 2. Ken Burns + Rhythmic Jump-Cut Zoom
  const kenBurns =
    input.template.zoomStart +
    (input.template.zoomEnd - input.template.zoomStart) * segProgress;
  const jumpBeat =
    segProgress < 0.14
      ? 1 + (input.template.jumpCutZoom - 1) * (1 - segProgress / 0.14)
      : 1;
  const zoom = kenBurns * jumpBeat;

  // Choose visual for current segment: [Hook] -> [Main Body] -> [CTA]
  let activeMedia: HTMLImageElement | HTMLVideoElement | null = null;
  if (segIdx === 0) {
    activeMedia = input.hookVideo || input.modelImg || input.adImageEl || input.productImg || null;
  } else if (segIdx === 1) {
    activeMedia = input.bodyVideo || input.productImg || input.adImageEl || input.modelImg || null;
  } else {
    activeMedia = input.ctaVideo || input.adImageEl || input.productImg || input.modelImg || null;
  }

  if (activeMedia) {
    ctx.save();
    // Keep inside clean full-bleed or framed card depending on image aspect
    drawMediaWithZoom(ctx, activeMedia, W, H, zoom);
    // Subtle dark vignette at bottom for crisp Thai subtitle readability
    const vig = ctx.createLinearGradient(0, H * 0.45, 0, H);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.68)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, H * 0.45, W, H * 0.55);
    ctx.restore();
  }

  // 3. Product Pop-up Badge (appears in Body & CTA with rhythmic pop)
  if (segIdx >= 1 && (input.productName || input.salePrice)) {
    const popScale = segProgress < 0.18 ? 0.8 + (segProgress / 0.18) * 0.2 : 1;
    ctx.save();
    const bx = 56 * s;
    const by = 220 * s;
    ctx.translate(bx, by);
    ctx.scale(popScale, popScale);
    const bw = 540 * s;
    const bh = 112 * s;
    drawRoundedRect(ctx, 0, 0, bw, bh, 22 * s);
    ctx.fillStyle = 'rgba(9, 9, 11, 0.86)';
    ctx.fill();
    ctx.lineWidth = 3 * s;
    ctx.strokeStyle = input.template.accentColor;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(30 * s)}px Kanit, "Noto Sans Thai", sans-serif`;
    ctx.fillText(input.productName || 'สินค้าแนะนำ', 24 * s, 38 * s, bw - 48 * s);

    ctx.fillStyle = '#facc15';
    ctx.font = `900 ${Math.round(36 * s)}px Kanit, sans-serif`;
    const priceLabel = input.salePrice ? `ราคาพิเศษ ฿${input.salePrice}` : 'กดดูโปรในตะกร้า';
    ctx.fillText(priceLabel, 24 * s, 80 * s, bw - 48 * s);
    ctx.restore();
  }

  // 4. CapCut Viral Polish: High-Contrast Thai Kinetic Subtitles inside TikTok Safe Zone
  const line = (input.scriptLines[segIdx] || '').trim();
  if (line) {
    ctx.save();
    const subY = H * 0.68; // Strictly above TikTok bottom 25% UI zone
    const maxW = W * 0.78; // Keep clear of right 15% action buttons
    const fontSize = Math.round(52 * s);
    ctx.font = `900 ${fontSize}px Kanit, "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Word/character wrap for Thai
    const words = line.split(/\s+/);
    const lines: string[] = [];
    let current = '';
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > maxW && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);

    const lineH = fontSize * 1.32;
    const totalH = lines.length * lineH;
    const boxW = Math.min(
      maxW + 56 * s,
      Math.max(...lines.map((l) => ctx.measureText(l).width)) + 56 * s
    );
    const boxH = totalH + 34 * s;
    const cx = W * 0.46; // Slightly left of center to avoid TikTok right icons

    drawRoundedRect(ctx, cx - boxW / 2, subY - boxH / 2, boxW, boxH, 22 * s);
    ctx.fillStyle = input.template.subtitleBg;
    ctx.fill();

    ctx.fillStyle = input.template.subtitleText;
    lines.forEach((ln, idx) => {
      const ly = subY - totalH / 2 + lineH * (idx + 0.5);
      ctx.lineWidth = 6 * s;
      ctx.strokeStyle = input.template.subtitleStroke;
      if (input.template.subtitleText === '#ffffff') {
        ctx.strokeText(ln, cx, ly);
      }
      ctx.fillText(ln, cx, ly);
    });
    ctx.restore();
  }

  // 5. Optional Safe-Zone Visual Guide (hidden during export)
  if (input.showSafeZone) {
    ctx.save();
    ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
    ctx.fillRect(0, 0, W, H * 0.14); // Top 14%
    ctx.fillRect(0, H * 0.75, W, H * 0.25); // Bottom 25%
    ctx.fillRect(W * 0.85, H * 0.14, W * 0.15, H * 0.61); // Right 15%

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
    ctx.lineWidth = 3 * s;
    ctx.setLineDash([14 * s, 10 * s]);
    ctx.strokeRect(20 * s, H * 0.14, W * 0.83, H * 0.61);
    ctx.restore();
  }
}

let ffmpegInstance: FFmpeg | null = null;

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance && ffmpegInstance.loaded) return ffmpegInstance;
  const ffmpeg = new FFmpeg();
  const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
  await ffmpeg.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
  });
  ffmpegInstance = ffmpeg;
  return ffmpeg;
}

export interface ExportResult {
  blob: Blob;
  url: string;
  ext: 'mp4' | 'webm';
  engine: 'ffmpeg' | 'mediarecorder';
}

/**
 * Local 1080x1920 Video Exporter
 * Uses @ffmpeg/ffmpeg (H.264 MP4) with automatic offline Canvas/MediaRecorder fallback.
 */
export async function exportVideo1080p(
  input: VideoRenderInput,
  onProgress: (pct: number, status: string) => void
): Promise<ExportResult> {
  const W = 1080;
  const H = 1920;
  const fps = 24;
  const duration = Math.max(3, input.durationSec || 9);
  const totalFrames = Math.round(duration * fps);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const cleanInput: VideoRenderInput = { ...input, showSafeZone: false };

  // Try @ffmpeg/ffmpeg first for guaranteed H.264 .mp4
  try {
    onProgress(5, 'กำลังโหลดเอนจิน FFmpeg ในเครื่อง...');
    const ffmpeg = await getFFmpeg();

    for (let f = 0; f < totalFrames; f++) {
      const t = f / fps;
      renderVideoFrame(ctx, W, H, cleanInput, t);
      const blob = await new Promise<Blob>((res) =>
        canvas.toBlob((b) => res(b!), 'image/jpeg', 0.9)
      );
      const buf = new Uint8Array(await blob.arrayBuffer());
      const name = `f_${String(f).padStart(4, '0')}.jpg`;
      await ffmpeg.writeFile(name, buf);
      if (f % 6 === 0) {
        onProgress(10 + Math.round((f / totalFrames) * 55), `กำลังประกอบเฟรม ${f + 1}/${totalFrames}...`);
      }
    }

    onProgress(70, 'กำลังเข้ารหัส H.264 1080x1920 MP4...');
    const args = ['-framerate', String(fps), '-i', 'f_%04d.jpg'];
    if (input.audioFile) {
      const audBuf = new Uint8Array(await input.audioFile.arrayBuffer());
      await ffmpeg.writeFile('voice.audio', audBuf);
      args.push('-i', 'voice.audio', '-shortest');
    }
    args.push(
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-preset',
      'ultrafast',
      '-crf',
      '23',
      '-movflags',
      '+faststart',
      'out.mp4'
    );
    await ffmpeg.exec(args);

    onProgress(95, 'กำลังเตรียมไฟล์ MP4...');
    const data = await ffmpeg.readFile('out.mp4');
    const mp4Bytes = data instanceof Uint8Array ? new Uint8Array(data) : new TextEncoder().encode(String(data));
    const outBlob = new Blob([mp4Bytes], { type: 'video/mp4' });

    // Cleanup temp files
    for (let f = 0; f < totalFrames; f++) {
      await ffmpeg.deleteFile(`f_${String(f).padStart(4, '0')}.jpg`).catch(() => {});
    }
    await ffmpeg.deleteFile('out.mp4').catch(() => {});
    if (input.audioFile) await ffmpeg.deleteFile('voice.audio').catch(() => {});

    onProgress(100, 'เรนเดอร์สำเร็จ!');
    return {
      blob: outBlob,
      url: URL.createObjectURL(outBlob),
      ext: 'mp4',
      engine: 'ffmpeg',
    };
  } catch {
    // 100% Offline MediaRecorder fallback (runs completely without network)
    onProgress(15, 'กำลังเรนเดอร์แบบออฟไลน์ (WebCodecs/Canvas)...');
    const stream = canvas.captureStream(fps);
    const mimeCandidates = [
      { mime: 'video/mp4;codecs=avc1', ext: 'mp4' as const },
      { mime: 'video/mp4', ext: 'mp4' as const },
      { mime: 'video/webm;codecs=vp9', ext: 'webm' as const },
      { mime: 'video/webm', ext: 'webm' as const },
    ];
    const picked =
      mimeCandidates.find((c) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)) ||
      { mime: '', ext: 'webm' as const };

    const recorder = picked.mime
      ? new MediaRecorder(stream, { mimeType: picked.mime, videoBitsPerSecond: 6_000_000 })
      : new MediaRecorder(stream);

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const donePromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: picked.mime || 'video/webm' }));
    });

    recorder.start(200);
    const startMs = performance.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        const elapsed = (performance.now() - startMs) / 1000;
        if (elapsed >= duration) {
          resolve();
          return;
        }
        renderVideoFrame(ctx, W, H, cleanInput, elapsed);
        onProgress(15 + Math.round((elapsed / duration) * 80), `กำลังบันทึกวิดีโอ 1080p (${elapsed.toFixed(1)}s)...`);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    recorder.stop();
    const outBlob = await donePromise;
    onProgress(100, 'เรนเดอร์สำเร็จ!');
    return {
      blob: outBlob,
      url: URL.createObjectURL(outBlob),
      ext: picked.ext,
      engine: 'mediarecorder',
    };
  }
}

import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';
import { SceneTemplate, drawTemplateBackdrop } from './templates';
import { EdlSegment } from './audioCutter';

export type BeatMediaItem = HTMLImageElement | HTMLVideoElement | null;

export interface VideoRenderInput {
  template: SceneTemplate;
  scriptLines: [string, string, string];
  topHookHeadline?: string;
  productName: string;
  salePrice: string;
  originalPrice: string;
  showSafeZone: boolean;
  durationSec: number;
  fourBeatMode?: boolean;
  beatDurationSec?: number;
  fourBeatMedia?: [BeatMediaItem, BeatMediaItem, BeatMediaItem, BeatMediaItem];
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
  zoom: number,
  preserveLabelCrisp = false
) {
  const mw =
    media instanceof HTMLVideoElement
      ? media.videoWidth || 1080
      : media.naturalWidth || media.width || 1080;
  const mh =
    media instanceof HTMLVideoElement
      ? media.videoHeight || 1920
      : media.naturalHeight || media.height || 1920;

  if (preserveLabelCrisp && mw / mh > 0.72) {
    // Blurred ambient backdrop + crisp undistorted contain fit so product logos/labels never crop or warp
    ctx.save();
    ctx.filter = 'blur(26px) brightness(0.55)';
    const bgScale = Math.max(W / mw, H / mh);
    const bgW = mw * bgScale;
    const bgH = mh * bgScale;
    ctx.drawImage(media, (W - bgW) / 2, (H - bgH) / 2, bgW, bgH);
    ctx.restore();

    const fgScale = Math.min((W * 0.92) / mw, (H * 0.56) / mh) * zoom;
    const fgW = mw * fgScale;
    const fgH = mh * fgScale;
    const fx = (W - fgW) / 2;
    const fy = H * 0.25 + (H * 0.5 - fgH) / 2;
    ctx.save();
    drawRoundedRect(ctx, fx, fy, fgW, fgH, W * 0.028);
    ctx.clip();
    ctx.drawImage(media, fx, fy, fgW, fgH);
    ctx.restore();
    return;
  }

  const baseScale = Math.max(W / mw, H / mh) * zoom;
  const dw = mw * baseScale;
  const dh = mh * baseScale;
  const dx = (W - dw) / 2;
  const dy = (H - dh) / 2;
  ctx.drawImage(media, dx, dy, dw, dh);
}

const BEAT_LABELS = [
  '1. ปัญหาที่เจอ',
  '2. โคลสอัปสินค้า',
  '3. ตอนใช้งานจริง',
  '4. กล่อง & ป้ายราคา',
];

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
  const isFourBeat = Boolean(input.fourBeatMode);
  const beatDur = Math.min(2.5, Math.max(1.5, input.beatDurationSec || 2.0));
  const total = isFourBeat ? beatDur * 4 : Math.max(3, input.durationSec || 9);

  // 1. Template Backdrop
  drawTemplateBackdrop(ctx, W, H, input.template, tSec);

  let segIdx = 0;
  let segProgress = 0;
  let activeMedia: BeatMediaItem = null;

  if (isFourBeat) {
    segIdx = Math.min(3, Math.max(0, Math.floor(tSec / beatDur)));
    segProgress = Math.min(1, Math.max(0, (tSec - segIdx * beatDur) / beatDur));
    const beats = input.fourBeatMedia || [null, null, null, null];
    activeMedia =
      beats[segIdx] ||
      beats.find(Boolean) ||
      (segIdx === 3 ? input.adImageEl : null) ||
      input.productImg ||
      input.modelImg ||
      null;
  } else {
    const segDur = total / 3;
    segIdx = Math.min(2, Math.max(0, Math.floor(tSec / segDur)));
    segProgress = Math.min(1, Math.max(0, (tSec - segIdx * segDur) / segDur));
    if (segIdx === 0) {
      activeMedia = input.hookVideo || input.modelImg || input.adImageEl || input.productImg || null;
    } else if (segIdx === 1) {
      activeMedia = input.bodyVideo || input.productImg || input.adImageEl || input.modelImg || null;
    } else {
      activeMedia = input.ctaVideo || input.adImageEl || input.productImg || input.modelImg || null;
    }
  }

  // 2. Ken Burns + Fast Jump-Cut Zoom
  const kenBurns =
    input.template.zoomStart +
    (input.template.zoomEnd - input.template.zoomStart) * segProgress;
  const jumpBeat =
    segProgress < 0.16
      ? 1 + (input.template.jumpCutZoom - 1) * (1 - segProgress / 0.16)
      : 1;
  const zoom = kenBurns * jumpBeat;

  if (activeMedia) {
    ctx.save();
    drawMediaWithZoom(ctx, activeMedia, W, H, zoom, isFourBeat);
    const vig = ctx.createLinearGradient(0, H * 0.45, 0, H);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.68)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, H * 0.45, W, H * 0.55);
    ctx.restore();
  }

  // 3. Top-Center Bold Hook Caption Engine (18% - 24% from top, Kanit Black + thick black stroke)
  const topHook = (input.topHookHeadline || '').trim();
  if (topHook) {
    ctx.save();
    const hookY = H * 0.2;
    const maxHookW = W * 0.82;
    const hookFontSize = Math.round(56 * s);
    ctx.font = `900 ${hookFontSize}px Kanit, "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const words = topHook.split(/\s+/);
    const hookLines: string[] = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxHookW && cur) {
        hookLines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) hookLines.push(cur);

    const lh = hookFontSize * 1.24;
    const totalHookH = hookLines.length * lh;
    hookLines.slice(0, 2).forEach((ln, idx) => {
      const ly = hookY - totalHookH / 2 + lh * (idx + 0.5);
      ctx.lineWidth = 14 * s;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#09090b';
      ctx.strokeText(ln, W * 0.48, ly, maxHookW);
      ctx.fillStyle = idx === 0 ? '#facc15' : '#ffffff';
      ctx.fillText(ln, W * 0.48, ly, maxHookW);
    });
    ctx.restore();
  }

  // 4. Beat / Product Pop-up Badge
  const showPriceBadge = isFourBeat
    ? segIdx === 3 && (input.productName || input.salePrice)
    : segIdx >= 1 && (input.productName || input.salePrice);

  if (showPriceBadge) {
    const popScale = segProgress < 0.18 ? 0.82 + (segProgress / 0.18) * 0.18 : 1;
    ctx.save();
    const bx = 54 * s;
    const by = topHook ? H * 0.275 : 220 * s;
    ctx.translate(bx, by);
    ctx.scale(popScale, popScale);
    const bw = 540 * s;
    const bh = 112 * s;
    drawRoundedRect(ctx, 0, 0, bw, bh, 22 * s);
    ctx.fillStyle = 'rgba(9, 9, 11, 0.88)';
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

  // Subtle 4-Beat step pill when in 4-Beat mode
  if (isFourBeat) {
    ctx.save();
    ctx.fillStyle = 'rgba(9, 9, 11, 0.72)';
    drawRoundedRect(ctx, 52 * s, H * 0.155, 290 * s, 44 * s, 14 * s);
    ctx.fill();
    ctx.fillStyle = input.template.accentColor;
    ctx.font = `700 ${Math.round(22 * s)}px Kanit, "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(BEAT_LABELS[segIdx] || '', 68 * s, H * 0.155 + 22 * s);
    ctx.restore();
  }

  // 5. CapCut Viral Polish: High-Contrast Thai Kinetic Subtitles inside Universal 4-Platform Safe Zone
  const subIdx = isFourBeat ? Math.min(2, Math.floor((segIdx / 4) * 3)) : segIdx;
  const line = (input.scriptLines[subIdx] || '').trim();
  if (line) {
    ctx.save();
    const subY = H * 0.65; // Strictly above bottom 28% UI across all 4 platforms
    const maxW = W * 0.76; // Clear of right 16% icons
    const fontSize = Math.round(50 * s);
    ctx.font = `900 ${fontSize}px Kanit, "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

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
    const cx = W * 0.45;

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

  // 6. Universal 4-Platform Safe-Zone Visual Guide (Shopee, Reels, TikTok, Shorts)
  if (input.showSafeZone) {
    ctx.save();
    ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
    ctx.fillRect(0, 0, W, H * 0.15); // Top 15% (Tabs / Notch)
    ctx.fillRect(0, H * 0.72, W, H * 0.28); // Bottom 28% (Basket / Captions / Nav)
    ctx.fillRect(W * 0.84, H * 0.15, W * 0.16, H * 0.57); // Right 16% (Like / Share / Comment)

    ctx.strokeStyle = 'rgba(52, 211, 153, 0.9)';
    ctx.lineWidth = 3 * s;
    ctx.setLineDash([14 * s, 10 * s]);
    ctx.strokeRect(20 * s, H * 0.15, W * 0.82 - 20 * s, H * 0.57);

    ctx.fillStyle = 'rgba(16, 185, 129, 0.92)';
    ctx.font = `700 ${Math.round(22 * s)}px Kanit, "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('✓ Universal Safe Zone (Shopee • Reels • TikTok • Shorts)', W * 0.45, H * 0.13);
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

export async function exportVideo1080p(
  input: VideoRenderInput,
  onProgress: (pct: number, status: string) => void
): Promise<ExportResult> {
  const W = 1080;
  const H = 1920;
  const fps = 24;
  const isFourBeat = Boolean(input.fourBeatMode);
  const beatDur = Math.min(2.5, Math.max(1.5, input.beatDurationSec || 2.0));
  const duration = isFourBeat ? beatDur * 4 : Math.max(3, input.durationSec || 9);
  const totalFrames = Math.round(duration * fps);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const cleanInput: VideoRenderInput = { ...input, showSafeZone: false };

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

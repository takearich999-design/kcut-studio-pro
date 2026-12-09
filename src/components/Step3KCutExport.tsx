'use client';

import React, { useEffect, useRef, useState } from 'react';
import { SceneTemplate, getTemplateById, TemplateId } from '@/lib/templates';
import { SilenceCutResult, analyzeAudioSilenceLocal, playLocalPopSfx } from '@/lib/audioCutter';
import {
  BeatMediaItem,
  VideoRenderInput,
  renderVideoFrame,
  exportVideo1080p,
  ExportResult,
} from '@/lib/videoEngine';

interface Props {
  activeTemplate: SceneTemplate;
  batchMode: boolean;
  batchTemplates: TemplateId[];
  fourBeatMode: boolean;
  beatDurationSec: number;
  fourBeatMedia: [BeatMediaItem, BeatMediaItem, BeatMediaItem, BeatMediaItem];
  productName: string;
  salePrice: string;
  originalPrice: string;
  modelImg: HTMLImageElement | null;
  productImg: HTMLImageElement | null;
  adImageEl: HTMLImageElement | null;
}

export default function Step3KCutExport({
  activeTemplate,
  batchMode,
  batchTemplates,
  fourBeatMode,
  beatDurationSec,
  fourBeatMedia,
  productName,
  salePrice,
  originalPrice,
  modelImg,
  productImg,
  adImageEl,
}: Props) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [topHookHeadline, setTopHookHeadline] = useState('แก้ปัญหานี้จบใน 10 วิ!');
  const [scriptText, setScriptText] = useState(
    'เบื่อไหมปัญหาเดิมๆ ที่แก้ไม่จบ\nลองตัวนี้เลย ใช้งานง่ายมาก\nพิกัดปักไว้ในตะกร้าซ้ายล่างแล้วนะ'
  );
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [durationSec, setDurationSec] = useState(9);

  // KCut Silence Cutter state
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [analyzingAudio, setAnalyzingAudio] = useState(false);
  const [cutResult, setCutResult] = useState<SilenceCutResult | null>(null);

  // Concat video clips (optional)
  const [hookVideo, setHookVideo] = useState<HTMLVideoElement | null>(null);
  const [bodyVideo, setBodyVideo] = useState<HTMLVideoElement | null>(null);
  const [ctaVideo, setCtaVideo] = useState<HTMLVideoElement | null>(null);
  const [clipLabels, setClipLabels] = useState<[string, string, string]>(['', '', '']);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const rafRef = useRef<number | null>(null);
  const playStartRef = useRef<number>(0);

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportStatus, setExportStatus] = useState('');
  const [exportedList, setExportedList] = useState<
    Array<{ templateName: string; result: ExportResult }>
  >([]);

  const parsedLines = scriptText.split('\n').map((l) => l.trim());
  const scriptLines: [string, string, string] = [
    parsedLines[0] || '',
    parsedLines[1] || '',
    parsedLines[2] || '',
  ];

  const effectiveDuration = fourBeatMode ? beatDurationSec * 4 : durationSec;

  const renderInput: VideoRenderInput = {
    template: activeTemplate,
    scriptLines,
    topHookHeadline,
    productName,
    salePrice,
    originalPrice,
    showSafeZone,
    durationSec: effectiveDuration,
    fourBeatMode,
    beatDurationSec,
    fourBeatMedia,
    modelImg,
    productImg,
    adImageEl,
    hookVideo,
    bodyVideo,
    ctaVideo,
    audioFile,
    edlSegments: cutResult?.segments,
  };

  // Draw static frame when paused or inputs change
  useEffect(() => {
    if (isPlaying) return;
    const c = previewCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    renderVideoFrame(ctx, c.width, c.height, renderInput, currentTime);
  });

  // Playback loop
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    playStartRef.current = performance.now() - currentTime * 1000;
    let lastSeg = -1;

    const tick = () => {
      const elapsed = (performance.now() - playStartRef.current) / 1000;
      if (elapsed >= effectiveDuration) {
        setIsPlaying(false);
        setCurrentTime(0);
        return;
      }
      const seg = Math.floor(elapsed / (effectiveDuration / (fourBeatMode ? 4 : 3)));
      if (seg !== lastSeg && seg >= 1) {
        playLocalPopSfx();
      }
      lastSeg = seg;

      setCurrentTime(elapsed);
      const c = previewCanvasRef.current;
      const ctx = c?.getContext('2d');
      if (c && ctx) {
        renderVideoFrame(ctx, c.width, c.height, renderInput, elapsed);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying]);

  async function handleAudioUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAudioFile(file);
    setAnalyzingAudio(true);
    try {
      const res = await analyzeAudioSilenceLocal(file, -35, 0.4);
      setCutResult(res);
      if (res.keptDuration >= 3) {
        setDurationSec(Math.min(30, Math.max(4, Math.round(res.keptDuration * 10) / 10)));
      }
      playLocalPopSfx();
    } catch {
      alert('ไม่สามารถถอดรหัสไฟล์เสียงนี้ได้ กรุณาลองไฟล์ MP3/WAV/M4A/MP4 อื่น');
    } finally {
      setAnalyzingAudio(false);
    }
  }

  function handleClipUpload(slot: 0 | 1 | 2, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.src = url;
    vid.muted = true;
    vid.playsInline = true;
    vid.loop = true;
    vid.onloadeddata = () => {
      vid.play().catch(() => {});
      if (slot === 0) setHookVideo(vid);
      if (slot === 1) setBodyVideo(vid);
      if (slot === 2) setCtaVideo(vid);
      setClipLabels((prev) => {
        const next: [string, string, string] = [...prev];
        next[slot] = file.name.slice(0, 12);
        return next;
      });
    };
  }

  async function handleExportAll() {
    setIsPlaying(false);
    setIsExporting(true);
    setExportPct(0);
    setExportedList([]);

    const targetIds: TemplateId[] =
      batchMode && batchTemplates.length > 0 ? batchTemplates : [activeTemplate.id];

    const results: Array<{ templateName: string; result: ExportResult }> = [];
    try {
      for (let i = 0; i < targetIds.length; i++) {
        const tpl = getTemplateById(targetIds[i]);
        const prefix = targetIds.length > 1 ? `[${i + 1}/${targetIds.length} ${tpl.nameTh}] ` : '';
        const res = await exportVideo1080p(
          { ...renderInput, template: tpl, showSafeZone: false },
          (pct, msg) => {
            setExportPct(pct);
            setExportStatus(prefix + msg);
          }
        );
        results.push({ templateName: tpl.nameTh, result: res });
      }
      setExportedList(results);
      playLocalPopSfx();
    } catch (err) {
      alert('ส่งออกไม่สำเร็จ: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsExporting(false);
    }
  }

  async function handleNativeShare(item: ExportResult, label: string) {
    const file = new File([item.blob], `kcut_pro_1080x1920.${item.ext}`, {
      type: item.blob.type || 'video/mp4',
    });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: `KCUT STUDIO PRO — ${label}`,
          files: [file],
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      alert('อุปกรณ์นี้ไม่รองรับการแชร์ไฟล์ตรง กรุณากดปุ่ม "บันทึกลงมือถือ" แทนครับ');
    }
  }

  return (
    <div className="space-y-4">
      {/* KCut Offline Silence Cutter */}
      <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-amber-400">✂️ KCut ตัดความเงียบอัตโนมัติ (ออฟไลน์)</h2>
            <p className="text-[11px] text-zinc-400">สแกนคลื่นเสียงในเครื่อง ตัดช่วงเงียบ &lt;-35dB (&gt;0.4 วิ)</p>
          </div>
          <label className="px-3 py-1.5 rounded-xl bg-zinc-800 border border-zinc-700 text-xs font-bold cursor-pointer shrink-0">
            {analyzingAudio ? 'กำลังสแกน...' : '🎙️ เลือกไฟล์เสียง'}
            <input
              type="file"
              accept="audio/*,video/*"
              className="hidden"
              onChange={handleAudioUpload}
            />
          </label>
        </div>

        {cutResult && (
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-400 font-bold">
                ✓ ตัดเงียบออก {cutResult.removedSilenceSeconds.toFixed(1)} วิ ({cutResult.segments.length} ช่วงพูด)
              </span>
              <span className="text-zinc-400 font-mono">
                {cutResult.keptDuration.toFixed(1)}s / {cutResult.originalDuration.toFixed(1)}s
              </span>
            </div>
            {/* Waveform Bars */}
            <div className="h-9 flex items-end gap-[2px]">
              {cutResult.waveformPeaks.map((pk, idx) => (
                <div
                  key={idx}
                  className="flex-1 bg-amber-400/80 rounded-t-sm"
                  style={{ height: `${Math.max(10, Math.round(pk * 100))}%` }}
                />
              ))}
            </div>
            <div className="text-[10px] text-zinc-500 font-mono truncate">
              EDL: {cutResult.segments.map((s) => `${s.start.toFixed(1)}-${s.end.toFixed(1)}s`).join(' | ')}
            </div>
          </div>
        )}
      </section>

      {/* Concat Clips & Top Hook + 3-Line Quick Script */}
      <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-amber-400">🔥 พาดหัวคลิปด้านบน (Top Hook Headline)</h2>
            <span className="text-[10px] text-zinc-400">โซนบน 18–24% ไม่บังสินค้า</span>
          </div>
          <input
            type="text"
            value={topHookHeadline}
            onChange={(e) => setTopHookHeadline(e.target.value)}
            placeholder="เช่น แก้ปัญหานี้จบใน 10 วิ! / ของมันต้องมีติดบ้าน"
            className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-amber-500/40 text-sm font-bold text-amber-300 thai-crisp"
          />
        </div>

        <div>
          <h2 className="text-sm font-bold">🎬 สคริปต์ซับเด้ง 3 บรรทัด (CapCut Style)</h2>
          <p className="text-[11px] text-zinc-400">บรรทัด 1 = Hook • บรรทัด 2 = เนื้อหา • บรรทัด 3 = ชี้ตะกร้า</p>
        </div>
        <textarea
          rows={3}
          value={scriptText}
          onChange={(e) => setScriptText(e.target.value)}
          className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs leading-relaxed thai-crisp"
        />

        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-zinc-300">
            ต่อคลิปอัตโนมัติ [Hook] + [Main] + [CTA] <span className="text-zinc-500 font-normal">(ไม่ใส่ = ใช้ภาพ Ken Burns)</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['Hook', 'Main Body', 'CTA'] as const).map((label, idx) => (
              <label
                key={label}
                className="py-2 px-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-950 text-center text-[11px] font-semibold cursor-pointer truncate"
              >
                {clipLabels[idx] ? `✓ ${clipLabels[idx]}` : `+ ${label}`}
                <input
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => handleClipUpload(idx as 0 | 1 | 2, e)}
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Live 9:16 Preview & Controls */}
      <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold">
            พรีวิว 9:16 ({fourBeatMode ? '4 จังหวะ • ' : ''}{activeTemplate.nameTh})
          </span>
          <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showSafeZone}
              onChange={(e) => setShowSafeZone(e.target.checked)}
            />
            <span>Safe Zone (4 แพลตฟอร์ม)</span>
          </label>
        </div>

        <div className="flex justify-center">
          <canvas
            ref={previewCanvasRef}
            width={540}
            height={960}
            className="w-[230px] aspect-[9/16] rounded-2xl border border-zinc-700 shadow-xl bg-black"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (!isPlaying) playLocalPopSfx();
              setIsPlaying(!isPlaying);
            }}
            className="py-3 rounded-xl border border-zinc-700 bg-zinc-800 text-xs font-bold"
          >
            {isPlaying ? `⏸ หยุด (${currentTime.toFixed(1)}s)` : `▶ เล่นดู (${effectiveDuration.toFixed(1)}s)`}
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportAll}
            className="py-3 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-black active:scale-[0.98]"
          >
            {isExporting
              ? `⏳ ${exportPct}%`
              : batchMode && batchTemplates.length > 1
              ? `⬇ ส่งออก ${batchTemplates.length} คลิป MP4`
              : '⬇ สร้างไฟล์ 1080p MP4'}
          </button>
        </div>

        {isExporting && (
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-1.5">
            <div className="text-xs text-emerald-400 font-semibold">{exportStatus}</div>
            <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-150"
                style={{ width: `${exportPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Exported Videos List */}
        {exportedList.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-zinc-800">
            <div className="text-xs font-bold text-emerald-400">
              ✓ เรนเดอร์เสร็จแล้ว ({exportedList.length} คลิป • 1080×1920)
            </div>
            {exportedList.map((item, idx) => (
              <div
                key={idx}
                className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">{item.templateName}</span>
                  <span className="text-zinc-400 font-mono">
                    {(item.result.blob.size / (1024 * 1024)).toFixed(2)} MB • .{item.result.ext.toUpperCase()}
                  </span>
                </div>
                <video
                  src={item.result.url}
                  controls
                  playsInline
                  className="w-full max-w-[210px] mx-auto aspect-[9/16] rounded-xl bg-black border border-zinc-800"
                />
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={item.result.url}
                    download={`kcut_pro_${idx + 1}_1080x1920.${item.result.ext}`}
                    className="py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-xs font-black text-center block"
                  >
                    บันทึกลงมือถือ (MP4)
                  </a>
                  <button
                    type="button"
                    onClick={() => handleNativeShare(item.result, item.templateName)}
                    className="py-2.5 rounded-xl border border-zinc-700 bg-zinc-800 text-xs font-bold"
                  >
                    📤 แชร์ (Android)
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

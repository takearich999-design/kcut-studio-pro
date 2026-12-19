'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SCENE_TEMPLATES, SceneTemplate, getTemplateById, TemplateId } from '@/lib/templates';
import { SilenceCutResult, analyzeAudioSilenceLocal, playLocalPopSfx } from '@/lib/audioCutter';
import {
  BeatMediaItem,
  ClipVariationSpec,
  VideoRenderInput,
  renderVideoFrame,
  exportVideo1080p,
  ExportResult,
  mapOutputTimeToSourceTime,
} from '@/lib/videoEngine';
import {
  checkTikTokForbiddenWords,
  exportCoverImagePng,
  generateCaptionAndHashtags,
  generateHookVariations,
  generateScriptVariations,
} from '@/lib/postPackage';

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

interface ExportedBundle {
  templateName: string;
  hookHeadline: string;
  caption: string;
  coverUrl: string;
  result: ExportResult;
}

const VARIATION_PRESETS: ClipVariationSpec[] = [
  { zoomOffset: 0.0, panX: 0.0, brightness: 1.0, contrast: 1.0, hookColor: '#facc15' },
  { zoomOffset: 0.03, panX: -0.35, brightness: 1.04, contrast: 1.05, hookColor: '#38bdf8' },
  { zoomOffset: 0.05, panX: 0.35, brightness: 0.97, contrast: 1.07, hookColor: '#4ade80' },
  { zoomOffset: 0.02, panX: -0.2, brightness: 1.03, contrast: 1.02, hookColor: '#fb7185' },
  { zoomOffset: 0.04, panX: 0.2, brightness: 0.98, contrast: 1.06, hookColor: '#facc15' },
];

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
  const [captionText, setCaptionText] = useState(() =>
    generateCaptionAndHashtags(
      productName,
      salePrice,
      originalPrice,
      activeTemplate,
      'แก้ปัญหานี้จบใน 10 วิ!'
    )
  );
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [durationSec, setDurationSec] = useState(9);

  // KCut Silence Cutter + Single Video Auto-Cut state
  const [silenceDb, setSilenceDb] = useState(-35);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [singleVideo, setSingleVideo] = useState<HTMLVideoElement | null>(null);
  const [singleVideoName, setSingleVideoName] = useState('');
  const [analyzingAudio, setAnalyzingAudio] = useState(false);
  const [cutResult, setCutResult] = useState<SilenceCutResult | null>(null);

  // Concat video clips (optional)
  const [hookVideo, setHookVideo] = useState<HTMLVideoElement | null>(null);
  const [bodyVideo, setBodyVideo] = useState<HTMLVideoElement | null>(null);
  const [ctaVideo, setCtaVideo] = useState<HTMLVideoElement | null>(null);
  const [clipLabels, setClipLabels] = useState<[string, string, string]>(['', '', '']);

  // Batch variation count (1, 3, 5, 10) & Mobile Resolution
  const [variationCount, setVariationCount] = useState<number>(1);
  const [resolution, setResolution] = useState<'720p' | '1080p'>('1080p');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [isListeningSpeech, setIsListeningSpeech] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      setResolution('720p');
    }
  }, []);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const rafRef = useRef<number | null>(null);
  const playStartRef = useRef<number>(0);

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportPct, setExportPct] = useState(0);
  const [exportStatus, setExportStatus] = useState('');
  const [exportedList, setExportedList] = useState<ExportedBundle[]>([]);

  const parsedLines = scriptText.split('\n').map((l) => l.trim());
  const scriptLines: [string, string, string] = [
    parsedLines[0] || '',
    parsedLines[1] || '',
    parsedLines[2] || '',
  ];

  const effectiveDuration =
    fourBeatMode && !singleVideo ? beatDurationSec * 4 : durationSec;

  const forbiddenCheck = useMemo(
    () => checkTikTokForbiddenWords(`${topHookHeadline}\n${scriptText}\n${captionText}`),
    [topHookHeadline, scriptText, captionText]
  );

  const renderInput: VideoRenderInput = {
    template: activeTemplate,
    scriptLines,
    topHookHeadline,
    productName,
    salePrice,
    originalPrice,
    showSafeZone,
    durationSec: effectiveDuration,
    fourBeatMode: fourBeatMode && !singleVideo,
    beatDurationSec,
    fourBeatMedia,
    modelImg,
    productImg,
    adImageEl,
    singleVideo,
    hookVideo,
    bodyVideo,
    ctaVideo,
    audioFile,
    edlSegments: cutResult?.segments,
    resolution,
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
      if (singleVideo && !singleVideo.seeking) {
        const mapped = mapOutputTimeToSourceTime(elapsed, cutResult?.segments);
        if (Math.abs(singleVideo.currentTime - mapped) > 0.12) {
          singleVideo.currentTime = mapped;
        }
      }
      const seg = Math.floor(
        elapsed / (effectiveDuration / (fourBeatMode && !singleVideo ? 4 : 3))
      );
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

  async function runSilenceScan(file: File, db: number) {
    setAnalyzingAudio(true);
    try {
      const res = await analyzeAudioSilenceLocal(file, db, 0.4);
      setCutResult(res);
      if (res.keptDuration >= 3) {
        setDurationSec(Math.min(45, Math.max(3.5, Math.round(res.keptDuration * 10) / 10)));
      }
      playLocalPopSfx();
    } catch {
      alert('ไม่สามารถถอดรหัสไฟล์เสียงนี้ได้ กรุณาลองไฟล์ MP4/MOV/MP3/WAV/M4A อื่น');
    } finally {
      setAnalyzingAudio(false);
    }
  }

  async function handleSingleVideoOrAudioUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAudioFile(file);

    if (file.type.startsWith('video/')) {
      const url = URL.createObjectURL(file);
      const vid = document.createElement('video');
      vid.src = url;
      vid.muted = true;
      vid.playsInline = true;
      vid.loop = true;
      vid.onloadeddata = () => {
        setSingleVideo(vid);
        setSingleVideoName(file.name);
      };
    } else {
      setSingleVideo(null);
      setSingleVideoName('');
    }

    await runSilenceScan(file, silenceDb);
  }

  function handleAutoGeneratePackage() {
    const hooks = generateHookVariations(productName, salePrice, originalPrice);
    const scripts = generateScriptVariations(productName, salePrice);
    const nextHook = hooks[Math.floor(Math.random() * hooks.length)];
    const nextScript = scripts[Math.floor(Math.random() * scripts.length)];
    setTopHookHeadline(nextHook);
    setScriptText(nextScript.join('\n'));
    setCaptionText(
      generateCaptionAndHashtags(productName, salePrice, originalPrice, activeTemplate, nextHook)
    );
    playLocalPopSfx();
  }

  function handleCleanForbiddenWords() {
    setTopHookHeadline(checkTikTokForbiddenWords(topHookHeadline).clean);
    setScriptText(checkTikTokForbiddenWords(scriptText).clean);
    setCaptionText(checkTikTokForbiddenWords(captionText).clean);
    playLocalPopSfx();
  }

  function handleVoiceToSubtitles() {
    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      alert('เบราว์เซอร์นี้ไม่รองรับการถอดเสียงไมค์อัตโนมัติ (แนะนำใช้ Chrome บน Android/PC)');
      return;
    }
    const rec = new Ctor();
    rec.lang = 'th-TH';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setIsListeningSpeech(true);
    rec.onresult = (ev) => {
      const text = ev.results?.[0]?.[0]?.transcript?.trim();
      if (text) {
        const words = text.split(/\s+/);
        if (words.length >= 3) {
          const third = Math.ceil(words.length / 3);
          setScriptText(
            [
              words.slice(0, third).join(' '),
              words.slice(third, third * 2).join(' '),
              words.slice(third * 2).join(' '),
            ].join('\n')
          );
        } else {
          setScriptText(text);
        }
      }
    };
    rec.onerror = () => setIsListeningSpeech(false);
    rec.onend = () => setIsListeningSpeech(false);
    rec.start();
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

    const hooks = generateHookVariations(productName, salePrice, originalPrice);
    const scripts = generateScriptVariations(productName, salePrice);

    // Build target jobs: either batchTemplates (from Step 2) OR variationCount (1, 3, 5, 10)
    const count =
      variationCount > 1
        ? variationCount
        : batchMode && batchTemplates.length > 0
        ? batchTemplates.length
        : 1;

    const templatePool: TemplateId[] =
      batchMode && batchTemplates.length > 0
        ? batchTemplates
        : variationCount > 1
        ? SCENE_TEMPLATES.map((t) => t.id)
        : [activeTemplate.id];

    const results: ExportedBundle[] = [];
    try {
      for (let i = 0; i < count; i++) {
        const tplId = templatePool[i % templatePool.length];
        const tpl = getTemplateById(tplId);
        const hookForClip =
          i === 0 ? topHookHeadline : hooks[(i - 1) % hooks.length] || topHookHeadline;
        const scriptForClip: [string, string, string] =
          i === 0 ? scriptLines : scripts[i % scripts.length] || scriptLines;
        const variation =
          count > 1 ? VARIATION_PRESETS[i % VARIATION_PRESETS.length] : undefined;

        const jobInput: VideoRenderInput = {
          ...renderInput,
          template: tpl,
          topHookHeadline: hookForClip,
          scriptLines: scriptForClip,
          variation,
          showSafeZone: false,
        };

        const prefix = count > 1 ? `[คลิป ${i + 1}/${count} • ${tpl.nameTh}] ` : '';
        const res = await exportVideo1080p(jobInput, (pct, msg) => {
          const overall = Math.round(((i + pct / 100) / count) * 100);
          setExportPct(overall);
          setExportStatus(prefix + msg);
        });

        const cover = await exportCoverImagePng(jobInput, Math.min(effectiveDuration * 0.85, 0.8));
        const clipCaption = generateCaptionAndHashtags(
          productName,
          salePrice,
          originalPrice,
          tpl,
          hookForClip
        );

        results.push({
          templateName: count > 1 ? `คลิปที่ ${i + 1} (${tpl.nameTh})` : tpl.nameTh,
          hookHeadline: hookForClip,
          caption: clipCaption,
          coverUrl: cover.url,
          result: res,
        });
      }
      setExportedList(results);
      playLocalPopSfx();
    } catch (err) {
      alert('ส่งออกไม่สำเร็จ: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsExporting(false);
    }
  }

  async function handleCopyCaption(text: string, idx: number) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      alert('ก๊อปปี้ไม่สำเร็จ กรุณาคัดลอกข้อความด้วยตนเอง');
    }
  }

  async function handleNativeShare(item: ExportResult, label: string, caption: string) {
    const file = new File([item.blob], `kcut_pro_1080x1920.${item.ext}`, {
      type: item.blob.type || 'video/mp4',
    });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: `KCUT STUDIO PRO — ${label}`,
          text: caption,
          files: [file],
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      alert('อุปกรณ์นี้ไม่รองรับการแชร์ไฟล์ตรง กรุณากดปุ่ม "บันทึกลงเครื่อง" แทนครับ');
    }
  }

  return (
    <div className="space-y-4">
      {/* 1. KCut Offline Silence Cutter (Video or Audio) */}
      <section className="bg-zinc-900 border border-amber-500/40 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-amber-400">
              ✂️ อัปโหลดคลิปที่ถ่ายเสร็จ / ไฟล์เสียง (ตัดเงียบอัตโนมัติ)
            </h2>
            <p className="text-[11px] text-zinc-400">
              โยนคลิป 1 ไฟล์จบ — ระบบตัดช่วงเงียบออกทั้งภาพและเสียงให้เอง
            </p>
          </div>
          <label className="px-3 py-2 rounded-xl bg-amber-500 text-zinc-950 text-xs font-black cursor-pointer shrink-0 active:scale-95">
            {analyzingAudio ? 'กำลังสแกน...' : '📹 เลือกคลิป / เสียง'}
            <input
              type="file"
              accept="video/*,audio/*"
              className="hidden"
              onChange={handleSingleVideoOrAudioUpload}
            />
          </label>
        </div>

        {/* Threshold Sensitivity & Active File */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-400">ความไวตัดเงียบ:</span>
            {([-40, -35, -30] as const).map((db) => (
              <button
                key={db}
                type="button"
                onClick={() => {
                  setSilenceDb(db);
                  if (audioFile) runSilenceScan(audioFile, db);
                }}
                className={`px-2 py-0.5 rounded-lg border font-bold ${
                  silenceDb === db
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                }`}
              >
                {db}dB
              </button>
            ))}
          </div>
          {singleVideoName && (
            <button
              type="button"
              onClick={() => {
                setSingleVideo(null);
                setSingleVideoName('');
              }}
              className="text-rose-400 underline"
            >
              ล้างคลิปเดี่ยว ({singleVideoName.slice(0, 14)})
            </button>
          )}
        </div>

        {cutResult && (
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-400 font-bold">
                ✓ ตัดเงียบออก {cutResult.removedSilenceSeconds.toFixed(1)} วิ ({cutResult.segments.length} ช่วงพูด)
              </span>
              <span className="text-zinc-400 font-mono">
                เหลือ {cutResult.keptDuration.toFixed(1)}s / {cutResult.originalDuration.toFixed(1)}s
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

      {/* 2. Auto Hook, Subtitles & Caption Package */}
      <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-amber-400">
              ✨ หัวข้อ + ซับ + แคปชัน + ปก (พร้อมโพสต์)
            </h2>
            <p className="text-[11px] text-zinc-400">
              กดสุ่ม/เจนใหม่อัตโนมัติได้ทันที หรือพูดใส่ไมค์เป็นซับ
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleVoiceToSubtitles}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${
                isListeningSpeech
                  ? 'bg-rose-500/20 border-rose-400 text-rose-300 animate-pulse'
                  : 'bg-zinc-950 border-zinc-700 text-zinc-200'
              }`}
            >
              {isListeningSpeech ? '🎙️ กำลังฟัง...' : '🎙️ พูดเป็นซับ'}
            </button>
            <button
              type="button"
              onClick={handleAutoGeneratePackage}
              className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400 text-amber-300 text-[11px] font-bold"
            >
              ✨ เจนใหม่อัตโนมัติ
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-zinc-200">🔥 พาดหัวคลิปด้านบน (Top Hook)</label>
            <span className="text-[10px] text-zinc-400">โซนบน 18–24% ไม่บังสินค้า</span>
          </div>
          <input
            type="text"
            value={topHookHeadline}
            onChange={(e) => setTopHookHeadline(e.target.value)}
            placeholder="เช่น แก้ปัญหานี้จบใน 10 วิ! / ของมันต้องมีติดบ้าน"
            className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-amber-500/40 text-base font-bold text-amber-300 thai-crisp"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold text-zinc-200">
            🎬 ซับเด้ง 3 บรรทัด (Hook • เนื้อหา • ชี้ตะกร้า)
          </label>
          <textarea
            rows={3}
            value={scriptText}
            onChange={(e) => setScriptText(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-base leading-relaxed thai-crisp"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold text-zinc-200">
            📝 แคปชัน + แฮชแท็ก (สำหรับโพสต์ TikTok / Shopee)
          </label>
          <textarea
            rows={3}
            value={captionText}
            onChange={(e) => setCaptionText(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-base leading-relaxed thai-crisp text-zinc-300"
          />
        </div>

        {forbiddenCheck.warnings.length > 0 && (
          <div className="flex items-center justify-between gap-2 bg-rose-500/10 border border-rose-500/40 rounded-xl px-3 py-2 text-[11px] text-rose-300">
            <span>⚠️ พบคำเสี่ยง TikTok Shop: {forbiddenCheck.warnings.join(', ')}</span>
            <button
              type="button"
              onClick={handleCleanForbiddenWords}
              className="px-2 py-1 rounded-lg bg-rose-500 text-white font-bold shrink-0"
            >
              แก้ไขอัตโนมัติ
            </button>
          </div>
        )}

        {!singleVideo && (
          <div className="space-y-1.5 pt-1">
            <div className="text-xs font-semibold text-zinc-300">
              หรือต่อคลิป 3 ช่วง [Hook] + [Main] + [CTA]{' '}
              <span className="text-zinc-500 font-normal">(ไม่ใส่ = ใช้ภาพ Ken Burns)</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['Hook', 'Main Body', 'CTA'] as const).map((label, idx) => (
                <label
                  key={label}
                  className="py-2.5 px-2 rounded-xl border border-dashed border-zinc-700 bg-zinc-950 text-center text-[11px] font-semibold cursor-pointer truncate"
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
        )}
      </section>

      {/* 3. Live 9:16 Preview & Multi-Variation Batch Export */}
      <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold">
            พรีวิว 9:16 ({singleVideo ? 'โหมดตัดเงียบคลิปเดี่ยว • ' : fourBeatMode ? '4 จังหวะ • ' : ''}
            {activeTemplate.nameTh})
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

        {/* Batch Unique Variations Selector */}
        <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-amber-400">
              🔁 ปั่นคลิปขายของ ทีละหลายคลิป (ไม่ซ้ำกัน)
            </span>
            <span className="text-[10px] text-zinc-400">สลับฉาก+หัวข้อ+โทนสีอัตโนมัติ</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 3, 5, 10].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setVariationCount(n)}
                className={`min-h-[40px] py-2 rounded-xl text-xs font-black border transition ${
                  variationCount === n
                    ? 'bg-amber-500 text-zinc-950 border-amber-400'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-700'
                }`}
              >
                {n === 1 ? '1 คลิป' : `${n} คลิป`}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile / PC Resolution Toggle */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setResolution('720p')}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-[11px] font-bold border transition ${
              resolution === '720p'
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400'
            }`}
          >
            ⚡ 720p (มือถือไวสุด)
          </button>
          <button
            type="button"
            onClick={() => setResolution('1080p')}
            className={`min-h-[40px] py-2 px-2.5 rounded-xl text-[11px] font-bold border transition ${
              resolution === '1080p'
                ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400'
            }`}
          >
            💎 1080p Full HD
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (!isPlaying) playLocalPopSfx();
              setIsPlaying(!isPlaying);
            }}
            className="min-h-[46px] py-3 rounded-xl border border-zinc-700 bg-zinc-800 text-xs font-bold"
          >
            {isPlaying ? `⏸ หยุด (${currentTime.toFixed(1)}s)` : `▶ เล่นดู (${effectiveDuration.toFixed(1)}s)`}
          </button>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportAll}
            className="min-h-[46px] py-3 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-black active:scale-[0.98]"
          >
            {isExporting
              ? `⏳ ${exportPct}%`
              : variationCount > 1
              ? `⬇ สร้าง ${variationCount} คลิปไม่ซ้ำกัน`
              : batchMode && batchTemplates.length > 1
              ? `⬇ ส่งออก ${batchTemplates.length} คลิป MP4`
              : `⬇ สร้างคลิป ${resolution.toUpperCase()} MP4`}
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

        {/* Exported Videos + Cover + Caption Package */}
        {exportedList.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-zinc-800">
            <div className="text-xs font-bold text-emerald-400">
              ✓ เรนเดอร์เสร็จแล้ว ({exportedList.length} คลิป • 1080×1920 พร้อมปก + แคปชัน)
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
                <div className="text-[11px] text-amber-300 font-semibold truncate">
                  หัวข้อ: {item.hookHeadline}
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
                    ⬇ บันทึกคลิป ({item.result.ext.toUpperCase()})
                  </a>
                  <a
                    href={item.coverUrl}
                    download={`kcut_cover_${idx + 1}_1080x1920.png`}
                    className="py-2.5 rounded-xl border border-amber-500/50 bg-amber-500/15 text-amber-300 text-xs font-bold text-center block"
                  >
                    🖼️ โหลดปก (.PNG)
                  </a>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyCaption(item.caption, idx)}
                    className="py-2.5 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-bold"
                  >
                    {copiedIdx === idx ? '✓ ก๊อปปี้แล้ว!' : '📋 ก๊อปปี้แคปชัน'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleNativeShare(item.result, item.templateName, item.caption)
                    }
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

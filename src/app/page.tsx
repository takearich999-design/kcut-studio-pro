'use client';

import React, { useEffect, useState } from 'react';
import {
  DEFAULT_CHANNELS,
  PageChannel,
  VaultModel,
  getChannels,
  getSavedModels,
} from '@/lib/db';
import { TemplateId, getTemplateById } from '@/lib/templates';
import { BeatMediaItem } from '@/lib/videoEngine';
import PlatformStreakWidget from '@/components/PlatformStreakWidget';
import Step1ChannelVaultAd from '@/components/Step1ChannelVaultAd';
import Step2Templates from '@/components/Step2Templates';
import Step3KCutExport from '@/components/Step3KCutExport';

function loadImgFromSrc(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export default function KcutStudioProPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [sabReady, setSabReady] = useState(false);

  // Channels & Model Vault (IndexedDB)
  const [channels, setChannels] = useState<PageChannel[]>(DEFAULT_CHANNELS);
  const [activeChannelId, setActiveChannelId] = useState<string>(DEFAULT_CHANNELS[0].id);
  const [models, setModels] = useState<VaultModel[]>([]);
  const [selectedModel, setSelectedModel] = useState<VaultModel | null>(null);
  const [modelImg, setModelImg] = useState<HTMLImageElement | null>(null);

  // Product & Ad Composer state
  const [productName, setProductName] = useState('เครื่องดูดฝุ่นไร้สาย พลังดูดแรง');
  const [originalPrice, setOriginalPrice] = useState('890');
  const [salePrice, setSalePrice] = useState('259');
  const [productImg, setProductImg] = useState<HTMLImageElement | null>(null);
  const [adImageEl, setAdImageEl] = useState<HTMLImageElement | null>(null);
  const [showFlashSale, setShowFlashSale] = useState(true);
  const [showKraftSign, setShowKraftSign] = useState(true);
  const [kraftLabel, setKraftLabel] = useState('ราคาส่งหน้าโกดัง');

  // Step 2: 5 Templates, Batch mode & 4-Beat Product Demo Builder
  const [activeTemplateId, setActiveTemplateId] = useState<TemplateId>('warehouse');
  const [batchMode, setBatchMode] = useState(false);
  const [batchTemplates, setBatchTemplates] = useState<TemplateId[]>(['warehouse', 'studio']);
  const [fourBeatMode, setFourBeatMode] = useState(true);
  const [beatDurationSec, setBeatDurationSec] = useState(2.0);
  const [fourBeatMedia, setFourBeatMedia] = useState<
    [BeatMediaItem, BeatMediaItem, BeatMediaItem, BeatMediaItem]
  >([null, null, null, null]);
  const [fourBeatLabels, setFourBeatLabels] = useState<[string, string, string, string]>([
    '',
    '',
    '',
    '',
  ]);

  const [installPrompt, setInstallPrompt] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string }>;
  } | null>(null);

  useEffect(() => {
    setSabReady(typeof SharedArrayBuffer !== 'undefined' && window.crossOriginIsolated === true);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: string }>;
        }
      );
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    getChannels().then((chs) => {
      setChannels(chs);
      if (chs[0]) {
        setActiveChannelId(chs[0].id);
        setActiveTemplateId(chs[0].templateId);
      }
    });
    getSavedModels().then((mdls) => {
      setModels(mdls);
    });
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  useEffect(() => {
    if (!selectedModel || selectedModel.isVideo) {
      setModelImg(null);
      return;
    }
    loadImgFromSrc(selectedModel.dataUrl)
      .then(setModelImg)
      .catch(() => setModelImg(null));
  }, [selectedModel]);

  function handleSelectChannel(ch: PageChannel) {
    setActiveChannelId(ch.id);
    setActiveTemplateId(ch.templateId);
    setShowKraftSign(ch.templateId === 'warehouse');
  }

  function handleProductFile(file: File) {
    const url = URL.createObjectURL(file);
    loadImgFromSrc(url)
      .then(setProductImg)
      .catch(() => {});
  }

  function handleUploadBeatMedia(beatIdx: 0 | 1 | 2 | 3, file: File) {
    const url = URL.createObjectURL(file);
    const shortName = file.name.slice(0, 16);
    if (file.type.startsWith('video/')) {
      const vid = document.createElement('video');
      vid.src = url;
      vid.muted = true;
      vid.playsInline = true;
      vid.loop = true;
      vid.onloadeddata = () => {
        vid.play().catch(() => {});
        setFourBeatMedia((prev) => {
          const next = [...prev] as [BeatMediaItem, BeatMediaItem, BeatMediaItem, BeatMediaItem];
          next[beatIdx] = vid;
          return next;
        });
        setFourBeatLabels((prev) => {
          const next = [...prev] as [string, string, string, string];
          next[beatIdx] = shortName;
          return next;
        });
      };
    } else {
      loadImgFromSrc(url)
        .then((img) => {
          setFourBeatMedia((prev) => {
            const next = [...prev] as [BeatMediaItem, BeatMediaItem, BeatMediaItem, BeatMediaItem];
            next[beatIdx] = img;
            return next;
          });
          setFourBeatLabels((prev) => {
            const next = [...prev] as [string, string, string, string];
            next[beatIdx] = shortName;
            return next;
          });
        })
        .catch(() => {});
    }
  }

  function handleSendAdToVideo(adDataUrl: string) {
    loadImgFromSrc(adDataUrl)
      .then((img) => {
        setAdImageEl(img);
        setStep(2);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      })
      .catch(() => {
        setStep(2);
      });
  }

  function handleToggleBatchTemplate(id: TemplateId) {
    setBatchTemplates((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  }

  const activeTemplate = getTemplateById(activeTemplateId);

  return (
    <>
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 bg-zinc-950/95 backdrop-blur border-b border-zinc-800 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-zinc-950 flex items-center justify-center font-black text-base">
              K
            </div>
            <div>
              <h1 className="text-sm font-black tracking-wide leading-tight">KCUT STUDIO PRO</h1>
              <p className="text-[11px] text-zinc-400">Mobile &amp; Desktop 9:16 Studio</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {installPrompt && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await installPrompt.prompt();
                    await installPrompt.userChoice;
                    setInstallPrompt(null);
                  } catch {}
                }}
                className="px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-500 text-zinc-950 active:scale-95"
              >
                📲 ติดตั้งแอป
              </button>
            )}
            <span
              className={`px-2 py-1 rounded-full text-[10px] font-bold border ${
                sabReady
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-300'
              }`}
            >
              {sabReady ? '⚡ Multi-Core' : '🔒 Offline'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-3.5 pt-3.5 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
        {step === 1 && <PlatformStreakWidget />}

        {step === 1 && (
          <Step1ChannelVaultAd
            channels={channels}
            activeChannelId={activeChannelId}
            onSelectChannel={handleSelectChannel}
            onChannelsChange={setChannels}
            models={models}
            selectedModel={selectedModel}
            onSelectModel={setSelectedModel}
            onModelsChange={setModels}
            productName={productName}
            originalPrice={originalPrice}
            salePrice={salePrice}
            onProductNameChange={setProductName}
            onOriginalPriceChange={setOriginalPrice}
            onSalePriceChange={setSalePrice}
            productImg={productImg}
            modelImg={modelImg}
            onProductFile={handleProductFile}
            showFlashSale={showFlashSale}
            onToggleFlashSale={setShowFlashSale}
            showKraftSign={showKraftSign}
            onToggleKraftSign={setShowKraftSign}
            kraftLabel={kraftLabel}
            onKraftLabelChange={setKraftLabel}
            activeTemplate={activeTemplate}
            onSendAdToVideo={handleSendAdToVideo}
          />
        )}

        {step === 2 && (
          <Step2Templates
            activeTemplateId={activeTemplateId}
            onSelectTemplate={(id) => {
              setActiveTemplateId(id);
              setShowKraftSign(id === 'warehouse');
            }}
            batchMode={batchMode}
            onToggleBatchMode={setBatchMode}
            batchTemplates={batchTemplates}
            onToggleBatchTemplate={handleToggleBatchTemplate}
            fourBeatMode={fourBeatMode}
            onToggleFourBeatMode={setFourBeatMode}
            beatDurationSec={beatDurationSec}
            onBeatDurationChange={setBeatDurationSec}
            fourBeatLabels={fourBeatLabels}
            onUploadBeatMedia={handleUploadBeatMedia}
            onNextStep={() => {
              setStep(3);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {step === 3 && (
          <Step3KCutExport
            activeTemplate={activeTemplate}
            batchMode={batchMode}
            batchTemplates={batchTemplates}
            fourBeatMode={fourBeatMode}
            beatDurationSec={beatDurationSec}
            fourBeatMedia={fourBeatMedia}
            productName={productName}
            salePrice={salePrice}
            originalPrice={originalPrice}
            modelImg={modelImg}
            productImg={productImg}
            adImageEl={adImageEl}
          />
        )}
      </main>

      {/* Thumb-Friendly Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-40 max-w-[480px] mx-auto bg-zinc-950/95 backdrop-blur border-t border-zinc-800 px-2 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))] grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => {
            setStep(1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`py-2 rounded-xl flex flex-col items-center justify-center text-xs transition ${
            step === 1
              ? 'bg-amber-500 text-zinc-950 font-black'
              : 'bg-zinc-900 text-zinc-400 font-semibold'
          }`}
        >
          <span className="text-sm leading-none mb-0.5">🛍️</span>
          <span>1. เพจ &amp; ป้าย</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setStep(2);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`py-2 rounded-xl flex flex-col items-center justify-center text-xs transition ${
            step === 2
              ? 'bg-amber-500 text-zinc-950 font-black'
              : 'bg-zinc-900 text-zinc-400 font-semibold'
          }`}
        >
          <span className="text-sm leading-none mb-0.5">🎨</span>
          <span>2. 4 จังหวะ &amp; ฉาก</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setStep(3);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`py-2 rounded-xl flex flex-col items-center justify-center text-xs transition ${
            step === 3
              ? 'bg-amber-500 text-zinc-950 font-black'
              : 'bg-zinc-900 text-zinc-400 font-semibold'
          }`}
        >
          <span className="text-sm leading-none mb-0.5">🎬</span>
          <span>3. ตัดต่อ &amp; MP4</span>
        </button>
      </nav>
    </>
  );
}

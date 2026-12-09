'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  PageChannel,
  VaultModel,
  fileToDataUrl,
  saveChannel,
  saveModelToVault,
  deleteModelFromVault,
} from '@/lib/db';
import { SceneTemplate } from '@/lib/templates';
import { renderShopeeAdCanvas, exportAdCanvasToDataUrl } from '@/lib/adComposer';
import { playLocalPopSfx } from '@/lib/audioCutter';

interface Props {
  channels: PageChannel[];
  activeChannelId: string;
  onSelectChannel: (ch: PageChannel) => void;
  onChannelsChange: (list: PageChannel[]) => void;
  models: VaultModel[];
  selectedModel: VaultModel | null;
  onSelectModel: (m: VaultModel | null) => void;
  onModelsChange: (list: VaultModel[]) => void;
  productName: string;
  originalPrice: string;
  salePrice: string;
  onProductNameChange: (v: string) => void;
  onOriginalPriceChange: (v: string) => void;
  onSalePriceChange: (v: string) => void;
  productImg: HTMLImageElement | null;
  modelImg: HTMLImageElement | null;
  onProductFile: (file: File) => void;
  showFlashSale: boolean;
  onToggleFlashSale: (v: boolean) => void;
  showKraftSign: boolean;
  onToggleKraftSign: (v: boolean) => void;
  kraftLabel: string;
  onKraftLabelChange: (v: string) => void;
  activeTemplate: SceneTemplate;
  onSendAdToVideo: (adDataUrl: string) => void;
}

export default function Step1ChannelVaultAd(props: Props) {
  const adCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [newChannelName, setNewChannelName] = useState('');
  const [showAddChannel, setShowAddChannel] = useState(false);
  const [savingPng, setSavingPng] = useState(false);

  useEffect(() => {
    const c = adCanvasRef.current;
    if (!c) return;
    renderShopeeAdCanvas(c, {
      productName: props.productName,
      originalPrice: props.originalPrice,
      salePrice: props.salePrice,
      showFlashSale: props.showFlashSale,
      showKraftSign: props.showKraftSign,
      kraftLabel: props.kraftLabel,
      template: props.activeTemplate,
      productImg: props.productImg,
      modelImg: props.modelImg,
    });
  }, [
    props.productName,
    props.originalPrice,
    props.salePrice,
    props.showFlashSale,
    props.showKraftSign,
    props.kraftLabel,
    props.activeTemplate,
    props.productImg,
    props.modelImg,
  ]);

  async function handleCreateChannel() {
    const name = newChannelName.trim();
    if (!name) return;
    const ch: PageChannel = {
      id: 'ch_' + Date.now(),
      name,
      templateId: props.activeTemplate.id,
      hashtags: props.activeTemplate.defaultHashtags,
      createdAt: Date.now(),
    };
    await saveChannel(ch);
    props.onChannelsChange([...props.channels, ch]);
    props.onSelectChannel(ch);
    setNewChannelName('');
    setShowAddChannel(false);
  }

  async function handleUploadModel(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    const model: VaultModel = {
      id: 'mdl_' + Date.now(),
      name: file.name.replace(/\.[^.]+$/, '').slice(0, 18),
      mimeType: file.type,
      dataUrl,
      isVideo: file.type.startsWith('video/'),
      createdAt: Date.now(),
    };
    await saveModelToVault(model);
    props.onModelsChange([model, ...props.models]);
    props.onSelectModel(model);
    playLocalPopSfx();
  }

  async function handleDeleteModel(id: string) {
    await deleteModelFromVault(id);
    const next = props.models.filter((m) => m.id !== id);
    props.onModelsChange(next);
    if (props.selectedModel?.id === id) {
      props.onSelectModel(null);
    }
  }

  async function handleSaveAdPng() {
    setSavingPng(true);
    try {
      const url = await exportAdCanvasToDataUrl({
        productName: props.productName,
        originalPrice: props.originalPrice,
        salePrice: props.salePrice,
        showFlashSale: props.showFlashSale,
        showKraftSign: props.showKraftSign,
        kraftLabel: props.kraftLabel,
        template: props.activeTemplate,
        productImg: props.productImg,
        modelImg: props.modelImg,
      });
      const a = document.createElement('a');
      a.href = url;
      a.download = `shopee_ad_9x16_${Date.now()}.png`;
      a.click();
      playLocalPopSfx();
    } finally {
      setSavingPng(false);
    }
  }

  async function handleSendToVideo() {
    const url = await exportAdCanvasToDataUrl({
      productName: props.productName,
      originalPrice: props.originalPrice,
      salePrice: props.salePrice,
      showFlashSale: props.showFlashSale,
      showKraftSign: props.showKraftSign,
      kraftLabel: props.kraftLabel,
      template: props.activeTemplate,
      productImg: props.productImg,
      modelImg: props.modelImg,
    });
    playLocalPopSfx();
    props.onSendAdToVideo(url);
  }

  return (
    <div className="space-y-4">
      {/* Page Channel Switcher */}
      <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-amber-400">1. เลือกเพจ / ช่องทาง (Channel)</h2>
          <button
            type="button"
            onClick={() => setShowAddChannel(!showAddChannel)}
            className="text-xs px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-200"
          >
            {showAddChannel ? 'ปิด' : '+ เพิ่มเพจ'}
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {props.channels.map((ch) => {
            const active = ch.id === props.activeChannelId;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => props.onSelectChannel(ch)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                  active
                    ? 'bg-amber-500 text-zinc-950 border-amber-400'
                    : 'bg-zinc-950 text-zinc-300 border-zinc-800'
                }`}
              >
                {ch.name}
              </button>
            );
          })}
        </div>

        {showAddChannel && (
          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={newChannelName}
              onChange={(e) => setNewChannelName(e.target.value)}
              placeholder="ชื่อเพจใหม่ เช่น ป้ายยาแฟชั่น..."
              className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs"
            />
            <button
              type="button"
              onClick={handleCreateChannel}
              className="px-3.5 py-2 rounded-xl bg-amber-500 text-zinc-950 text-xs font-bold"
            >
              บันทึก
            </button>
          </div>
        )}
      </section>

      {/* Persistent Model Vault (IndexedDB) */}
      <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold">2. คลังนางแบบ / พรีเซนเตอร์ (100% ในเครื่อง)</h2>
            <p className="text-[11px] text-zinc-400">บันทึกครั้งเดียว แตะใช้ซ้ำได้ตลอด</p>
          </div>
          <label className="px-3 py-1.5 rounded-xl bg-amber-500 text-zinc-950 text-xs font-bold cursor-pointer">
            + เพิ่มนางแบบ
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUploadModel}
            />
          </label>
        </div>

        {props.models.length === 0 ? (
          <div className="text-xs text-zinc-500 bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-3 text-center">
            ยังไม่มีรูปนางแบบที่บันทึกไว้ (อัปโหลดเก็บไว้ใน IndexedDB ได้เลย)
          </div>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {props.models.map((m) => {
              const selected = props.selectedModel?.id === m.id;
              return (
                <div key={m.id} className="shrink-0 relative w-16">
                  <button
                    type="button"
                    onClick={() => props.onSelectModel(selected ? null : m)}
                    className={`w-16 h-20 rounded-xl overflow-hidden border-2 block ${
                      selected ? 'border-amber-400' : 'border-zinc-800'
                    }`}
                  >
                    <img src={m.dataUrl} alt={m.name} className="w-full h-full object-cover" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteModel(m.id)}
                    className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center"
                    title="ลบ"
                  >
                    ×
                  </button>
                  <div className="text-[10px] text-zinc-400 truncate mt-1 text-center">{m.name}</div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Product Info + Shopee Affiliate 9:16 Ad Composer */}
      <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-amber-400">3. รูปสินค้า &amp; ป้าย Flash Sale 9:16</h2>
          <label className="px-3 py-1.5 rounded-xl bg-zinc-800 border border-zinc-700 text-xs font-semibold cursor-pointer">
            📷 ใส่รูปสินค้า
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) props.onProductFile(f);
              }}
            />
          </label>
        </div>

        <input
          type="text"
          value={props.productName}
          onChange={(e) => props.onProductNameChange(e.target.value)}
          placeholder="ชื่อสินค้า เช่น เซ็ตบิกินี่ 3 ชิ้น / ไม้ถูพื้นรีดน้ำ"
          className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm thai-crisp"
        />

        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="text"
            value={props.originalPrice}
            onChange={(e) => props.onOriginalPriceChange(e.target.value)}
            placeholder="ราคาเต็ม (เช่น 390)"
            className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs"
          />
          <input
            type="text"
            value={props.salePrice}
            onChange={(e) => props.onSalePriceChange(e.target.value)}
            placeholder="ราคาลดพิเศษ (เช่น 129)"
            className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-amber-500/40 text-xs font-bold text-amber-300"
          />
        </div>

        {/* Badge Toggles */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => props.onToggleFlashSale(!props.showFlashSale)}
            className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition ${
              props.showFlashSale
                ? 'bg-red-600/20 border-red-500 text-red-300'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400'
            }`}
          >
            ⚡ ป้าย FLASH SALE {props.showFlashSale ? '✓' : ''}
          </button>
          <button
            type="button"
            onClick={() => props.onToggleKraftSign(!props.showKraftSign)}
            className={`py-2 px-2.5 rounded-xl border text-xs font-bold transition ${
              props.showKraftSign
                ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400'
            }`}
          >
            📦 ป้ายกระดาษคราฟท์ {props.showKraftSign ? '✓' : ''}
          </button>
        </div>

        {props.showKraftSign && (
          <input
            type="text"
            value={props.kraftLabel}
            onChange={(e) => props.onKraftLabelChange(e.target.value)}
            placeholder="ข้อความบนป้ายคราฟท์ เช่น ราคาส่งหน้าโกดัง"
            className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs"
          />
        )}

        {/* Live 9:16 Ad Preview Canvas */}
        <div className="flex justify-center pt-1">
          <canvas
            ref={adCanvasRef}
            width={540}
            height={960}
            className="w-[220px] aspect-[9/16] rounded-2xl border border-zinc-700 shadow-xl bg-black"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            disabled={savingPng}
            onClick={handleSaveAdPng}
            className="py-3 px-2 rounded-xl border border-zinc-700 bg-zinc-800 text-xs font-bold text-white active:scale-[0.98]"
          >
            {savingPng ? 'กำลังบันทึก...' : '🖼️ บันทึกรูป 9:16 PNG'}
          </button>
          <button
            type="button"
            onClick={handleSendToVideo}
            className="py-3 px-2 rounded-xl bg-amber-500 text-zinc-950 text-xs font-black active:scale-[0.98]"
          >
            🎬 ส่งต่อไปทำคลิป ➔
          </button>
        </div>
      </section>
    </div>
  );
}

'use client';

import React from 'react';
import { SCENE_TEMPLATES, TemplateId } from '@/lib/templates';

interface Props {
  activeTemplateId: TemplateId;
  onSelectTemplate: (id: TemplateId) => void;
  batchMode: boolean;
  onToggleBatchMode: (v: boolean) => void;
  batchTemplates: TemplateId[];
  onToggleBatchTemplate: (id: TemplateId) => void;
  onNextStep: () => void;
}

export default function Step2Templates({
  activeTemplateId,
  onSelectTemplate,
  batchMode,
  onToggleBatchMode,
  batchTemplates,
  onToggleBatchTemplate,
  onNextStep,
}: Props) {
  return (
    <div className="space-y-4">
      <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-amber-400">เลือกฉาก &amp; สไตล์การเคลื่อนไหว (5 แบบ)</h2>
            <p className="text-[11px] text-zinc-400">แตะเพื่อล็อกแสง พื้นหลัง ฟอนต์ และจังหวะซูมอัตโนมัติ</p>
          </div>
          <button
            type="button"
            onClick={() => onToggleBatchMode(!batchMode)}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition ${
              batchMode
                ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400'
            }`}
          >
            {batchMode ? '✓ โหมดส่งออกหลายฉาก' : 'ส่งออกหลายฉาก'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {SCENE_TEMPLATES.map((tpl) => {
            const isPrimary = tpl.id === activeTemplateId;
            const isBatchChecked = batchTemplates.includes(tpl.id);
            return (
              <div
                key={tpl.id}
                onClick={() => {
                  onSelectTemplate(tpl.id);
                  if (batchMode) onToggleBatchTemplate(tpl.id);
                }}
                className={`p-3 rounded-2xl border-2 cursor-pointer transition flex items-center gap-3 ${
                  isPrimary
                    ? 'border-amber-400 bg-zinc-950'
                    : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'
                }`}
              >
                <div
                  className="w-12 h-16 rounded-xl shrink-0 flex items-center justify-center text-2xl border border-white/10"
                  style={{
                    background: `linear-gradient(180deg, ${tpl.bgTop}, ${tpl.bgBottom})`,
                  }}
                >
                  {tpl.badgeEmoji}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-white truncate">{tpl.nameTh}</span>
                    {batchMode ? (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isBatchChecked ? 'bg-emerald-500 text-black' : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {isBatchChecked ? 'เลือกแล้ว ✓' : 'แตะเลือก'}
                      </span>
                    ) : (
                      isPrimary && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500 text-zinc-950 text-[10px] font-black">
                          ใช้งานอยู่
                        </span>
                      )
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5 thai-crisp">{tpl.description}</div>
                  <div className="text-[10px] text-zinc-500 mt-1">
                    Zoom {tpl.zoomStart}x→{tpl.zoomEnd}x • Jump-Cut {tpl.jumpCutZoom}x
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onNextStep}
          className="w-full py-3.5 rounded-2xl bg-amber-500 text-zinc-950 text-sm font-black active:scale-[0.98]"
        >
          ไปขั้นที่ 3: ตัดต่อ &amp; ส่งออก MP4 ➔
        </button>
      </section>
    </div>
  );
}

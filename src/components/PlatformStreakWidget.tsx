'use client';

import React, { useEffect, useState } from 'react';

interface TrackerState {
  date: string;
  todayClips: number;
  totalPosts: number;
  platforms: {
    shopee: boolean;
    reels: boolean;
    tiktok: boolean;
    shorts: boolean;
  };
}

const STORAGE_KEY = 'kcut_120_tracker_v1';

function getTodayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

const DEFAULT_STATE: TrackerState = {
  date: '',
  todayClips: 0,
  totalPosts: 0,
  platforms: {
    shopee: true,
    reels: true,
    tiktok: true,
    shorts: true,
  },
};

export default function PlatformStreakWidget() {
  const [tracker, setTracker] = useState<TrackerState>(DEFAULT_STATE);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const today = getTodayStr();
      if (raw) {
        const parsed = JSON.parse(raw) as TrackerState;
        const normalized: TrackerState = {
          date: today,
          todayClips: parsed.date === today ? parsed.todayClips || 0 : 0,
          totalPosts: parsed.totalPosts || 0,
          platforms: parsed.platforms || DEFAULT_STATE.platforms,
        };
        setTracker(normalized);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } else {
        const init = { ...DEFAULT_STATE, date: today };
        setTracker(init);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  function updateTracker(next: TrackerState) {
    setTracker(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  function togglePlatform(key: keyof TrackerState['platforms']) {
    updateTracker({
      ...tracker,
      platforms: { ...tracker.platforms, [key]: !tracker.platforms[key] },
    });
  }

  function logOneClip() {
    const checkedCount = Object.values(tracker.platforms).filter(Boolean).length;
    if (checkedCount === 0) return;
    updateTracker({
      ...tracker,
      date: getTodayStr(),
      todayClips: tracker.todayClips + 1,
      totalPosts: tracker.totalPosts + checkedCount,
    });
  }

  const platformList: Array<{ key: keyof TrackerState['platforms']; label: string }> = [
    { key: 'shopee', label: 'Shopee' },
    { key: 'reels', label: 'Reels' },
    { key: 'tiktok', label: 'TikTok' },
    { key: 'shorts', label: 'Shorts' },
  ];

  const progressPct = Math.min(100, Math.round((tracker.totalPosts / 120) * 100));

  return (
    <section className="bg-zinc-900 border border-amber-500/40 rounded-2xl p-3 space-y-2 mb-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-bold text-amber-400 leading-snug">
          🎯 เป้าหมาย 1 คลิป = 4 แพลตฟอร์ม
        </div>
        <span className="text-[11px] font-bold text-emerald-400 shrink-0">
          {tracker.totalPosts}/120 โพสต์
        </span>
      </div>

      <div className="text-[11px] text-zinc-300">
        วันนี้ทำแล้ว <strong className="text-white">{tracker.todayClips}</strong> คลิป / คอนเทนต์สะสม{' '}
        <strong className="text-amber-300">{tracker.totalPosts}</strong> ชิ้น
      </div>

      <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-1.5 pt-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {platformList.map((p) => {
            const active = tracker.platforms[p.key];
            return (
              <label
                key={p.key}
                className={`px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer select-none ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                }`}
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => togglePlatform(p.key)}
                  className="accent-emerald-500 w-3 h-3"
                />
                <span>{p.label}</span>
              </label>
            );
          })}
        </div>
        <button
          type="button"
          onClick={logOneClip}
          className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-zinc-950 text-[11px] font-black shrink-0 active:scale-95"
        >
          +1 คลิป
        </button>
      </div>
    </section>
  );
}

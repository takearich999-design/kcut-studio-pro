export type TemplateId = 'warehouse' | 'beach' | 'minimal' | 'cafe' | 'studio';

export interface SceneTemplate {
  id: TemplateId;
  nameTh: string;
  nameEn: string;
  badgeEmoji: string;
  description: string;
  bgTop: string;
  bgBottom: string;
  accentColor: string;
  subtitleBg: string;
  subtitleText: string;
  subtitleStroke: string;
  zoomStart: number;
  zoomEnd: number;
  jumpCutZoom: number;
  useKraftSign: boolean;
  defaultHashtags: string;
}

export const SCENE_TEMPLATES: SceneTemplate[] = [
  {
    id: 'warehouse',
    nameTh: 'โกดังราคาส่ง',
    nameEn: 'Wholesale Warehouse',
    badgeEmoji: '📦',
    description: 'ชั้นวางโกดัง + ป้ายกระดาษคราฟท์ + ซับเหลือง-ขาวตัวหนา',
    bgTop: '#291d12',
    bgBottom: '#140f0a',
    accentColor: '#f59e0b',
    subtitleBg: '#facc15',
    subtitleText: '#09090b',
    subtitleStroke: '#09090b',
    zoomStart: 1.0,
    zoomEnd: 1.06,
    jumpCutZoom: 1.08,
    useKraftSign: true,
    defaultHashtags: '#โกดังราคาส่ง #ป้ายยาของดี #ราคาส่ง #ShopeeVideo #TikTokShop',
  },
  {
    id: 'beach',
    nameTh: 'ริมทะเลซัมเมอร์',
    nameEn: 'Sunny Beach & Resort',
    badgeEmoji: '🏖️',
    description: 'แดดซัมเมอร์ + โบเก้น้ำทะเลเทอร์ควอยซ์ + ซับขาวคลีน',
    bgTop: '#0369a1',
    bgBottom: '#0f172a',
    accentColor: '#38bdf8',
    subtitleBg: 'rgba(15, 23, 42, 0.78)',
    subtitleText: '#ffffff',
    subtitleStroke: '#0284c7',
    zoomStart: 1.0,
    zoomEnd: 1.05,
    jumpCutZoom: 1.04,
    useKraftSign: false,
    defaultHashtags: '#ซัมเมอร์ #แฟชั่นทะเล #บิกินี่ #รีวิวเที่ยวทะเล #TikTokแฟชั่น',
  },
  {
    id: 'minimal',
    nameTh: 'บ้านมินิมอล',
    nameEn: 'Cozy Home & Living',
    badgeEmoji: '🏡',
    description: 'แสงหน้าต่างอุ่นๆ + สไตล์ห้องนั่งเล่น + ซับมนอบอุ่น',
    bgTop: '#3f382f',
    bgBottom: '#1c1917',
    accentColor: '#fbbf24',
    subtitleBg: 'rgba(255, 251, 235, 0.94)',
    subtitleText: '#1c1917',
    subtitleStroke: '#78350f',
    zoomStart: 1.0,
    zoomEnd: 1.05,
    jumpCutZoom: 1.05,
    useKraftSign: false,
    defaultHashtags: '#ของใช้ในบ้าน #แต่งบ้านมินิมอล #รีวิวของใช้ #ป้ายยาของใช้ในบ้าน',
  },
  {
    id: 'cafe',
    nameTh: 'คาเฟ่ & ไลฟ์สไตล์หรู',
    nameEn: 'Chic Cafe & Boutique',
    badgeEmoji: '☕',
    description: 'ฉากแชมเปญพาสเทล + โบเก้ละมุน + ซูมเข้าเนียนๆ',
    bgTop: '#4a2c3a',
    bgBottom: '#181016',
    accentColor: '#f472b6',
    subtitleBg: 'rgba(24, 16, 22, 0.85)',
    subtitleText: '#fdf2f8',
    subtitleStroke: '#db2777',
    zoomStart: 1.0,
    zoomEnd: 1.06,
    jumpCutZoom: 1.03,
    useKraftSign: false,
    defaultHashtags: '#คาเฟ่ #ไลฟ์สไตล์ #ของมันต้องมี #ป้ายยาแฟชั่น #บิวตี้',
  },
  {
    id: 'studio',
    nameTh: 'สตูดิโอรีวิวตัวท็อป',
    nameEn: 'Pro Studio Spotlight',
    badgeEmoji: '⚡',
    description: 'ไฟสตูดิโอคอนทราสต์สูง + ขอบนีออน + ซูมจังหวะไว CapCut',
    bgTop: '#1e1b4b',
    bgBottom: '#09090b',
    accentColor: '#22d3ee',
    subtitleBg: '#ef4444',
    subtitleText: '#ffffff',
    subtitleStroke: '#09090b',
    zoomStart: 1.0,
    zoomEnd: 1.08,
    jumpCutZoom: 1.08,
    useKraftSign: false,
    defaultHashtags: '#รีวิวตัวท็อป #ของดีบอกต่อ #ป้ายยาTikTok #ตัวตึง #TikTokShopไทย',
  },
];

export function getTemplateById(id: TemplateId): SceneTemplate {
  return SCENE_TEMPLATES.find((t) => t.id === id) || SCENE_TEMPLATES[0];
}

export function drawTemplateBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tpl: SceneTemplate,
  tSec = 0
) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, tpl.bgTop);
  grad.addColorStop(1, tpl.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  if (tpl.id === 'warehouse') {
    // Subtle warehouse shelf lines + warm spotlight
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.lineWidth = Math.max(2, w * 0.004);
    for (let i = 1; i <= 5; i++) {
      const y = (h / 6) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    const spot = ctx.createRadialGradient(w * 0.5, h * 0.35, 10, w * 0.5, h * 0.35, w * 0.7);
    spot.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
    spot.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);
  } else if (tpl.id === 'beach') {
    // Tropical sun glow + ocean bokeh circles
    const sun = ctx.createRadialGradient(w * 0.75, h * 0.18, 10, w * 0.75, h * 0.18, w * 0.65);
    sun.addColorStop(0, 'rgba(253, 224, 71, 0.32)');
    sun.addColorStop(0.5, 'rgba(56, 189, 248, 0.16)');
    sun.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 8; i++) {
      const bx = ((i * 173 + tSec * 12) % 100) * (w / 100);
      const by = ((i * 97 + 20) % 85) * (h / 100);
      const br = (20 + (i % 4) * 14) * (w / 480);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.12)';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tpl.id === 'minimal') {
    // Diagonal warm window light beam
    ctx.fillStyle = 'rgba(254, 243, 199, 0.08)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.65, 0);
    ctx.lineTo(w, h * 0.75);
    ctx.lineTo(w * 0.25, h);
    ctx.closePath();
    ctx.fill();
  } else if (tpl.id === 'cafe') {
    // Champagne pastel bokeh
    for (let i = 0; i < 10; i++) {
      const bx = ((i * 137 + 19) % 100) * (w / 100);
      const by = ((i * 83 + 11) % 90) * (h / 100);
      const br = (18 + (i % 5) * 12) * (w / 480);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(244, 114, 182, 0.12)' : 'rgba(253, 230, 138, 0.1)';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tpl.id === 'studio') {
    // High-contrast studio spotlight + neon rim edges
    const spot = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.44, w * 0.62);
    spot.addColorStop(0, 'rgba(34, 211, 238, 0.25)');
    spot.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = Math.max(3, w * 0.008);
    ctx.strokeRect(w * 0.02, h * 0.02, w * 0.96, h * 0.96);
  }
  ctx.restore();
}

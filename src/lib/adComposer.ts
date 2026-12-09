import { SceneTemplate, drawTemplateBackdrop } from './templates';

export interface AdComposerConfig {
  productName: string;
  originalPrice: string;
  salePrice: string;
  showFlashSale: boolean;
  showKraftSign: boolean;
  kraftLabel: string;
  template: SceneTemplate;
  productImg?: HTMLImageElement | null;
  modelImg?: HTMLImageElement | null;
}

function roundRect(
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

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawContainImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.min(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

export function renderShopeeAdCanvas(
  canvas: HTMLCanvasElement,
  cfg: AdComposerConfig
) {
  const W = canvas.width;
  const H = canvas.height;
  const s = W / 1080;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Template Backdrop
  drawTemplateBackdrop(ctx, W, H, cfg.template, 0);

  // 2. Product Image (never distorted; clean rounded showcase card)
  const cardX = 64 * s;
  const cardY = 230 * s;
  const cardW = W - 128 * s;
  const cardH = 1040 * s;

  ctx.save();
  roundRect(ctx, cardX, cardY, cardW, cardH, 36 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();
  ctx.clip();

  if (cfg.productImg) {
    // Blurred ambient fill behind crisp contain-fitted product
    ctx.save();
    ctx.filter = `blur(${Math.round(28 * s)}px) brightness(0.65)`;
    drawCoverImage(ctx, cfg.productImg, cardX, cardY, cardW, cardH);
    ctx.restore();
    drawContainImage(ctx, cfg.productImg, cardX + 18 * s, cardY + 18 * s, cardW - 36 * s, cardH - 36 * s);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(40 * s)}px Kanit, sans-serif`;
    ctx.fillText('อัปโหลดรูปสินค้า', W / 2, cardY + cardH * 0.46);
    ctx.font = `500 ${Math.round(28 * s)}px "Noto Sans Thai", sans-serif`;
    ctx.fillText('ภาพคมชัด 9:16 ไม่บิดเบี้ยว', W / 2, cardY + cardH * 0.54);
  }
  ctx.restore();

  // Card border
  ctx.save();
  roundRect(ctx, cardX, cardY, cardW, cardH, 36 * s);
  ctx.lineWidth = 4 * s;
  ctx.strokeStyle = cfg.template.accentColor + '99';
  ctx.stroke();
  ctx.restore();

  // Optional Model PIP circle at top-left of card
  if (cfg.modelImg) {
    const pipR = 112 * s;
    const pipX = cardX + 126 * s;
    const pipY = cardY + cardH - 126 * s;
    ctx.save();
    ctx.beginPath();
    ctx.arc(pipX, pipY, pipR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    drawCoverImage(ctx, cfg.modelImg, pipX - pipR, pipY - pipR, pipR * 2, pipR * 2);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(pipX, pipY, pipR, 0, Math.PI * 2);
    ctx.lineWidth = 6 * s;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.restore();
  }

  // 3. Toggleable Glossy Red FLASH SALE Badge (top-right safe area)
  if (cfg.showFlashSale) {
    ctx.save();
    const bx = W - 360 * s;
    const by = 110 * s;
    const bw = 300 * s;
    const bh = 88 * s;

    const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
    grad.addColorStop(0, '#ff4d4f');
    grad.addColorStop(0.5, '#dc2626');
    grad.addColorStop(1, '#991b1b');
    roundRect(ctx, bx, by, bw, bh, 22 * s);
    ctx.fillStyle = grad;
    ctx.fill();

    // Glossy highlight strip
    roundRect(ctx, bx + 8 * s, by + 6 * s, bw - 16 * s, bh * 0.4, 16 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fill();

    ctx.lineWidth = 3 * s;
    ctx.strokeStyle = '#fef08a';
    roundRect(ctx, bx, by, bw, bh, 22 * s);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(36 * s)}px Kanit, sans-serif`;
    ctx.fillText('⚡ FLASH SALE', bx + bw / 2, by + bh / 2 + 2 * s);
    ctx.restore();
  }

  // 4. Rustic Kraft-paper wholesale sign (top-left)
  if (cfg.showKraftSign) {
    ctx.save();
    ctx.translate(220 * s, 160 * s);
    ctx.rotate(-0.05);
    const kw = 310 * s;
    const kh = 84 * s;
    roundRect(ctx, -kw / 2, -kh / 2, kw, kh, 12 * s);
    ctx.fillStyle = '#d6b285';
    ctx.fill();
    ctx.lineWidth = 3 * s;
    ctx.strokeStyle = '#78350f';
    ctx.stroke();

    // Pin dot
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.arc(0, -kh / 2 + 12 * s, 7 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#29180b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 ${Math.round(30 * s)}px Kanit, "Noto Sans Thai", sans-serif`;
    ctx.fillText(cfg.kraftLabel || 'ราคาส่งหน้าโกดัง', 0, 4 * s, kw - 24 * s);
    ctx.restore();
  }

  // 5. Bottom Price Callout Banner (inside TikTok safe zone)
  const banX = 64 * s;
  const banY = 1310 * s;
  const banW = W - 128 * s;
  const banH = 260 * s;

  ctx.save();
  roundRect(ctx, banX, banY, banW, banH, 32 * s);
  ctx.fillStyle = 'rgba(9, 9, 11, 0.88)';
  ctx.fill();
  ctx.lineWidth = 4 * s;
  ctx.strokeStyle = cfg.template.accentColor;
  ctx.stroke();

  // Product Name
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(42 * s)}px Kanit, "Noto Sans Thai", sans-serif`;
  ctx.fillText(cfg.productName || 'ชื่อสินค้าเด็ดราคาส่ง', W / 2, banY + 62 * s, banW - 48 * s);

  // Prices Row
  const origP = (cfg.originalPrice || '').trim();
  const saleP = (cfg.salePrice || '').trim();
  if (origP) {
    ctx.font = `500 ${Math.round(34 * s)}px Kanit, sans-serif`;
    ctx.fillStyle = '#a1a1aa';
    const origLabel = `ปกติ ฿${origP}`;
    const origX = W * 0.34;
    const origY = banY + 148 * s;
    ctx.fillText(origLabel, origX, origY);
    const mw = ctx.measureText(origLabel).width;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.moveTo(origX - mw / 2 - 6 * s, origY);
    ctx.lineTo(origX + mw / 2 + 6 * s, origY);
    ctx.stroke();
  }

  ctx.font = `900 ${Math.round(64 * s)}px Kanit, sans-serif`;
  ctx.fillStyle = '#facc15';
  const saleText = saleP ? `฿${saleP}` : 'โปรพิเศษในตะกร้า';
  ctx.fillText(saleText, origP ? W * 0.67 : W / 2, banY + 146 * s, banW * 0.55);

  // Bottom CTA Pill
  ctx.font = `700 ${Math.round(28 * s)}px "Noto Sans Thai", Kanit, sans-serif`;
  ctx.fillStyle = '#34d399';
  ctx.fillText('🛒 กดดูพิกัดสินค้าในตะกร้าซ้ายล่างได้เลย', W / 2, banY + 218 * s, banW - 40 * s);
  ctx.restore();
}

export async function exportAdCanvasToDataUrl(cfg: AdComposerConfig): Promise<string> {
  const off = document.createElement('canvas');
  off.width = 1080;
  off.height = 1920;
  renderShopeeAdCanvas(off, cfg);
  return off.toDataURL('image/png');
}

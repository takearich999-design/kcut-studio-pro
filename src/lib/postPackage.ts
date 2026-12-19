import { SceneTemplate } from './templates';
import { VideoRenderInput, renderVideoFrame } from './videoEngine';

const FORBIDDEN_REPLACEMENTS: Array<{ pattern: RegExp; label: string; safe: string }> = [
  { pattern: /100%/gi, label: '100%', safe: 'เต็มประสิทธิภาพ' },
  { pattern: /ที่สุด/g, label: 'ที่สุด', safe: 'มาก ๆ' },
  { pattern: /การันตี/g, label: 'การันตี', safe: 'มั่นใจได้' },
  { pattern: /รักษาโรค/g, label: 'รักษาโรค', safe: 'ดูแลสุขภาพ' },
  { pattern: /หายขาด/g, label: 'หายขาด', safe: 'ดีขึ้นชัดเจน' },
  { pattern: /อันดับ\s*1/g, label: 'อันดับ 1', safe: 'ยอดนิยม' },
  { pattern: /ถูกที่สุด/g, label: 'ถูกที่สุด', safe: 'คุ้มมาก' },
  { pattern: /ดีที่สุด/g, label: 'ดีที่สุด', safe: 'ใช้ดีมาก' },
  { pattern: /ขาวถาวร/g, label: 'ขาวถาวร', safe: 'ดูสว่างใส' },
  { pattern: /ลดน้ำหนัก/g, label: 'ลดน้ำหนัก', safe: 'ดูแลรูปร่าง' },
];

export function checkTikTokForbiddenWords(text: string): {
  clean: string;
  warnings: string[];
} {
  let clean = text;
  const warnings: string[] = [];
  for (const rule of FORBIDDEN_REPLACEMENTS) {
    if (rule.pattern.test(clean)) {
      warnings.push(rule.label);
      clean = clean.replace(rule.pattern, rule.safe);
    }
  }
  return { clean, warnings };
}

export function generateHookVariations(
  productName: string,
  salePrice: string,
  originalPrice: string
): string[] {
  const shortName = (productName || 'ตัวนี้').trim().slice(0, 22);
  const priceTag = salePrice ? `แค่ ฿${salePrice}` : 'ราคาดีมาก';
  const discountHint =
    originalPrice && salePrice && Number(originalPrice) > Number(salePrice)
      ? `ลดจาก ฿${originalPrice} เหลือ ฿${salePrice}!`
      : `โปรวันนี้ ${priceTag}!`;

  return [
    `แก้ปัญหานี้จบไว! ${shortName}`,
    `ทำไมเพิ่งมารู้จักตัวนี้! ${priceTag}`,
    `${discountHint} รีบกดก่อนหมด`,
    `ของมันต้องมีติดบ้าน! ${shortName}`,
    `ใช้จริงแล้วชอบมาก ปักตะกร้าให้แล้ว`,
    `รีบดูก่อนโปรหมด! ${priceTag}`,
  ];
}

export function generateScriptVariations(
  productName: string,
  salePrice: string
): [string, string, string][] {
  const name = (productName || 'ตัวนี้').trim().slice(0, 28);
  const priceLine = salePrice ? `วันนี้ได้มาแค่ ${salePrice} บาทเอง` : 'วันนี้มีโปรคุ้มมาก';

  return [
    [
      `เบื่อไหมปัญหาเดิมๆ ที่แก้ไม่จบสักที`,
      `ลอง ${name} ตัวนี้ ใช้งานง่ายมาก`,
      `พิกัดปักไว้ในตะกร้าซ้ายล่างแล้วนะ`,
    ],
    [
      `ใครกำลังหา ${name} อยู่ ห้ามพลาดคลิปนี้`,
      `${priceLine} คุณภาพเกินราคามาก`,
      `กดดูสีและโปรในตะกร้าได้เลย`,
    ],
    [
      `ใช้เองมาสักพัก บอกเลยว่าช่วยประหยัดเวลาสุดๆ`,
      `${name} ตัวเดียวเอาอยู่`,
      `ปักตะกร้าเหลืองมุมซ้ายล่างไว้ให้แล้ว`,
    ],
    [
      `ของดีราคาประหยัด มีอยู่จริง!`,
      `${name} ${priceLine}`,
      `รีบกดสั่งในตะกร้าก่อนของหมดสต็อก`,
    ],
  ];
}

export function generateCaptionAndHashtags(
  productName: string,
  salePrice: string,
  originalPrice: string,
  template: SceneTemplate,
  hookHeadline: string
): string {
  const name = (productName || 'สินค้าแนะนำ').trim();
  const pricePart = salePrice
    ? originalPrice && Number(originalPrice) > Number(salePrice)
      ? `🔥 โปรพิเศษ ฿${salePrice} (ปกติ ฿${originalPrice})`
      : `🔥 ราคาพิเศษ ฿${salePrice}`
    : '🔥 เช็กโปรพิเศษในตะกร้าได้เลย';

  const raw = [
    `${hookHeadline ? `${hookHeadline} ` : ''}${name}`,
    pricePart,
    '🛒 พิกัดกดที่ตะกร้าเหลืองมุมซ้ายล่างได้เลยครับ',
    '',
    `${template.defaultHashtags} #รีวิวของดี #ปักตะกร้า #นายหน้าTikTok`,
  ].join('\n');

  return checkTikTokForbiddenWords(raw).clean;
}

export async function exportCoverImagePng(
  renderInput: VideoRenderInput,
  tSec?: number
): Promise<{ blob: Blob; url: string }> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const coverTime =
    typeof tSec === 'number' ? tSec : Math.min(renderInput.durationSec * 0.85, 0.8);
  renderVideoFrame(ctx, W, H, { ...renderInput, showSafeZone: false }, coverTime);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Cover export failed'))), 'image/png');
  });
  return {
    blob,
    url: URL.createObjectURL(blob),
  };
}

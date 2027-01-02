import type { DealReceiptRecord, Language } from '../types';
import {
  formatPaymentMethodLabel,
  formatReceiptStatusLabel,
  getEffectiveReceiptStatus,
} from './dealReceiptSync';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(' ');
  let line = '';
  let curY = y;
  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

/**
 * Generates a crisp PNG Blob of the Deal Receipt using native Canvas 2D.
 * Zero external dependencies, works offline, avoids Tailwind v4 oklch issues.
 */
export async function generateDealReceiptPngBlob(
  receipt: DealReceiptRecord,
  language: Language
): Promise<Blob> {
  const te = language === 'te';
  const status = getEffectiveReceiptStatus(receipt);
  const W = 760;
  const H = 1180;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

  // Cream background
  ctx.fillStyle = '#FFFDF0';
  ctx.fillRect(0, 0, W, H);

  // Outer card frame
  drawRoundRect(ctx, 28, 28, W - 56, H - 56, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0B4D2E';
  ctx.stroke();

  // Header band
  const logoImg = await loadImage('/assets/kodimitra/kodimitra_emblem_notext.png');
  const birdImg = await loadImage(receipt.adPhoto);

  if (logoImg) {
    ctx.drawImage(logoImg, 56, 52, 68, 68);
  }
  ctx.fillStyle = '#0B4D2E';
  ctx.font = '800 30px sans-serif';
  ctx.fillText('Kodi', 138, 86);
  const kodiW = ctx.measureText('Kodi').width;
  ctx.fillStyle = '#F97316';
  ctx.fillText('Mitra', 138 + kodiW, 86);

  ctx.fillStyle = '#0B4D2E';
  ctx.font = '700 18px sans-serif';
  ctx.fillText(te ? 'ఒప్పంద రసీదు' : 'Deal Receipt', 138, 114);

  // Receipt number badge (right side)
  const rNo = receipt.receiptNumber || receipt.id.slice(0, 12);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#4B5C50';
  ctx.font = '700 14px sans-serif';
  ctx.fillText(te ? 'రసీదు నంబర్' : 'Receipt Number', W - 58, 76);
  ctx.fillStyle = '#0B4D2E';
  ctx.font = '800 22px sans-serif';
  ctx.fillText(rNo, W - 58, 106);
  ctx.fillStyle = '#6B7280';
  ctx.font = '600 14px sans-serif';
  ctx.fillText(receipt.confirmedAtDate || receipt.requestedAtDate, W - 58, 128);
  ctx.textAlign = 'left';

  // Status bar
  drawRoundRect(ctx, 56, 148, W - 112, 48, 14);
  ctx.fillStyle =
    status === 'confirmed'
      ? '#ECFDF5'
      : status === 'cancelled' || status === 'rejected'
        ? '#FEF2F2'
        : '#FFF7ED';
  ctx.fill();
  ctx.fillStyle =
    status === 'confirmed'
      ? '#0B4D2E'
      : status === 'cancelled' || status === 'rejected'
        ? '#B91C1C'
        : '#C2410C';
  ctx.font = '800 19px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(formatReceiptStatusLabel(status, te), W / 2, 179);
  ctx.textAlign = 'left';

  // Seller section
  let y = 224;
  drawRoundRect(ctx, 56, y, W - 112, 140, 18);
  ctx.fillStyle = '#FFFDF0';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#EAE0C8';
  ctx.stroke();

  ctx.fillStyle = '#F97316';
  ctx.font = '800 14px sans-serif';
  ctx.fillText(te ? 'విక్రేత వివరాలు' : 'SELLER DETAILS', 78, y + 30);

  ctx.fillStyle = '#0B4D2E';
  ctx.font = '800 22px sans-serif';
  ctx.fillText(receipt.sellerName, 78, y + 62);
  if (receipt.sellerVerified) {
    const nameW = ctx.measureText(receipt.sellerName).width;
    const bx = Math.min(W - 220, 92 + nameW);
    ctx.beginPath();
    ctx.arc(bx + 10, y + 55, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#0B4D2E';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(bx + 5, y + 55);
    ctx.lineTo(bx + 9, y + 59);
    ctx.lineTo(bx + 15, y + 51);
    ctx.stroke();
    ctx.fillStyle = '#0B4D2E';
    ctx.font = '800 14px sans-serif';
    ctx.fillText(te ? 'ధృవీకరించిన విక్రేత' : 'Verified Seller', bx + 26, y + 60);
  }

  const sellerLoc = [receipt.sellerVillage, receipt.sellerMandal, receipt.sellerDistrict]
    .filter(Boolean)
    .join(', ');
  ctx.fillStyle = '#374151';
  ctx.font = '600 16px sans-serif';
  ctx.fillText(sellerLoc || '—', 78, y + 92);
  ctx.fillText(
    `${te ? 'మొబైల్:' : 'Mobile:'} ${receipt.sellerMobile || '—'}`,
    78,
    y + 120
  );

  // Buyer section
  y += 160;
  drawRoundRect(ctx, 56, y, W - 112, 126, 18);
  ctx.fillStyle = '#FFFDF0';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#EAE0C8';
  ctx.stroke();

  ctx.fillStyle = '#F97316';
  ctx.font = '800 14px sans-serif';
  ctx.fillText(te ? 'కొనుగోలుదారు వివరాలు' : 'BUYER DETAILS', 78, y + 30);

  ctx.fillStyle = '#0B4D2E';
  ctx.font = '800 22px sans-serif';
  ctx.fillText(receipt.buyerName, 78, y + 62);
  ctx.fillStyle = '#374151';
  ctx.font = '600 16px sans-serif';
  ctx.fillText(receipt.buyerVillage || '—', 78, y + 88);
  ctx.fillText(
    `${te ? 'మొబైల్:' : 'Mobile:'} ${receipt.buyerMobile || '—'}`,
    78,
    y + 114
  );

  // Bird / Item card
  y += 146;
  drawRoundRect(ctx, 56, y, W - 112, 168, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#EAE0C8';
  ctx.stroke();

  ctx.save();
  drawRoundRect(ctx, 76, y + 20, 128, 128, 14);
  ctx.clip();
  ctx.fillStyle = '#F4EFE0';
  ctx.fillRect(76, y + 20, 128, 128);
  if (birdImg) {
    ctx.drawImage(birdImg, 76, y + 20, 128, 128);
  }
  ctx.restore();

  ctx.fillStyle = '#0B4D2E';
  ctx.font = '800 21px sans-serif';
  const itemTitle = te ? receipt.adTitleTe : receipt.adTitleEn || receipt.adTitleTe;
  wrapText(ctx, itemTitle, 224, y + 48, W - 296, 26);

  ctx.fillStyle = '#4B5C50';
  ctx.font = '700 16px sans-serif';
  if (receipt.adBreed) {
    ctx.fillText(`${te ? 'జాతి:' : 'Breed:'} ${receipt.adBreed}`, 224, y + 98);
  }
  if (receipt.adAge) {
    ctx.fillText(`${te ? 'వయస్సు:' : 'Age:'} ${receipt.adAge}`, 224, y + 124);
  }
  ctx.fillText(`${te ? 'పరిమాణం:' : 'Quantity:'} ${receipt.quantity}`, 224, y + 150);

  // Deal Summary Table
  y += 192;
  drawRoundRect(ctx, 56, y, W - 112, 194, 18);
  ctx.fillStyle = '#FFFDF0';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#EAE0C8';
  ctx.stroke();

  const rows: Array<{ label: string; value: string; highlight?: boolean }> = [
    {
      label: te ? 'అంగీకరించిన ధర' : 'Agreed Price',
      value: `₹${receipt.agreedPrice.toLocaleString('en-IN')}`,
      highlight: true,
    },
    {
      label: te ? 'చెల్లింపు విధానం' : 'Payment Method',
      value: formatPaymentMethodLabel(receipt.paymentMethod, te),
    },
    {
      label: te ? 'అప్పగింత తేదీ' : 'Handover Date',
      value: receipt.handoverDate,
    },
    {
      label: te ? 'స్థితి' : 'Status',
      value: formatReceiptStatusLabel(status, te),
    },
  ];

  rows.forEach((row, idx) => {
    const ry = y + 40 + idx * 44;
    ctx.fillStyle = '#4B5C50';
    ctx.font = '700 17px sans-serif';
    ctx.fillText(row.label, 82, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = row.highlight ? '#F97316' : '#0B4D2E';
    ctx.font = row.highlight ? '800 24px sans-serif' : '800 17px sans-serif';
    ctx.fillText(row.value, W - 82, ry);
    ctx.textAlign = 'left';
    if (idx < rows.length - 1) {
      ctx.strokeStyle = '#EAE0C8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(82, ry + 14);
      ctx.lineTo(W - 82, ry + 14);
      ctx.stroke();
    }
  });

  // Footer disclaimer note
  y += 228;
  ctx.fillStyle = '#6B7280';
  ctx.font = '600 15px sans-serif';
  const disclaimer = te
    ? 'ఈ రసీదు కొనుగోలుదారు మరియు విక్రేత మధ్య జరిగిన ఒప్పందానికి రుజువు మాత్రమే. KodiMitra ఈ చెల్లింపును వసూలు చేయలేదు.'
    : 'This receipt is a record of the deal between buyer and seller. KodiMitra did not collect this payment.';
  const endY = wrapText(ctx, disclaimer, 68, y, W - 136, 22);
  ctx.fillStyle = '#0B4D2E';
  ctx.font = '700 15px sans-serif';
  ctx.textAlign = 'center';
  const tagline = te
    ? 'కోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు'
    : 'Poultry, Goat & Sheep Farm Companion';
  ctx.fillText(tagline, W / 2, endY + 26);
  ctx.textAlign = 'left';

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('EXPORT_FAILED'));
      },
      'image/png',
      1
    );
  });
}

export async function downloadDealReceiptImage(
  receipt: DealReceiptRecord,
  language: Language
): Promise<void> {
  const blob = await generateDealReceiptPngBlob(receipt, language);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `KodiMitra-Receipt-${receipt.receiptNumber || receipt.id}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function shareDealReceiptToWhatsApp(
  receipt: DealReceiptRecord,
  language: Language
): Promise<'shared-image' | 'downloaded-and-text'> {
  const te = language === 'te';
  const rNo = receipt.receiptNumber || receipt.id;
  const text = te
    ? `KodiMitra ఒప్పంద రసీదు\nరసీదు నంబర్: ${rNo}\nవిక్రేత: ${receipt.sellerName}\nకొనుగోలుదారు: ${receipt.buyerName}\nధర: ₹${receipt.agreedPrice.toLocaleString('en-IN')}\nపరిమాణం: ${receipt.quantity}\nతేదీ: ${receipt.handoverDate}\n\nకోళ్లు, మేకలు, గొర్రెల ఫారం మిత్రుడు`
    : `KodiMitra Deal Receipt\nReceipt No: ${rNo}\nSeller: ${receipt.sellerName}\nBuyer: ${receipt.buyerName}\nAgreed Price: ₹${receipt.agreedPrice.toLocaleString('en-IN')}\nQuantity: ${receipt.quantity}\nHandover Date: ${receipt.handoverDate}\n\nPoultry, Goat & Sheep Farm Companion`;

  const blob = await generateDealReceiptPngBlob(receipt, language);
  const file = new File([blob], `KodiMitra-Receipt-${rNo}.png`, {
    type: 'image/png',
  });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      title: te ? 'KodiMitra ఒప్పంద రసీదు' : 'KodiMitra Deal Receipt',
      text,
      files: [file],
    });
    return 'shared-image';
  }

  // Fallback for desktop browsers that do not support File Web Share
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `KodiMitra-Receipt-${rNo}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded-and-text';
}

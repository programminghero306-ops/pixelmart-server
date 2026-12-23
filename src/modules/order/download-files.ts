import JSZip from 'jszip';

export interface DownloadLicenseInfo {
  productName: string;
  buyerEmail: string;
  purchasedAt: Date | string;
}

export function formatPurchaseDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString().slice(0, 10) : date.toISOString().slice(0, 10);
}

function licenseLines(info: DownloadLicenseInfo): string[] {
  const productName = info.productName || 'PixelMart Product';
  const buyerEmail = info.buyerEmail || 'Buyer';
  const purchasedAt = formatPurchaseDate(info.purchasedAt);

  return [
    'PixelMart — Purchase & License',
    '==============================',
    '',
    `Product: ${productName}`,
    `Licensed to: ${buyerEmail}`,
    `Purchase date: ${purchasedAt}`,
    '',
    'License note:',
    'This digital product is licensed to the purchaser for personal and',
    'commercial use in accordance with the product terms on PixelMart.',
    'Redistribution, resale, or sharing of the original files is not permitted.',
    '',
    'Thank you for supporting independent creators on PixelMart.',
    '',
  ];
}

export function licenseText(info: DownloadLicenseInfo): string {
  return licenseLines(info).join('\r\n');
}

export async function makeLicenseZip(info: DownloadLicenseInfo): Promise<Buffer> {
  const zip = new JSZip();
  zip.file('README.txt', licenseText(info), { date: new Date() });
  return zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    platform: 'DOS',
  });
}

function pdfEscape(value: string): string {
  return value
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(value: string, maxChars: number): string[] {
  const words = pdfEscape(value).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function makeLicensePdf(info: DownloadLicenseInfo): Buffer {
  const commands: string[] = [
    '0.49 0.23 0.97 rg 0 742 612 50 re f',
    '1 1 1 rg BT /F2 20 Tf 56 758 Td (PixelMart) Tj ET',
    '0.13 0.15 0.25 rg',
  ];

  let y = 700;
  const addLine = (text: string, font: 'F1' | 'F2' = 'F1', size = 11, gap = 18) => {
    commands.push(`BT /${font} ${size} Tf 56 ${y} Td (${text}) Tj ET`);
    y -= gap;
  };

  addLine('Purchase & License Certificate', 'F2', 16, 30);
  addLine(`Product: ${info.productName || 'PixelMart Product'}`, 'F2', 12, 22);
  addLine(`Licensed to: ${info.buyerEmail || 'Buyer'}`, 'F1', 11, 20);
  addLine(`Purchase date: ${formatPurchaseDate(info.purchasedAt)}`, 'F1', 11, 30);

  addLine('License note:', 'F2', 12, 22);
  for (const line of wrapText(
    'This digital product is licensed to the purchaser for personal and commercial use in accordance with the product terms on PixelMart. Redistribution, resale, or sharing of the original files is not permitted.',
    86,
  )) {
    addLine(line, 'F1', 11, 18);
  }

  y -= 14;
  addLine('Thank you for supporting independent creators on PixelMart.', 'F1', 10, 18);

  const stream = commands.join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    `<< /Length ${Buffer.byteLength(stream, 'ascii')} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(Buffer.byteLength(pdf, 'ascii'));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'ascii');
}

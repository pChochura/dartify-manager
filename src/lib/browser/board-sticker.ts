export interface BoardStickerLabels {
  title: string;
  tournamentName: string;
  boardLabel: string;
  instruction1: string;
  instruction2: string;
  pinHeader: string;
}

export interface BoardStickerInput {
  boardNumber: number;
  pin: string;
  url: string;
  qrSvg: SVGElement;
  labels: BoardStickerLabels;
}

const WIDTH = 1200;
const HEIGHT = 1500;

function drawBackground(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const gradient = ctx.createLinearGradient(0, 0, WIDTH, 0);
  gradient.addColorStop(0, '#e11d48');
  gradient.addColorStop(1, '#f59e0b');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, 36);
}

function drawHeader(ctx: CanvasRenderingContext2D, labels: BoardStickerLabels, boardLabel: string) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 50px system-ui, sans-serif';
  ctx.fillText(labels.title, WIDTH / 2, 130);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText(labels.tournamentName, WIDTH / 2, 180);

  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(150, 220, 900, 100, [24]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e11d48';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(boardLabel, WIDTH / 2, 290);
}

function drawQr(ctx: CanvasRenderingContext2D, img: HTMLImageElement) {
  const qrSize = 580;
  const qrX = (WIDTH - qrSize) / 2;
  const qrY = 360;

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(qrX - 25, qrY - 25, qrSize + 50, qrSize + 50, [32]);
  ctx.fill();
  ctx.stroke();
  ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
}

function drawInstructionsAndPin(ctx: CanvasRenderingContext2D, input: BoardStickerInput) {
  const { labels, pin, url } = input;

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillText(labels.instruction1, WIDTH / 2, 1040);

  ctx.fillStyle = '#475569';
  ctx.font = '500 28px system-ui, sans-serif';
  ctx.fillText(labels.instruction2, WIDTH / 2, 1100);

  const pinBoxW = 600;
  const pinBoxH = 140;
  const pinBoxX = (WIDTH - pinBoxW) / 2;
  const pinBoxY = 1150;

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(pinBoxX, pinBoxY, pinBoxW, pinBoxH, [24]);
  ctx.fill();

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 24px system-ui, monospace';
  ctx.fillText(labels.pinHeader, WIDTH / 2, pinBoxY + 45);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 68px system-ui, monospace';
  ctx.fillText(pin, WIDTH / 2, pinBoxY + 115);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '24px system-ui, monospace';
  ctx.fillText(url, WIDTH / 2, 1420);
}

function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/** Renders a printable board sticker (QR code, PIN and URL) and downloads it as a PNG. */
export function downloadBoardSticker(input: BoardStickerInput): void {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = WIDTH;
  canvas.height = HEIGHT;

  drawBackground(ctx);
  drawHeader(ctx, input.labels, input.labels.boardLabel);

  const svgString = new XMLSerializer().serializeToString(input.qrSvg);
  const blobUrl = URL.createObjectURL(new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' }));
  const img = new Image();
  img.onload = () => {
    drawQr(ctx, img);
    URL.revokeObjectURL(blobUrl);
    drawInstructionsAndPin(ctx, input);
    triggerDownload(canvas.toDataURL('image/png'), `board-${input.boardNumber}-sticker.png`);
  };
  img.src = blobUrl;
}

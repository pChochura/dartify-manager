export interface TournamentPosterLabels {
  officialTitle: string;
  tournamentName: string;
  scanInstruction: string;
  nicknameInstruction: string;
}

export function downloadTournamentPoster({
  slug,
  joinUrl,
  qrSvg,
  labels,
}: {
  slug: string;
  joinUrl: string;
  qrSvg: SVGElement;
  labels: TournamentPosterLabels;
}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = 1200;
  canvas.height = 1500;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
  gradient.addColorStop(0, '#e11d48');
  gradient.addColorStop(1, '#f43f5e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, 40);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DARTIFY', canvas.width / 2, 140);

  ctx.fillStyle = '#64748b';
  ctx.font = '600 28px system-ui, sans-serif';
  ctx.fillText(labels.officialTitle, canvas.width / 2, 190);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(labels.tournamentName, canvas.width / 2, 290);

  const svgString = new XMLSerializer().serializeToString(qrSvg);
  const img = new Image();
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const URL = window.URL || window.webkitURL || window;
  const blobURL = URL.createObjectURL(svgBlob);

  img.onload = () => {
    const qrSize = 650;
    const qrX = (canvas.width - qrSize) / 2;
    const qrY = 360;

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.strokeRect(qrX - 20, qrY - 20, qrSize + 40, qrSize + 40);

    ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
    URL.revokeObjectURL(blobURL);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 36px system-ui, sans-serif';
    ctx.fillText(labels.scanInstruction, canvas.width / 2, 1100);

    ctx.fillStyle = '#475569';
    ctx.font = 'normal 30px system-ui, sans-serif';
    ctx.fillText(labels.nicknameInstruction, canvas.width / 2, 1160);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'mono 26px system-ui, monospace';
    ctx.fillText(joinUrl, canvas.width / 2, 1340);

    const pngUrl = canvas.toDataURL('image/png');
    const downloadLink = document.createElement('a');
    downloadLink.href = pngUrl;
    downloadLink.download = `${slug}-dartify-poster.png`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };
  img.src = blobURL;
}

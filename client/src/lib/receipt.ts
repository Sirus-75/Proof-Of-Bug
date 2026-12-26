import type { KnowledgeReceipt } from './types';

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'review'
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatDateDDMMYYYY(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd} / ${mm} / ${yyyy}`;
}

export function formatCertificateHtml(receipt: KnowledgeReceipt): string {
  const title = escapeHtml(receipt.filename || receipt.title);
  const lang = escapeHtml(receipt.language.toUpperCase());
  const dateStr = escapeHtml(formatDateDDMMYYYY(receipt.approvedAt));
  const faultChips = receipt.faultsMastered
    .map(
      (f) =>
        `<span style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;background:#e6f4f1;border:1px solid #86d3be;color:#0f4c3a;font-size:12px;font-weight:700;">✓ ${escapeHtml(f.title)}</span>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Proof of Bug — Code Checkup Certificate (${title})</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&family=Pinyon+Script&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 36px 20px;
      background: #e9f3f8;
      color: #0f2544;
      font-family: 'Nunito', system-ui, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      min-height: 100vh;
    }
    .cert {
      position: relative;
      width: 100%;
      max-width: 880px;
      background: linear-gradient(155deg, #ffffff 0%, #f1f9fd 55%, #eefaf4 100%);
      border: 3px solid #2b82d9;
      border-radius: 26px;
      padding: 44px 48px 36px;
      box-shadow: 0 24px 60px rgba(15, 37, 68, 0.16);
      overflow: hidden;
      text-align: center;
    }
    .wave-tl {
      position: absolute; top: -48px; left: -56px; width: 280px; height: 180px;
      background: linear-gradient(135deg, #0b7dda 0%, #27c08e 100%);
      border-radius: 0 0 68% 32% / 0 0 85% 40%; opacity: 0.9;
    }
    .wave-tr {
      position: absolute; top: -40px; right: -48px; width: 210px; height: 150px;
      background: linear-gradient(225deg, #6fd14b 0%, #27c08e 65%, transparent 100%);
      border-radius: 0 0 0 70%; opacity: 0.45;
    }
    .wave-br {
      position: absolute; bottom: -56px; right: -56px; width: 260px; height: 170px;
      background: linear-gradient(315deg, #0b7dda 0%, #27c08e 100%);
      border-radius: 65% 0 0 0; opacity: 0.85;
    }
    .content { position: relative; z-index: 2; }
    .brand { font-size: 20px; font-weight: 900; color: #0f2544; letter-spacing: -0.02em; }
    .brand-sub { font-size: 12px; font-weight: 700; color: #2b7bb9; letter-spacing: 0.1em; margin-top: 2px; }
    .headline { font-size: 46px; font-weight: 900; color: #0d2140; margin: 16px 0 4px; letter-spacing: -0.02em; line-height: 1.05; }
    .ribbon {
      display: inline-block;
      background: linear-gradient(90deg, #0b7dda 0%, #28a6c9 52%, #44c475 100%);
      color: #fff;
      font-size: 26px;
      font-weight: 800;
      font-style: italic;
      padding: 6px 44px;
      border-radius: 10px;
      box-shadow: 0 8px 18px rgba(11, 125, 218, 0.28);
      margin-bottom: 20px;
    }
    .lead { font-size: 17px; color: #1f3454; max-width: 580px; margin: 0 auto 22px; line-height: 1.5; }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 18px;
      background: #fff7dc;
      border: 2.5px dashed #f0b849;
      border-radius: 22px;
      padding: 16px 32px;
      margin: 4px auto 18px;
    }
    .bug-badge {
      width: 58px; height: 58px; border-radius: 999px;
      border: 4px solid #dc3535; background: #fff;
      display: flex; align-items: center; justify-content: center;
      font-size: 28px; position: relative;
    }
    .bug-badge::after {
      content: ""; position: absolute; width: 46px; height: 4px;
      background: #dc3535; transform: rotate(-42deg); border-radius: 2px;
    }
    .pill-title { font-size: 30px; font-weight: 900; color: #0f2544; line-height: 1.05; text-align: left; }
    .pill-sub { font-size: 15px; font-style: italic; font-weight: 700; color: #3a4f6e; text-align: left; margin-top: 2px; }
    .stats {
      display: flex; flex-wrap: wrap; justify-content: center; gap: 14px;
      margin: 14px auto 16px; font-size: 13px; font-weight: 800; color: #0d2140;
    }
    .stat { background: #e8f3fc; border: 1.5px solid #b8d9f5; border-radius: 999px; padding: 5px 14px; }
    .chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 12px auto 18px; max-width: 680px; }
    .cheer { font-size: 19px; font-weight: 800; font-style: italic; color: #0d3a68; margin: 16px 0 22px; }
    .footer {
      display: flex; justify-content: space-between; align-items: flex-end;
      padding-top: 16px; border-top: 2px solid rgba(43, 130, 217, 0.25);
      text-align: left;
    }
    .date-label { font-size: 11px; font-weight: 700; color: #4b617d; }
    .date-val { font-size: 15px; font-weight: 900; color: #0d2140; margin-top: 2px; }
    .sig { font-family: 'Pinyon Script', cursive; font-size: 34px; color: #0d2140; line-height: 0.9; text-align: right; }
    .sig-sub { font-size: 12px; font-weight: 800; color: #3a4f6e; text-align: right; margin-top: 4px; }
    .actions { margin-top: 20px; }
    .btn {
      font-family: 'Nunito', sans-serif;
      background: #0b7dda; color: #fff; border: none;
      padding: 11px 26px; font-size: 14px; font-weight: 800; border-radius: 999px; cursor: pointer;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .cert { box-shadow: none; max-width: none; }
      .actions { display: none; }
    }
  </style>
</head>
<body>
  <div class="cert">
    <div class="wave-tl"></div>
    <div class="wave-tr"></div>
    <div class="wave-br"></div>
    <div class="content">
      <div class="brand">Proof of Bug</div>
      <div class="brand-sub">Diagnose · Reason · Master</div>
      <div class="headline">Code Checkup</div>
      <div class="ribbon">Certificate</div>
      <p class="lead">
        This is to certify that you have successfully completed the review for
        <strong>${title}</strong> (${lang}) on <strong>Proof of Bug</strong>!
      </p>
      <div class="pill">
        <div class="bug-badge">🐞</div>
        <div>
          <div class="pill-title">Proof of Bug</div>
          <div class="pill-sub">You found it. You proved it!</div>
        </div>
      </div>
      <div class="stats">
        <span class="stat">Mastery: ${receipt.masteryScore}/100</span>
        <span class="stat">Faults: ${receipt.faultsMastered.length}</span>
        <span class="stat">Questions: ${receipt.totalQuestions}</span>
        <span class="stat">Depth: ${escapeHtml(receipt.highestDepthReached)}</span>
      </div>
      <div class="chips">${faultChips}</div>
      <div class="cheer">Keep debugging, keep learning!</div>
      <div class="footer">
        <div>
          <div class="date-label">Date of Completion</div>
          <div class="date-val">${dateStr}</div>
        </div>
        <div style="color:#0b7dda;font-size:20px;">★</div>
        <div>
          <div class="sig">Proof of Bug Team</div>
          <div class="sig-sub">Receipt #${escapeHtml(receipt.id)}</div>
        </div>
      </div>
    </div>
  </div>
  <div class="actions">
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
</body>
</html>`;
}

export function downloadCertificate(receipt: KnowledgeReceipt): void {
  const slug = slugify(receipt.filename || receipt.title);
  triggerDownload(
    formatCertificateHtml(receipt),
    `proofofbug-certificate-${slug}.html`,
    'text/html;charset=utf-8'
  );
}

export function downloadKnowledgeReceipt(receipt: KnowledgeReceipt): void {
  downloadCertificate(receipt);
}

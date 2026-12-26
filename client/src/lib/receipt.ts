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

export function formatCertificateHtml(receipt: KnowledgeReceipt): string {
  const title = escapeHtml(receipt.filename || receipt.title);
  const lang = escapeHtml(receipt.language.toUpperCase());
  const dateStr = escapeHtml(new Date(receipt.approvedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }));
  const faultRows = receipt.faultsMastered
    .map(
      (f, i) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid rgba(128,78,48,0.22);font-weight:700;color:#804e30;">0${i + 1}</td>
        <td style="padding:10px 12px;border-bottom:1px solid rgba(128,78,48,0.22);color:#271c14;font-weight:600;">${escapeHtml(f.title)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid rgba(128,78,48,0.22);color:#5c4738;">${escapeHtml(f.topic)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid rgba(128,78,48,0.22);text-align:right;font-family:monospace;color:#362b24;">L${f.lineStart}${f.lineEnd !== f.lineStart ? `–${f.lineEnd}` : ''} · ${f.questionCount} Qs</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>ProofOfBug Certificate — ${title}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@700&family=Cormorant+Garamond:ital,wght@0,500;0,700;1,500&family=Pinyon+Script&family=Zen+Kaku+Gothic+New:wght@500;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 40px 24px;
      background: #a99478;
      color: #271c14;
      font-family: 'Cormorant Garamond', Georgia, serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      min-height: 100vh;
    }
    .cert {
      width: 100%;
      max-width: 820px;
      background: linear-gradient(160deg, #f5ecdc 0%, #eadbc0 55%, #dfd0b2 100%);
      border: 3px solid #804e30;
      padding: 18px;
      box-shadow: 0 24px 60px rgba(39, 28, 20, 0.38);
      position: relative;
    }
    .inner {
      border: 1.5px solid #cb922a;
      padding: 44px 48px;
      text-align: center;
    }
    .brand {
      font-family: 'Cinzel Decorative', Georgia, serif;
      font-size: 14px;
      letter-spacing: 0.26em;
      color: #804e30;
      text-transform: uppercase;
    }
    h1 {
      font-family: 'Cinzel Decorative', Georgia, serif;
      font-size: 32px;
      color: #1a472a;
      margin: 14px 0 6px;
      letter-spacing: 0.04em;
    }
    .subtitle {
      font-style: italic;
      font-size: 18px;
      color: #5c4738;
      margin: 0 0 26px;
    }
    .file {
      font-family: 'Zen Kaku Gothic New', sans-serif;
      display: inline-block;
      padding: 8px 22px;
      background: #362b24;
      color: #f3e7d0;
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0.04em;
      border-radius: 6px;
      margin-bottom: 24px;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin: 24px 0 28px;
      border-top: 1px solid rgba(203,146,42,0.5);
      border-bottom: 1px solid rgba(203,146,42,0.5);
      padding: 16px 0;
      font-family: 'Zen Kaku Gothic New', sans-serif;
    }
    .stat-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.14em; color: #804e30; }
    .stat-val { font-size: 22px; font-weight: 700; color: #271c14; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; text-align: left; font-family: 'Zen Kaku Gothic New', sans-serif; font-size: 13px; margin-top: 12px; }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 38px;
      padding-top: 18px;
      border-top: 1px solid rgba(128,78,48,0.28);
      text-align: left;
    }
    .sig { font-family: 'Pinyon Script', cursive; font-size: 32px; color: #1a472a; line-height: 1; }
    .seal {
      width: 68px; height: 68px; border-radius: 999px;
      background: radial-gradient(circle at 35% 30%, #b83232, #8b1e1e 60%, #5a1010);
      border: 2px solid #cb922a;
      color: #f3e7d0; display: flex; align-items: center; justify-content: center;
      font-family: 'Cinzel Decorative', Georgia, serif; font-size: 24px; font-weight: 700;
      box-shadow: 0 6px 16px rgba(0,0,0,0.3);
    }
    .actions { margin-top: 20px; }
    .btn {
      font-family: 'Zen Kaku Gothic New', sans-serif;
      background: #362b24; color: #f3e7d0; border: 1px solid #804e30;
      padding: 10px 22px; font-size: 13px; font-weight: 700; border-radius: 6px; cursor: pointer;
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
    <div class="inner">
      <div class="brand">ProofOfBug · Verified Understanding</div>
      <h1>Certificate of Mastery</h1>
      <p class="subtitle">This certifies that every fault identified below was diagnosed, reasoned through, and verified without shortcuts.</p>
      <div class="file">${title} &nbsp;·&nbsp; ${lang}</div>
      <div class="stats">
        <div><div class="stat-label">Mastery Score</div><div class="stat-val">${receipt.masteryScore}/100</div></div>
        <div><div class="stat-label">Faults Verified</div><div class="stat-val">${receipt.faultsMastered.length}</div></div>
        <div><div class="stat-label">Questions</div><div class="stat-val">${receipt.totalQuestions}</div></div>
        <div><div class="stat-label">Depth</div><div class="stat-val">${escapeHtml(receipt.highestDepthReached)}</div></div>
      </div>
      <table>
        <tbody>${faultRows}</tbody>
      </table>
      <div class="footer">
        <div>
          <div class="sig">ProofOfBug Reviewer</div>
          <div style="font-size:12px;color:#5c4738;margin-top:4px;">Receipt #${escapeHtml(receipt.id)} &nbsp;·&nbsp; ${dateStr}</div>
        </div>
        <div class="seal">P</div>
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

// Legacy alias kept for hook compatibility
export function downloadKnowledgeReceipt(receipt: KnowledgeReceipt): void {
  downloadCertificate(receipt);
}

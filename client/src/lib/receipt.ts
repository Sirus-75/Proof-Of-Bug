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

export function formatReceiptJson(receipt: KnowledgeReceipt): string {
  return JSON.stringify(receipt, null, 2);
}

export function formatReceiptMarkdown(receipt: KnowledgeReceipt): string {
  const lines: string[] = [
    `# ProofOfBug Knowledge Receipt — ${receipt.title}`,
    '',
    `> ${receipt.tagline}`,
    '',
    `- **Verdict:** ${receipt.verdict}`,
    `- **Receipt ID:** \`${receipt.id}\``,
    `- **Session ID:** \`${receipt.sessionId}\``,
  ];

  if (receipt.filename) {
    lines.push(`- **File:** \`${receipt.filename}\``);
  }

  lines.push(
    `- **Language:** ${receipt.language}`,
    `- **Approved At:** ${new Date(receipt.approvedAt).toLocaleString()}`,
    `- **Highest Escalation Depth:** ${receipt.highestDepthReached}`,
    `- **Mastery Score:** ${receipt.masteryScore}%`,
    `- **Patience Remaining:** ${receipt.patienceRemaining}%`,
    `- **Total Questions Answered:** ${receipt.totalQuestions}`,
    `- **Code Choices Verified:** ${receipt.totalCodeChoicesVerified}`,
    `- **Hints Used:** ${receipt.hintsUsed.length > 0 ? receipt.hintsUsed.join(', ') : 'None'}`,
    `- **Server Session Data Cleared:** ${receipt.dataClearedOnServer ? 'Yes' : 'Pending'}`,
    '',
    '## Faults Mastered',
    '',
  );

  for (const fault of receipt.faultsMastered) {
    const lineRange =
      fault.lineStart === fault.lineEnd
        ? `L${fault.lineStart}`
        : `L${fault.lineStart}-L${fault.lineEnd}`;
    lines.push(
      `- [x] **${fault.title}** (\`${fault.topic}\`, ${fault.severity} severity, ${lineRange}) — ${fault.questionCount} questions, ${fault.codeChoiceAttempts} choice attempt${fault.codeChoiceAttempts === 1 ? '' : 's'}, depth: ${fault.escalationLevel}, misconceptions resolved: ${fault.misconceptionsResolved}`,
    );
  }

  lines.push('');
  return lines.join('\n');
}

export function downloadKnowledgeReceipt(
  receipt: KnowledgeReceipt,
  format: 'json' | 'md' = 'md',
): void {
  const slug = slugify(receipt.filename || receipt.title);
  if (format === 'json') {
    triggerDownload(
      formatReceiptJson(receipt),
      `proofofbug-receipt-${slug}.json`,
      'application/json;charset=utf-8',
    );
    return;
  }

  triggerDownload(
    formatReceiptMarkdown(receipt),
    `proofofbug-receipt-${slug}.md`,
    'text/markdown;charset=utf-8',
  );
}

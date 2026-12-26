import React from 'react';
import { motion } from 'framer-motion';
import {
  Bug,
  CalendarDays,
  Check,
  CheckCircle2,
  Download,
  Printer,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import type { KnowledgeReceipt } from '../lib/types';

export interface ReceiptViewProps {
  receipt: KnowledgeReceipt;
  onDownloadCertificate: () => void;
  onStartNewReview: () => void;
}

function formatDateDDMMYYYY(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd} / ${mm} / ${yyyy}`;
}

export const ReceiptView: React.FC<ReceiptViewProps> = ({
  receipt,
  onDownloadCertificate,
  onStartNewReview,
}) => {
  const dateStr = formatDateDDMMYYYY(receipt.approvedAt);

  return (
    <div
      className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 py-8 md:px-6 lg:py-10"
      style={{ fontFamily: "'Zen Kaku Gothic New', sans-serif" }}
    >
      {/* Vibrant Illustrated Certificate Card (shown directly on site) */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full overflow-hidden rounded-[26px] border-[3px] border-[#2b82d9] bg-gradient-to-br from-white via-[#f1f9fd] to-[#eefaf4] px-6 pb-8 pt-9 text-center text-[#0d2140] shadow-[0_24px_64px_rgba(15,37,68,0.28)] sm:px-12 sm:pt-11"
      >
        {/* Flowing Blue-Green Corner Waves */}
        <div
          className="pointer-events-none absolute -left-16 -top-14 h-44 w-64 opacity-90"
          style={{
            background: 'linear-gradient(135deg, #0b7dda 0%, #27c08e 100%)',
            borderRadius: '0 0 68% 32% / 0 0 85% 40%',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-14 -top-12 h-36 w-52 opacity-45"
          style={{
            background: 'linear-gradient(225deg, #6fd14b 0%, #27c08e 65%, transparent 100%)',
            borderRadius: '0 0 0 70%',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-16 -right-16 h-40 w-60 opacity-85"
          style={{
            background: 'linear-gradient(315deg, #0b7dda 0%, #27c08e 100%)',
            borderRadius: '65% 0 0 0',
          }}
          aria-hidden="true"
        />

        {/* Delicate floating sparkles */}
        <Sparkles
          className="pointer-events-none absolute left-10 top-24 hidden h-5 w-5 text-[#64c882] sm:block"
          aria-hidden="true"
        />
        <Sparkles
          className="pointer-events-none absolute right-14 top-20 hidden h-5 w-5 text-[#2b82d9]/70 sm:block"
          aria-hidden="true"
        />

        <div className="relative z-10">
          {/* Top Brand */}
          <div className="text-lg font-extrabold tracking-tight text-[#0d2140]">
            Proof of Bug
          </div>
          <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#2b7bb9]">
            Diagnose · Reason · Master
          </div>

          {/* Big Bold Headline + Blue-Emerald Ribbon */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0b7dda] text-white shadow-md sm:h-12 sm:w-12">
              <Check className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={3} />
            </span>
            <h1 className="text-2xl font-black tracking-tight text-[#0d2140] sm:text-5xl">
              Code Checkup
            </h1>
          </div>

          <div
            className="mt-2 inline-block rounded-xl px-8 py-1.5 text-lg font-extrabold italic text-white shadow-[0_8px_18px_rgba(11,125,218,0.28)] sm:px-14 sm:text-2xl"
            style={{
              background: 'linear-gradient(90deg, #0b7dda 0%, #28a6c9 52%, #44c475 100%)',
            }}
          >
            Certificate
          </div>

          {/* Certifying Copy */}
          <p className="mx-auto mt-5 max-w-xl text-sm font-medium leading-relaxed text-[#1f3454] sm:text-base">
            This is to certify that you have successfully completed the review for{' '}
            <strong className="font-extrabold text-[#0b7dda]">
              {receipt.filename || receipt.title}
            </strong>{' '}
            (<span className="font-mono font-bold uppercase">{receipt.language}</span>) on{' '}
            <strong className="font-extrabold text-[#0d2140]">Proof of Bug</strong>!
          </p>

          {/* Dashed Cream Highlight Pill with Squashed Bug Emblem */}
          <div className="mx-auto mt-5 inline-flex max-w-full flex-wrap items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-[#f0b849] bg-[#fff7dc] px-6 py-4 shadow-sm sm:gap-5 sm:px-8">
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-4 border-[#dc3535] bg-white">
              <Bug className="h-7 w-7 text-[#9f1f1f]" />
              <span
                className="pointer-events-none absolute h-1 w-12 -rotate-45 rounded bg-[#dc3535]"
                aria-hidden="true"
              />
            </div>
            <div className="text-left">
              <div className="text-2xl font-black leading-tight text-[#0d2140] sm:text-3xl">
                Proof of Bug
              </div>
              <div className="text-sm font-bold italic text-[#3a4f6e]">
                You found it. You proved it!
              </div>
            </div>
          </div>

          {/* Compact Score & Fault Pills */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-[#0d2140]">
            <span className="rounded-full border border-[#b8d9f5] bg-[#e8f3fc] px-3.5 py-1">
              Mastery {receipt.masteryScore}/100
            </span>
            <span className="rounded-full border border-[#b8d9f5] bg-[#e8f3fc] px-3.5 py-1">
              {receipt.faultsMastered.length} Fault{receipt.faultsMastered.length === 1 ? '' : 's'} Verified
            </span>
            <span className="rounded-full border border-[#b8d9f5] bg-[#e8f3fc] px-3.5 py-1">
              {receipt.totalQuestions} Questions
            </span>
            <span className="rounded-full border border-[#b8d9f5] bg-[#e8f3fc] px-3.5 py-1">
              {receipt.highestDepthReached}
            </span>
          </div>

          <div className="mx-auto mt-3 flex max-w-2xl flex-wrap items-center justify-center gap-2">
            {receipt.faultsMastered.map((fault) => (
              <span
                key={fault.id}
                className="inline-flex items-center gap-1 rounded-full border border-[#86d3be] bg-[#e6f4f1] px-3 py-1 text-[11px] font-bold text-[#0f4c3a]"
              >
                <CheckCircle2 className="h-3 w-3 text-[#27a87c]" />
                <span>{fault.title}</span>
              </span>
            ))}
          </div>

          <p className="mt-5 text-lg font-extrabold italic text-[#0d3a68]">
            Keep debugging, keep learning!
          </p>

          {/* Footer: Date · Star · Signature */}
          <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t-2 border-[#2b82d9]/20 pt-4 text-left">
            <div className="flex items-center gap-2.5">
              <CalendarDays className="h-6 w-6 text-[#0b7dda]" />
              <div>
                <div className="text-[11px] font-bold text-[#4b617d]">Date of Completion</div>
                <div className="font-mono text-sm font-black text-[#0d2140]">{dateStr}</div>
              </div>
            </div>

            <Star className="hidden h-5 w-5 fill-[#0b7dda] text-[#0b7dda] sm:block" aria-hidden="true" />

            <div className="text-right">
              <div
                className="text-3xl leading-none text-[#0d2140]"
                style={{ fontFamily: "'Pinyon Script', cursive" }}
              >
                Proof of Bug Team
              </div>
              <div className="mt-1 flex items-center justify-end gap-2 text-[11px] font-bold text-[#4b617d]">
                <span className="font-mono">#{receipt.id}</span>
                {receipt.dataClearedOnServer && (
                  <span className="inline-flex items-center gap-1 text-[#1c8762]">
                    <Trash2 className="h-3 w-3" />
                    Cleared
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Optional Download / Print / New Review Controls below the certificate */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3 print:hidden">
        <button
          type="button"
          onClick={onDownloadCertificate}
          className="neo-clay inline-flex items-center gap-2 rounded-full border border-[#804e30] bg-[#362b24] px-6 py-2.5 text-xs font-bold tracking-wide text-[#f3e7d0] transition hover:bg-[#271c14]"
        >
          <Download className="h-3.5 w-3.5 text-[#cb922a]" />
          <span>Download Certificate</span>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="neo-clay inline-flex items-center gap-1.5 rounded-full border border-[#804e30] bg-[#d6cbb6] px-5 py-2.5 text-xs font-bold text-[#271c14] transition hover:bg-[#cfc2a9]"
        >
          <Printer className="h-3.5 w-3.5 text-[#804e30]" />
          <span>Print / Save PDF</span>
        </button>

        <button
          type="button"
          onClick={onStartNewReview}
          className="neo-clay inline-flex items-center gap-1.5 rounded-full border border-[#804e30] bg-[#1a472a] px-5 py-2.5 text-xs font-bold text-[#f3e7d0] transition hover:bg-[#225a35]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Start New Review</span>
        </button>
      </div>
    </div>
  );
};

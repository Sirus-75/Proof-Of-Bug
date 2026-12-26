import React from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  Download,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { KnowledgeReceipt } from '../lib/types';

export interface ReceiptViewProps {
  receipt: KnowledgeReceipt;
  onDownloadCertificate: () => void;
  onStartNewReview: () => void;
}

export const ReceiptView: React.FC<ReceiptViewProps> = ({
  receipt,
  onDownloadCertificate,
  onStartNewReview,
}) => {
  const dateStr = new Date(receipt.approvedAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div
      className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 py-8 md:px-6 lg:py-10"
      style={{ fontFamily: "'Zen Kaku Gothic New', sans-serif" }}
    >
      {/* Parchment Certificate Frame */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="w-full border-[3px] border-[#804e30] bg-gradient-to-br from-[#f5ecdc] via-[#eadbc0] to-[#dfd0b2] p-3.5 text-[#271c14] shadow-[0_24px_60px_rgba(39,28,20,0.45)] sm:p-5"
        style={{ borderRadius: '10px 14px 12px 8px' }}
      >
        <div className="border-[1.5px] border-[#cb922a] px-6 py-8 sm:px-10 sm:py-10">
          {/* Certificate Header */}
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.24em] text-[#804e30]">
              <Award className="h-4 w-4 text-[#cb922a]" />
              <span>ProofOfBug · Verified Understanding</span>
            </div>

            <h1
              className="mt-3 text-3xl font-bold tracking-wide text-[#1a472a] sm:text-4xl"
              style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
            >
              Certificate of Mastery
            </h1>

            <p
              className="mt-2 max-w-xl text-base italic text-[#5c4738] sm:text-lg"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              Every fault identified below was diagnosed, reasoned through, and verified without
              shortcuts.
            </p>

            <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-2 rounded-md border border-[#804e30]/60 bg-[#362b24] px-5 py-2 font-mono text-xs font-bold tracking-wide text-[#f3e7d0]">
              <span>{receipt.filename || receipt.title}</span>
              <span className="text-[#cb922a]">·</span>
              <span className="uppercase">{receipt.language}</span>
            </div>
          </div>

          {/* Key Stats Band */}
          <div className="my-7 grid grid-cols-2 gap-4 border-y border-[#cb922a]/55 py-4 text-center sm:grid-cols-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#804e30]">
                Mastery Score
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#271c14]">
                {receipt.masteryScore}
                <span className="text-sm font-medium text-[#5c4738]">/100</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#804e30]">
                Faults Verified
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#271c14]">
                {receipt.faultsMastered.length}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#804e30]">
                Questions
              </div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#271c14]">
                {receipt.totalQuestions}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#804e30]">
                Depth Reached
              </div>
              <div className="mt-1 text-xl font-bold text-[#271c14]">
                {receipt.highestDepthReached}
              </div>
            </div>
          </div>

          {/* Verified Faults Ledger */}
          <div className="space-y-2">
            {receipt.faultsMastered.map((fault, idx) => (
              <div
                key={fault.id}
                className="flex flex-col gap-1.5 border-b border-[#804e30]/20 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#1a472a]" />
                  <div>
                    <span className="font-mono text-xs font-bold text-[#804e30]">
                      0{idx + 1} ·{' '}
                    </span>
                    <span className="font-semibold text-[#271c14]">{fault.title}</span>
                    <span className="ml-2 text-xs text-[#5c4738]">({fault.topic})</span>
                  </div>
                </div>
                <div className="font-mono text-[11px] text-[#5c4738] sm:text-right">
                  L{fault.lineStart}
                  {fault.lineEnd !== fault.lineStart ? `–${fault.lineEnd}` : ''} ·{' '}
                  {fault.questionCount} Qs · {fault.escalationLevel}
                </div>
              </div>
            ))}
          </div>

          {/* Signature & Seal Footer */}
          <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-[#804e30]/30 pt-5">
            <div>
              <div
                className="text-3xl leading-none text-[#1a472a]"
                style={{ fontFamily: "'Pinyon Script', cursive" }}
              >
                ProofOfBug Reviewer
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5c4738]">
                <span className="font-mono">Receipt #{receipt.id}</span>
                <span>·</span>
                <span>{dateStr}</span>
                {receipt.dataClearedOnServer && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-[#1a472a]">
                      <Trash2 className="h-3 w-3" />
                      Session data cleared
                    </span>
                  </>
                )}
              </div>
            </div>

            <div
              className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#cb922a] text-2xl font-bold text-[#f3e7d0] shadow-lg"
              style={{
                background: 'radial-gradient(circle at 35% 30%, #b83232, #8b1e1e 60%, #5a1010)',
                fontFamily: "'Cinzel Decorative', Georgia, serif",
              }}
              aria-hidden="true"
            >
              P
            </div>
          </div>

          {/* Action Buttons — Certificate Download + Print/PDF + New Review (No JSON!) */}
          <div className="mt-8 flex flex-col gap-3 border-t border-[#804e30]/20 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onDownloadCertificate}
                className="neo-clay inline-flex items-center gap-2 rounded-lg border border-[#804e30] bg-[#362b24] px-5 py-2.5 text-xs font-bold tracking-wide text-[#f3e7d0] transition hover:bg-[#271c14]"
              >
                <Download className="h-3.5 w-3.5 text-[#cb922a]" />
                <span>Download Certificate</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="neo-clay inline-flex items-center gap-1.5 rounded-lg border border-[#804e30] bg-[#d6cbb6] px-4 py-2.5 text-xs font-bold text-[#271c14] transition hover:bg-[#cfc2a9]"
              >
                <Printer className="h-3.5 w-3.5 text-[#804e30]" />
                <span>Print / Save PDF</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onStartNewReview}
              className="neo-clay inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#804e30] bg-[#1a472a] px-5 py-2.5 text-xs font-bold text-[#f3e7d0] transition hover:bg-[#225a35]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Start New Review</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

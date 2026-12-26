import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, ArrowLeft, ShieldCheck } from 'lucide-react';
import { FrogMascot } from '@/components/ui/ai-agent-mascot';

export interface CleanCodeViewProps {
  title: string;
  language: string;
  summary?: string;
  onStartNewReview: () => void;
}

export const CleanCodeView: React.FC<CleanCodeViewProps> = ({
  title,
  language,
  summary,
  onStartNewReview,
}) => {
  return (
    <div
      className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-5 py-10"
      style={{ fontFamily: "'Zen Kaku Gothic New', sans-serif" }}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex w-full flex-col items-center overflow-hidden border-2 border-[#804e30] bg-[#d6cbb6] px-8 py-10 text-center text-[#271c14] sm:px-12"
        style={{
          borderRadius: '18px 8px 14px 10px',
          filter: 'drop-shadow(3px 8px 8px #2b1a0c66)',
        }}
      >
        {/* Subtle clay surface grain */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.3] mix-blend-multiply"
          style={{ filter: 'url(#ws-clay)', backgroundColor: '#cbbda2' }}
          aria-hidden="true"
        />

        {/* Single honest kintsugi seam on corner */}
        <svg
          viewBox="0 0 120 120"
          className="pointer-events-none absolute bottom-0 right-0 h-20 w-20"
          aria-hidden="true"
        >
          <path
            d="M 120 18 L 96 48 L 102 76 L 68 120"
            fill="none"
            stroke="#cb922a"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>

        <div className="relative z-10 flex flex-col items-center">
          <FrogMascot
            state="done"
            size={180}
            name="Frogurt"
            followPointer
            statusLabels={{ done: 'Looks clean!' }}
          />

          <div
            className="mt-4 inline-flex items-center gap-1.5 border border-[#804e30] bg-[#362b24] px-3.5 py-1 text-xs font-semibold text-[#f3e7d0]"
            style={{ borderRadius: '5px 7px 5px 6px' }}
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-[#cb922a]" />
            <span>No Faults Found</span>
          </div>

          <h1
            className="mt-4 text-3xl leading-tight tracking-[-0.02em] text-[#271c14] sm:text-4xl"
            style={{ fontFamily: "'Shippori Mincho', serif", fontWeight: 800 }}
          >
            This code looks right.
          </h1>

          <p className="mt-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#804e30]">
            {title} · {language}
          </p>

          <p className="mt-4 max-w-md text-[15px] font-medium leading-relaxed text-[#271c14]/88">
            {summary ||
              'No genuine runtime bugs, mutation traps, or unsafe edge cases were detected in your submission. Ready to ship.'}
          </p>

          <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#362b24]/75">
            <ShieldCheck className="h-4 w-4 text-[#804e30]" />
            <span>Nothing stored on the server — session cleared automatically.</span>
          </div>

          <button
            type="button"
            onClick={onStartNewReview}
            className="mt-8 inline-flex items-center gap-2 border border-[#804e30] bg-[#362b24] px-7 py-3 text-sm font-bold tracking-[0.03em] text-[#f3e7d0] transition hover:bg-[#271c14]"
            style={{
              borderRadius: '6px 9px 5px 8px',
              filter: 'drop-shadow(2px 5px 6px #2b1a0c55)',
            }}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Review Another File</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { RotateCcw, Feather, ChevronDown, ChevronUp, Sparkles, X } from 'lucide-react';

export interface EnvelopeIntroProps {
  onAccept: () => void;
}

type EnvelopePhase = 'closed' | 'opening' | 'letter';

const SPRING_PAPER = { type: 'spring' as const, stiffness: 120, damping: 18 };

export const EnvelopeIntro: React.FC<EnvelopeIntroProps> = ({ onAccept }) => {
  const [phase, setPhase] = useState<EnvelopePhase>('closed');
  const [sealCracked, setSealCracked] = useState(false);
  const [flapOpen, setFlapOpen] = useState(false);
  const [sheetOut, setSheetOut] = useState(false);
  const [suppliesOpen, setSuppliesOpen] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [sparking, setSparking] = useState(false);

  const [recipientName, setRecipientName] = useState('A. Developer');
  const [recipientAddress, setRecipientAddress] = useState('The Terminal at Midnight\nDesk Four, Quiet Study');

  // 3D mouse-tracking tilt for closed envelope (responsive, smooth 60fps)
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [14, -14]), { stiffness: 180, damping: 20 });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-16, 16]), { stiffness: 180, damping: 20 });
  const shiftX = useSpring(useTransform(mouseX, [-0.5, 0.5], [-10, 10]), { stiffness: 180, damping: 22 });
  const shiftY = useSpring(useTransform(mouseY, [-0.5, 0.5], [-8, 8]), { stiffness: 180, damping: 22 });

  const dustMotes = useMemo(
    () =>
      Array.from({ length: 64 }, (_, i) => ({
        id: i,
        left: `${(i * 37.3 + (i % 7) * 5.3) % 100}%`,
        top: `${(i * 61.7 + (i % 5) * 7.1) % 100}%`,
        size: i % 4 === 0 ? 2.6 + (i % 2) * 1.1 : 1.1 + (i % 3) * 0.75,
        duration: 6 + (i % 7) * 1.9,
        delay: -(i % 10) * 1.2,
        warmIvory: i % 3 === 0,
      })),
    []
  );

  const sparks = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const angle = (i / 24) * Math.PI * 2;
        const dist = 70 + (i % 4) * 32;
        return {
          id: i,
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
        };
      }),
    []
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (phase !== 'closed') return;
    const r = e.currentTarget.getBoundingClientRect();
    mouseX.set((e.clientX - r.left) / r.width - 0.5);
    mouseY.set((e.clientY - r.top) / r.height - 0.5);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const handleBreakSeal = () => {
    if (phase !== 'closed') return;
    setPhase('opening');
    setSealCracked(true);
    window.setTimeout(() => setFlapOpen(true), 220);
    window.setTimeout(() => setSheetOut(true), 620);
    window.setTimeout(() => setPhase('letter'), 1120);
  };

  const handleReplay = () => {
    setPhase('closed');
    setSealCracked(false);
    setFlapOpen(false);
    setSheetOut(false);
    setSuppliesOpen(false);
    setSparking(false);
  };

  const handleAcceptInvitation = () => {
    setSparking(true);
    window.setTimeout(() => {
      onAccept();
    }, 680);
  };

  return (
    <div
      className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#0B0D13] px-4 py-12"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {/* Layered dark-academia atmospheric glow (soft obsidian depth + warm candlelit aura) */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 70% at 50% 46%, rgba(197, 160, 89, 0.16) 0%, rgba(120, 78, 34, 0.08) 38%, rgba(11, 13, 19, 0) 72%), radial-gradient(circle at 18% 20%, rgba(197, 160, 89, 0.06) 0%, transparent 45%), radial-gradient(circle at 82% 78%, rgba(139, 30, 30, 0.08) 0%, transparent 48%)',
        }}
        aria-hidden="true"
      />

      {/* Breathing central candlelit halo behind the envelope (pure radial gradient, zero blur cost) */}
      <motion.div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 46% 42% at 50% 47%, rgba(218, 174, 92, 0.24) 0%, rgba(168, 112, 46, 0.11) 44%, rgba(11, 13, 19, 0) 76%)',
          willChange: 'opacity, transform',
        }}
        animate={{
          opacity: [0.68, 1, 0.74, 0.68],
          scale: [0.97, 1.04, 0.99, 0.97],
        }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        aria-hidden="true"
      />

      {/* Subtle golden & crimson corner auras (pure radial gradients) */}
      <motion.div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle 340px at 8% 34%, rgba(197, 160, 89, 0.12) 0%, transparent 72%), radial-gradient(circle 360px at 92% 76%, rgba(155, 42, 42, 0.13) 0%, transparent 72%)',
          willChange: 'opacity',
        }}
        animate={{ opacity: [0.55, 0.95, 0.55] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
        aria-hidden="true"
      />

      {/* Subtle floating golden dust motes & warm embers */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {dustMotes.map((m) => (
          <motion.span
            key={m.id}
            className="absolute rounded-full"
            style={{
              left: m.left,
              top: m.top,
              width: m.size * 2.2,
              height: m.size * 2.2,
              background: m.warmIvory
                ? 'radial-gradient(circle, rgba(244,235,217,0.95) 0%, rgba(244,235,217,0.28) 45%, transparent 75%)'
                : 'radial-gradient(circle, rgba(217,174,91,0.95) 0%, rgba(197,160,89,0.34) 45%, transparent 75%)',
              willChange: 'transform, opacity',
            }}
            animate={{
              y: [0, -38, 0],
              x: [0, (m.id % 2 === 0 ? 1 : -1) * 16, 0],
              opacity: [0.22, 0.85, 0.22],
            }}
            transition={{
              duration: m.duration,
              delay: m.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}
      </div>

      {/* Discreet Top-Right Controls */}
      <div className="fixed right-5 top-5 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCustomModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A059]/30 bg-[#141720]/80 px-3 py-1.5 text-[11px] font-medium text-[#E2D1B3] backdrop-blur transition hover:border-[#C5A059]/60 hover:bg-[#1C202C]"
          style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
        >
          <Feather className="h-3.5 w-3.5 text-[#C5A059]" />
          <span>Customize Recipient</span>
        </button>
        {phase !== 'closed' && (
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A059]/30 bg-[#141720]/80 px-3 py-1.5 text-[11px] font-medium text-[#E2D1B3] backdrop-blur transition hover:border-[#C5A059]/60 hover:bg-[#1C202C]"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#C5A059]" />
            <span>Replay</span>
          </button>
        )}
      </div>

      {/* Closed / Opening Envelope View */}
      <AnimatePresence mode="wait">
        {phase !== 'letter' ? (
          <motion.div
            key="envelope-stage"
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={SPRING_PAPER}
            className="relative z-10 flex flex-col items-center"
            style={{ perspective: 1200 }}
          >
            <motion.div
              className="relative h-[220px] w-[min(90vw,460px)] select-none sm:h-[300px]"
              style={{
                transformPerspective: 1200,
                x: phase === 'closed' ? shiftX : 0,
                y: phase === 'closed' ? shiftY : 0,
                rotateX: phase === 'closed' ? rotateX : 0,
                rotateY: phase === 'closed' ? rotateY : 0,
                rotateZ: phase === 'closed' ? -1.8 : 0,
                transformStyle: 'preserve-3d',
                willChange: 'transform',
              }}
            >
              {/* Envelope Body (aged parchment) */}
              <div
                className="relative h-full w-full overflow-visible rounded-[4px] border border-[#C5A059]/45"
                style={{
                  background: 'linear-gradient(150deg, #F4EBD9 0%, #EADBBC 52%, #DECBA9 100%)',
                  boxShadow:
                    '0 25px 50px -12px rgba(0,0,0,0.75), inset 0 0 42px rgba(120, 88, 42, 0.22), inset 0 0 4px rgba(80, 52, 22, 0.35)',
                }}
              >
                {/* Sliding folded parchment sheet */}
                <motion.div
                  className="absolute inset-x-4 bottom-3 top-3 rounded-[2px] border border-[#C5A059]/40"
                  style={{
                    background: 'linear-gradient(180deg, #FAF3E3 0%, #EFE2C6 100%)',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
                    zIndex: flapOpen ? 15 : 5,
                  }}
                  animate={sheetOut ? { y: -115, opacity: 1 } : { y: 0, opacity: 0.92 }}
                  transition={SPRING_PAPER}
                >
                  <div className="flex h-full flex-col items-center justify-start p-5 text-center">
                    <span
                      className="text-[11px] uppercase tracking-[0.26em] text-[#8B1E1E]/80"
                      style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
                    >
                      ProofOfBug
                    </span>
                    <div className="mt-2 h-px w-24 bg-[#C5A059]/60" />
                  </div>
                </motion.div>

                {/* Handwritten emerald address on front */}
                <div className="pointer-events-none absolute bottom-6 left-7 right-7 z-20 sm:bottom-9 sm:left-10">
                  <p
                    className="text-2xl leading-none text-[#1A472A] sm:text-3xl"
                    style={{
                      fontFamily: "'Pinyon Script', cursive",
                      textShadow: '0 1px 0 rgba(255,255,255,0.45)',
                    }}
                  >
                    {recipientName}
                  </p>
                  <p
                    className="mt-1.5 whitespace-pre-line text-sm leading-snug text-[#1A472A]/85 sm:text-base"
                    style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                  >
                    {recipientAddress}
                  </p>
                </div>

                {/* Inner diagonal side shadows */}
                <div
                  className="pointer-events-none absolute inset-0 z-10"
                  style={{
                    background:
                      'linear-gradient(to bottom right, transparent 49.6%, rgba(120, 88, 42, 0.16) 50%, transparent 50.4%), linear-gradient(to bottom left, transparent 49.6%, rgba(120, 88, 42, 0.16) 50%, transparent 50.4%)',
                  }}
                />

                {/* Top Triangular Flap */}
                <motion.div
                  className="absolute inset-x-0 top-0 h-[58%] origin-top"
                  style={{
                    zIndex: flapOpen ? 2 : 25,
                    clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
                    background: 'linear-gradient(180deg, #EFE2C8 0%, #DFCCB0 100%)',
                    boxShadow: 'inset 0 -8px 20px rgba(96, 68, 30, 0.18)',
                    borderTop: '1px solid rgba(197, 160, 89, 0.5)',
                    backfaceVisibility: 'visible',
                  }}
                  animate={{ rotateX: flapOpen ? 180 : 0 }}
                  transition={SPRING_PAPER}
                />

                {/* Middle Crimson Wax Seal (Open Trigger) */}
                <motion.button
                  type="button"
                  onClick={handleBreakSeal}
                  aria-label="Break wax seal and open invitation"
                  className="group absolute left-1/2 top-[53%] z-30 flex h-[76px] w-[76px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] sm:h-[86px] sm:w-[86px]"
                  style={{
                    background:
                      'radial-gradient(circle at 34% 30%, #B83232 0%, #8B1E1E 52%, #5A1010 100%)',
                    boxShadow:
                      '0 10px 24px rgba(0,0,0,0.55), inset 0 2px 6px rgba(255,190,160,0.3), inset 0 -4px 10px rgba(40,6,6,0.65)',
                    border: '2px solid rgba(197, 160, 89, 0.55)',
                  }}
                  animate={
                    sealCracked
                      ? { scale: [1, 0.88, 1.06, 0.72], opacity: 0 }
                      : {
                          scale: [1, 1.035, 1],
                          boxShadow: [
                            '0 10px 24px rgba(0,0,0,0.55), 0 0 0 0 rgba(197,160,89,0.2)',
                            '0 10px 28px rgba(0,0,0,0.6), 0 0 26px 4px rgba(197,160,89,0.35)',
                            '0 10px 24px rgba(0,0,0,0.55), 0 0 0 0 rgba(197,160,89,0.2)',
                          ],
                        }
                  }
                  transition={
                    sealCracked
                      ? { duration: 0.38, ease: 'easeOut' }
                      : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
                  }
                  whileHover={phase === 'closed' ? { scale: 1.08 } : undefined}
                  whileTap={phase === 'closed' ? { scale: 0.92 } : undefined}
                >
                  <div className="flex h-[56px] w-[56px] flex-col items-center justify-center rounded-full border border-[#C5A059]/70 sm:h-[64px] sm:w-[64px]">
                    <span
                      className="text-xl font-bold leading-none text-[#E9C982] sm:text-2xl"
                      style={{
                        fontFamily: "'Cinzel Decorative', Georgia, serif",
                        textShadow: '0 1px 2px rgba(0,0,0,0.6)',
                      }}
                    >
                      P
                    </span>
                    <span
                      className="mt-0.5 text-[7px] font-semibold uppercase tracking-[0.18em] text-[#F4EBD9]/90"
                      style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                    >
                      Open
                    </span>
                  </div>
                </motion.button>
              </div>
            </motion.div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="mt-10 text-center text-sm italic tracking-wide text-[#C5A059]/80"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              Break the crimson seal in the center to open your invitation.
            </motion.p>
          </motion.div>
        ) : (
          /* Unfolded Parchment Letter View */
          <motion.div
            key="letter-stage"
            initial={{ opacity: 0, y: 40, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={SPRING_PAPER}
            className="relative z-20 w-full max-w-2xl"
            style={{ perspective: 1400 }}
          >
            {/* Hinged Top Section */}
            <motion.div
              initial={{ rotateX: -72, opacity: 0.2 }}
              animate={{ rotateX: 0, opacity: 1 }}
              transition={{ ...SPRING_PAPER, delay: 0.06 }}
              className="origin-bottom rounded-t-[6px] border border-b-0 border-[#C5A059]/55 px-7 pt-9 pb-6 text-[#1F1D1A] sm:px-12 sm:pt-11"
              style={{
                background: 'linear-gradient(180deg, #F6EEDD 0%, #ECDEC2 100%)',
                boxShadow:
                  '0 25px 50px -12px rgba(0,0,0,0.75), inset 0 0 40px rgba(120, 88, 42, 0.16)',
              }}
            >
              {/* Emblem / Crest */}
              <div className="flex flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#C5A059]/70 bg-[#1A472A]/10 shadow-inner">
                  <span
                    className="text-3xl font-bold text-[#1A472A]"
                    style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
                  >
                    P
                  </span>
                </div>
                <h1
                  className="mt-4 text-xl font-bold tracking-[0.14em] text-[#1A472A] sm:text-2xl"
                  style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
                >
                  ProofOfBug
                </h1>
                <p
                  className="mt-1 text-xs uppercase tracking-[0.25em] text-[#6B5432]"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  Verification Guild of Thoughtful Engineering
                </p>
                <div className="mt-4 h-px w-40 bg-gradient-to-r from-transparent via-[#C5A059] to-transparent" />
              </div>

              <div
                className="mt-6 space-y-4 text-[17px] leading-relaxed text-[#1F1D1A]"
                style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
              >
                <p>Dear {recipientName},</p>
                <p>
                  We are pleased to invite you into <strong>ProofOfBug</strong> — a quiet chamber
                  where code is never merged on blind faith, and every fault becomes an opportunity
                  for true mastery.
                </p>
              </div>
            </motion.div>

            {/* Hinged Bottom Section */}
            <motion.div
              initial={{ rotateX: 68, opacity: 0.2 }}
              animate={{ rotateX: 0, opacity: 1 }}
              transition={{ ...SPRING_PAPER, delay: 0.16 }}
              className="origin-top rounded-b-[6px] border border-t border-[#C5A059]/55 px-7 pt-6 pb-9 text-[#1F1D1A] sm:px-12 sm:pb-11"
              style={{
                borderTopColor: 'rgba(139, 98, 44, 0.28)',
                background: 'linear-gradient(180deg, #EBDCBF 0%, #DFCCA9 100%)',
                boxShadow:
                  '0 25px 50px -12px rgba(0,0,0,0.75), inset 0 0 40px rgba(120, 88, 42, 0.2)',
              }}
            >
              <div
                className="space-y-4 text-[17px] leading-relaxed text-[#1F1D1A]"
                style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
              >
                <p>
                  Bring any script, module, or file — in whichever language you write. Each flaw
                  will be examined through calm, escalating inquiry until the root cause is yours
                  to defend and verify.
                </p>

                {/* Collapsible Parchment Tab */}
                <div className="mt-4 overflow-hidden rounded-[4px] border border-[#8B622C]/30 bg-[#F4EBD9]/55">
                  <button
                    type="button"
                    onClick={() => setSuppliesOpen((v) => !v)}
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm font-semibold tracking-wide text-[#1A472A] transition hover:bg-[#1A472A]/5"
                  >
                    <span>Required Preparation &amp; What Lies Inside</span>
                    {suppliesOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                  <AnimatePresence initial={false}>
                    {suppliesOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden border-t border-[#8B622C]/20"
                      >
                        <ul className="space-y-1.5 px-5 py-3 text-[15px] text-[#2F2A22]">
                          <li>• One source file or pasted snippet — language auto-detected.</li>
                          <li>• Honest self-rating on only the faulty error topic(s).</li>
                          <li>• Adaptive reasoning until each code choice is earned.</li>
                          <li>• Ephemeral memory — cleared automatically when you depart.</li>
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="pt-2">
                  <p className="text-base text-[#3B3328]">Yours in deliberate craft,</p>
                  <p
                    className="mt-1 text-3xl text-[#1A472A]"
                    style={{ fontFamily: "'Pinyon Script', cursive" }}
                  >
                    The ProofOfBug Reviewer
                  </p>
                </div>
              </div>

              {/* Glowing Accept Invitation CTA + Golden Sparks */}
              <div className="relative mt-8 flex justify-center">
                {sparking &&
                  sparks.map((s) => (
                    <motion.span
                      key={s.id}
                      className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full bg-[#F6D57E]"
                      style={{ boxShadow: '0 0 10px rgba(246, 213, 126, 0.9)' }}
                      initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                      animate={{ x: s.x, y: s.y, scale: 0, opacity: 0 }}
                      transition={{ duration: 0.65, ease: 'easeOut' }}
                    />
                  ))}
                <button
                  type="button"
                  onClick={handleAcceptInvitation}
                  className="inline-flex items-center gap-2 rounded-full border border-[#C5A059] bg-[#1A472A] px-8 py-3 text-sm font-semibold tracking-wider text-[#F4EBD9] shadow-[0_0_28px_rgba(197,160,89,0.32)] transition hover:bg-[#225A35] hover:shadow-[0_0_38px_rgba(197,160,89,0.52)]"
                  style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
                >
                  <Sparkles className="h-4 w-4 text-[#E9C982]" />
                  <span>Accept Invitation</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Customize Recipient Modal */}
      <AnimatePresence>
        {customModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => setCustomModalOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.92, y: 12, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.94, y: 8, opacity: 0 }}
              transition={SPRING_PAPER}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-xl border border-[#C5A059]/45 bg-[#141720] p-6 text-[#F4EBD9] shadow-2xl"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              <div className="flex items-center justify-between">
                <h2
                  className="text-lg font-bold tracking-wide text-[#E9C982]"
                  style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
                >
                  Address the Envelope
                </h2>
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(false)}
                  className="rounded-lg p-1 text-[#C5A059]/70 transition hover:bg-white/5 hover:text-[#F4EBD9]"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-widest text-[#C5A059]">
                    Recipient Name
                  </label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    maxLength={48}
                    className="w-full rounded-lg border border-[#C5A059]/30 bg-[#0B0D13] px-3 py-2 text-base text-[#F4EBD9] focus:border-[#C5A059] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-widest text-[#C5A059]">
                    Envelope Address
                  </label>
                  <textarea
                    rows={3}
                    value={recipientAddress}
                    onChange={(e) => setRecipientAddress(e.target.value)}
                    maxLength={140}
                    className="w-full rounded-lg border border-[#C5A059]/30 bg-[#0B0D13] px-3 py-2 text-base text-[#F4EBD9] focus:border-[#C5A059] focus:outline-none"
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(false)}
                  className="rounded-lg border border-[#C5A059]/60 bg-[#1A472A] px-5 py-2 text-sm font-semibold text-[#F4EBD9] transition hover:bg-[#225A35]"
                >
                  Seal Changes
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

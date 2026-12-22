import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { useMemo, useState } from "react";

export type Stage = "wrapped" | "unwrapping" | "open";
const W = 200;
const H = 300;
const ROWS = 5;
const COLS = 3;

/* ---------- Small shapes ---------- */
const Heart = ({ color }: { color: string }) => <path d="M12 21C5 15 2 11.500 2 7.800A5 5 0 0 1 12 6a5 5 0 0 1 10 1.800C22 11.500 19 15 12 21Z" fill={color} />;
const Sparkle = ({ color }: { color: string }) => <path d="M12 1c1.200 6.500 4.500 9.800 11 11-6.500 1.200-9.800 4.500-11 11-1.200-6.500-4.500-9.800-11-11 6.500-1.200 9.800-4.500 11-11Z" fill={color} />;
const Piece = () => (
  <>
    <rect x="1.500" y="1.500" width="21" height="21" rx="4" fill="#4a2313" />
    <rect x="1.500" y="1.500" width="21" height="18.500" rx="4" fill="#7a4428" />
    <rect x="5" y="4.500" width="14" height="11.500" rx="2.500" fill="#8d5334" />
    <path d="M7 6.800h6" stroke="#c08a66" strokeWidth="1.600" strokeLinecap="round" />
  </>
);

/** Hearts, sparkles and chocolate squares drifting up behind the page. */
export function FloatingTreats() {
  const still = useReducedMotion();
  const treats = useMemo(
    () => Array.from({ length: 26 }, (_, i) => ({
      kind: i % 3, left: (i * 37.7 + 4) % 100, size: 16 + ((i * 7) % 5) * 6, duration: 11 + ((i * 5) % 9), delay: -((i * 3.1) % 18),
      sway: ((i * 13) % 50) - 25, top: (i * 53) % 95,
    })), []);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {treats.map((p, i) => (
        <motion.svg key={i} viewBox="0 0 24 24" width={p.size} height={p.size} className="absolute" style={{ left: `${p.left}%`, top: still ? `${p.top}%` : "100%", opacity: still ? 0.45 : undefined }}
          animate={still ? undefined : { y: ["0vh", "-115vh"], x: [0, p.sway, 0], rotate: [0, p.sway * 5], opacity: [0, 0.75, 0.75, 0] }}
          transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: "linear" }}>
          {p.kind === 0 ? <Heart color={i % 2 ? "#ef8fa3" : "#f6b5c1"} /> : p.kind === 1 ? <Sparkle color="#e9a94b" /> : <Piece />}
        </motion.svg>
      ))}
    </div>
  );
}

/** One quick burst from behind the bar. */
export function Burst() {
  const still = useReducedMotion();
  if (still) return null;
  return (
    <div className="pointer-events-none absolute top-1/2 left-1/2" aria-hidden>
      {Array.from({ length: 28 }, (_, i) => {
        const angle = (i / 28) * Math.PI * 2;
        const reach = 130 + ((i * 29) % 90);
        return (
          <motion.svg key={i} viewBox="0 0 24 24" width={14 + (i % 4) * 5} height={14 + (i % 4) * 5} className="absolute -m-3"
            initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
            animate={{ x: Math.cos(angle) * reach, y: [0, Math.sin(angle) * reach, Math.sin(angle) * reach + 60], scale: [0, 1.2, 0.8], rotate: angle * 160, opacity: [1, 1, 0] }}
            transition={{ duration: 1.7, ease: "easeOut" }}>
            {i % 3 === 0 ? <Heart color="#e86f88" /> : i % 3 === 1 ? <Sparkle color="#f2b84f" /> : <Piece />}
          </motion.svg>
        );
      })}
    </div>
  );
}

/* ---------- The bar ---------- */
// Both halves of the wrapper share this zigzag, so the tear fits together.
const TEAR = Array.from({ length: 11 }, (_, i) => [i * 10, 38 + (i % 2 ? 4 : 0)] as const);
const topClip = `polygon(-10% -10%, 110% -10%, ${[...TEAR].reverse().map(([x, y]) => `${x}% ${y}%`).join(", ")})`;
const bottomClip = `polygon(${TEAR.map(([x, y]) => `${x}% ${y}%`).join(", ")}, 110% 110%, -10% 110%)`;

function Wrapper() {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="size-full">
      <defs>
        <linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f9c9d2" /><stop offset="1" stopColor="#ee9db0" /></linearGradient>
        <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="2.600" fill="#fff" opacity="0.550" /><circle cx="18" cy="18" r="2.600" fill="#fff" opacity="0.550" /></pattern>
      </defs>
      <rect width={W} height={H} rx="14" fill="url(#paper)" />
      <rect width={W} height={H} rx="14" fill="url(#dots)" />
      <path d={`M12 0V${H}M${W - 12} 0V${H}`} stroke="#d97d93" strokeOpacity="0.450" strokeWidth="1.500" />
      <rect x="0" y="66" width={W} height="168" fill="#fff6e9" />
      <path d={`M0 73H${W}M0 227H${W}`} stroke="#c98b5f" strokeWidth="1.600" strokeDasharray="5 5" />
      <motion.g animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 3.4, times: [0, 0.92, 0.96, 1], repeat: Infinity }} style={{ transformOrigin: "100px 122px" }}>
        <circle cx="78" cy="122" r="7.500" fill="#4a2313" /><circle cx="122" cy="122" r="7.500" fill="#4a2313" />
        <circle cx="80.500" cy="119.500" r="2.400" fill="#fff" /><circle cx="124.500" cy="119.500" r="2.400" fill="#fff" />
      </motion.g>
      <circle cx="62" cy="138" r="8" fill="#f6a9b8" /><circle cx="138" cy="138" r="8" fill="#f6a9b8" />
      <path d="M88 136q12 13 24 0" fill="none" stroke="#4a2313" strokeWidth="4" strokeLinecap="round" />
      <text x="100" y="186" textAnchor="middle" fontSize="23" fontWeight="800" fill="#5b2e1a">Thank You</text>
      <text x="100" y="209" textAnchor="middle" fontSize="13" fontWeight="600" fill="#93573a">HumanVoice</text>
    </svg>
  );
}

export function ChocolateBar({ stage, biteLabel, onEaten }: { stage: Stage; biteLabel: string; onEaten: () => void }) {
  const still = useReducedMotion();
  const [eaten, setEaten] = useState<number[]>([]);
  const open = stage !== "wrapped";
  const t = (duration: number, delay = 0) => (still ? { duration: 0 } : { duration, delay, ease: [0.3, 0.1, 0.2, 1] as const });
  const bite = (i: number) => {
    const next = [...eaten, i];
    setEaten(next);
    if (next.length === ROWS * COLS) onEaten();
  };
  const hover: Variants = {
    wrapped: { rotate: [-3, 3, -3], y: [0, -8, 0], transition: { duration: 4, repeat: Infinity, ease: "easeInOut" } },
    unwrapping: { rotate: [0, -5, 5, -4, 3, 0], y: 0, transition: { duration: 0.6 } },
    open: { rotate: 0, y: 0 },
  };
  return (
    <motion.div className="relative" style={{ width: W, height: H }} variants={hover} animate={still ? "open" : stage} initial={false}>
      {/* Chocolate */}
      <div className="absolute inset-[7px] grid grid-cols-3 overflow-visible rounded-xl">
        {Array.from({ length: ROWS * COLS }, (_, i) => (
          <div key={i} className="relative">
            <AnimatePresence>
              {!eaten.includes(i) && (
                <motion.button type="button" aria-label={`${biteLabel} ${i + 1}`} disabled={stage !== "open"} tabIndex={stage === "open" ? 0 : -1} onClick={() => bite(i)}
                  whileHover={{ y: -3 }} exit={{ scale: 0, rotate: 50, opacity: 0 }}
                  className="absolute inset-0 !cursor-pointer rounded-[7px] border border-[#4a2313] bg-[#7a4428] shadow-[inset_0_-6px_0_#5c3019,inset_0_2px_0_#a8704e]">
                  <span className="absolute inset-x-[18%] top-[18%] bottom-[28%] rounded-md bg-[#8d5334] shadow-[inset_0_2px_3px_#6b3a21]" />
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
      {/* Foil: left and right leaves fold open like doors, then drop away */}
      {[0, 1].map((side) => (
        <motion.div key={side} aria-hidden className="pointer-events-none absolute inset-y-[3px] w-[calc(50%-2px)]"
          style={{ [side ? "right" : "left"]: 3, transformOrigin: side ? "right" : "left", transformPerspective: 700, borderRadius: side ? "0 12px 12px 0" : "12px 0 0 12px", background: "repeating-linear-gradient(115deg,#fff7df 0 7px,#eacb86 7px 15px,#fbe8b9 15px 24px,#d8b066 24px 29px)" }}
          initial={false}
          animate={open ? { rotateY: side ? 150 : -150, x: side ? 60 : -60, y: 70, opacity: [1, 1, 0] } : { rotateY: 0, x: 0, y: 0, opacity: 1 }}
          transition={t(0.95, 1)} />
      ))}
      {/* Paper: torn along a zigzag */}
      <motion.div aria-hidden className="pointer-events-none absolute inset-0 drop-shadow-lg" style={{ clipPath: topClip }} initial={false}
        animate={open ? { y: [0, -14, -230], x: [0, 4, 110], rotate: [0, 3, 48], opacity: [1, 1, 0] } : { y: 0, x: 0, rotate: 0, opacity: 1 }} transition={t(1, 0.35)}><Wrapper /></motion.div>
      <motion.div aria-hidden className="pointer-events-none absolute inset-0 drop-shadow-lg" style={{ clipPath: bottomClip }} initial={false}
        animate={open ? { y: [0, 10, 230], x: [0, -4, -70], rotate: [0, -2, -34], opacity: [1, 1, 0] } : { y: 0, x: 0, rotate: 0, opacity: 1 }} transition={t(1, 0.6)}><Wrapper /></motion.div>
    </motion.div>
  );
}

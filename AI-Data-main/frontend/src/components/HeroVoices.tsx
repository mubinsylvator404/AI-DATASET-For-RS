import { motion, useReducedMotion } from "framer-motion";

const BARS = [18, 34, 58, 40, 72, 96, 60, 82, 46, 64, 30, 50, 24];

/** Two people, two scripts, one conversation: the study in one picture. */
export function HeroVoices() {
  const still = useReducedMotion();
  const wave = (offset: number, color: string) => (
    <div className="flex h-14 items-center gap-1.5" aria-hidden>
      {BARS.map((h, i) => (
        <motion.span key={i} className="w-1.5 rounded-full" style={{ background: color, height: `${h}%` }}
          animate={still ? undefined : { scaleY: [1, 0.45, 1.05, 0.7, 1] }}
          transition={{ duration: 2.6, repeat: Infinity, delay: offset + i * 0.12, ease: "easeInOut" }} />
      ))}
    </div>
  );
  return (
    <div className="relative mx-auto w-full max-w-md py-4">
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
        className="mr-10 rounded-3xl rounded-bl-md bg-white p-6 text-[#12183a] shadow-2xl">
        {wave(0, "#2c37a3")}
        <p lang="bn" className="mt-3 text-2xl font-semibold">আপনার কথা, আপনার ভাষায়</p>
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.25 }}
        className="mt-5 ml-10 rounded-3xl rounded-br-md bg-[#c9c1ff] p-6 text-[#12183a] shadow-2xl">
        {wave(0.9, "#12183a")}
        <p lang="en" className="mt-3 text-2xl font-semibold">Your words, your way</p>
      </motion.div>
    </div>
  );
}

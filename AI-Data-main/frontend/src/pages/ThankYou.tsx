import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Copy, Heart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router";
import { Burst, ChocolateBar, FloatingTreats, type Stage } from "../components/Chocolate";
import { Button, Loading, Notice } from "../components/ui";
import { useApi } from "../hooks/useApi";
import type { Current } from "../types";
import { useLang } from "../utils/i18n";

const UNWRAP_MS = 2100;

export function ThankYou() {
  const { t } = useLang();
  const still = useReducedMotion();
  const { data, error, reload } = useApi<Current>("/participants/current");
  const [stage, setStage] = useState<Stage>("wrapped");
  const [eaten, setEaten] = useState(false);
  const [copied, setCopied] = useState(false);
  const message = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (stage !== "unwrapping") return;
    const id = setTimeout(() => setStage("open"), still ? 0 : UNWRAP_MS);
    return () => clearTimeout(id);
  }, [stage, still]);
  useEffect(() => {
    if (stage === "open") message.current?.focus({ preventScroll: true });
  }, [stage]);

  if (error) return <div className="mx-auto max-w-lg px-4 py-16"><Notice>{error}<Button className="mt-3" onClick={reload}>{t.retry}</Button></Notice></div>;
  if (!data) return <Loading />;
  // The server decides. Without a completed submission there is no reward, whatever the address bar says.
  if (data.session?.status !== "completed") return <Navigate to={data.session ? "/survey" : "/"} replace />;

  const reference = data.session.submissionReference!;
  const copy = () => void navigator.clipboard.writeText(reference).then(() => setCopied(true)).catch(() => {});
  const cocoaButton = "inline-flex min-h-13 items-center justify-center rounded-full bg-[#6b3820] px-8 py-3 text-lg font-bold text-[#fff4e3] shadow-[0_5px_0_#42200f] transition hover:bg-[#7a4428] active:translate-y-1 active:shadow-[0_1px_0_#42200f] disabled:opacity-70 focus-visible:outline-[#b23a5a]";

  return (
    <div className="relative isolate mx-3 mb-6 flex min-h-[calc(100dvh-6rem)] flex-col items-center justify-center overflow-hidden rounded-[2rem] bg-[radial-gradient(circle_at_50%_30%,#fffaf0_0%,#fdeedd_45%,#f8d5d8_100%)] px-5 py-10 text-center text-[#4a2313]">
      <FloatingTreats />
      <div className="relative flex w-full max-w-xl flex-col items-center">
        <motion.div initial={{ opacity: 0, y: still ? 0 : -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          {stage === "open"
            ? <p className="font-semibold text-[#93402f]">{t.contributed}</p>
            : <><h1 className="text-3xl font-extrabold sm:text-4xl">{t.contributed}</h1><p className="mt-2 text-lg">{t.giftReady}</p></>}
        </motion.div>

        <motion.div className="relative my-8" initial={{ scale: still ? 1 : 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 140, damping: 13, delay: still ? 0 : 0.25 }}>
          <Burst key={stage === "open" ? "open" : "arrive"} />
          <ChocolateBar stage={stage} biteLabel={t.bite} onEaten={() => setEaten(true)} />
        </motion.div>

        {stage !== "open" && (
          <motion.button type="button" className={cocoaButton} disabled={stage === "unwrapping"} onClick={() => setStage("unwrapping")} whileHover={{ scale: still ? 1 : 1.04 }}>
            {stage === "unwrapping" ? t.unwrapping : t.unwrap}
          </motion.button>
        )}

        <AnimatePresence>
          {stage === "open" && (
            <motion.div initial="hidden" animate="shown" variants={{ shown: { transition: { staggerChildren: still ? 0 : 0.18 } } }} className="w-full rounded-3xl bg-[#fffaf0]/90 px-4 py-6 sm:px-8">
              {(() => {
                const line = { hidden: { opacity: 0, y: still ? 0 : 18 }, shown: { opacity: 1, y: 0 } };
                return (
                  <>
                    <motion.p variants={line} className="mb-5 text-sm font-medium">{eaten ? t.eaten : t.nibble}</motion.p>
                    <motion.h1 variants={line} ref={message} tabIndex={-1} className="text-4xl font-extrabold outline-none sm:text-5xl">{t.yay}</motion.h1>
                    {t.thanks.map((text) => <motion.p key={text} variants={line} className="mt-3 text-lg">{text}</motion.p>)}
                    <motion.p variants={line} className="mt-7 flex items-center justify-center gap-2.5 text-2xl font-extrabold text-[#b23a5a] sm:text-3xl">
                      <Heart className="size-7 fill-current" aria-hidden />{t.difference}<Heart className="size-7 fill-current" aria-hidden />
                    </motion.p>
                    <motion.div variants={line} className="mt-7"><Link to="/" className={cocoaButton}>{t.backHome}</Link></motion.div>
                    <motion.p variants={line} className="mt-5 text-sm">{t.virtualNote}</motion.p>
                  </>
                );
              })()}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl bg-white/75 px-5 py-2.5 text-[15px]">
          <span>{t.reference}</span><strong className="font-mono text-base tracking-wide select-all">{reference}</strong>
          <button type="button" onClick={copy} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 font-semibold text-[#93402f] hover:bg-[#fbe3e3]">
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}{copied ? t.copied : t.copy}
          </button>
        </div>
      </div>
    </div>
  );
}

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { SaveIndicator } from "../components/SaveIndicator";
import { Button, Card, LanguageBadge, cx } from "../components/ui";
import { useSurvey } from "../hooks/useSurvey";
import { fill, useLang } from "../utils/i18n";
import { countWords, isAnswered } from "../utils/text";

const MAX_LENGTH = 5000;

export function Survey() {
  const { t, n } = useLang();
  const navigate = useNavigate();
  const still = useReducedMotion();
  const { questions, answers, answeredCount, saveState, setAnswer, addSecond, flush } = useSurvey();
  const [params, setParams] = useSearchParams();
  const total = questions.length;

  // Without a number in the address, open the first question that still needs an answer.
  const firstOpen = questions.findIndex((q) => !isAnswered(answers[q.questionId]!.text));
  const asked = Number(params.get("q"));
  const index = asked >= 1 && asked <= total ? asked - 1 : Math.max(0, firstOpen);
  useEffect(() => {
    if (String(index + 1) !== params.get("q")) setParams({ q: String(index + 1) }, { replace: true });
  }, [index, params, setParams]);

  const question = questions[index]!;
  const text = answers[question.questionId]!.text;
  const words = countWords(text);
  const last = index === total - 1;
  const box = useRef<HTMLTextAreaElement>(null);
  const direction = useRef(1);
  const [milestone, setMilestone] = useState<number | null>(null);
  const celebrated = useRef(Math.floor(answeredCount / 5));

  // Counts time only while the page is visible.
  useEffect(() => {
    const id = setInterval(() => document.visibilityState === "visible" && addSecond(question.questionId), 1000);
    return () => clearInterval(id);
  }, [question.questionId, addSecond]);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, [question.questionId]);
  useEffect(() => {
    if (milestone === null) return;
    const id = setTimeout(() => setMilestone(null), 4500);
    return () => clearTimeout(id);
  }, [milestone]);

  const go = (to: number) => {
    void flush();
    const step = Math.floor(answeredCount / 5);
    if (step > celebrated.current && answeredCount < total) {
      celebrated.current = step;
      setMilestone(Math.round(((step * 5) / total) * 100));
    }
    if (to >= total) return void navigate("/review");
    direction.current = to > index ? 1 : -1;
    setParams({ q: String(to + 1) });
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pb-10">
      <div className="sticky top-0 z-10 -mx-4 bg-bg px-4 pt-2 pb-3">
        <div className="mb-2 flex items-center justify-between text-sm font-semibold">
          <span>{fill(t.questionOf, { n: n(index + 1).padStart(2, n(0)), total: n(total) })}</span>
          <span className="text-muted">{fill(t.progress, { n: n(answeredCount), total: n(total) })}</span>
        </div>
        <div role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answeredCount} aria-label={fill(t.progress, { n: n(answeredCount), total: n(total) })} className="h-2.5 overflow-hidden rounded-full bg-sunken">
          <motion.div className="h-full rounded-full bg-[linear-gradient(90deg,var(--accent),var(--lilac))]" initial={false} animate={{ width: `${(answeredCount / total) * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 22 }} />
        </div>
      </div>

      <div aria-live="polite">
        <AnimatePresence>
          {milestone !== null && (
            <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <span className="mt-1 mb-2 flex items-center gap-2 rounded-xl bg-good-tint px-4 py-3 font-semibold text-good"><Sparkles className="size-5" aria-hidden />{fill(t.milestone, { p: n(milestone) })}</span>
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <div className="overflow-x-clip">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={question.questionId}
            initial={{ opacity: 0, x: still ? 0 : 36 * direction.current }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: still ? 0 : -36 * direction.current }}
            transition={{ duration: 0.2, ease: "easeOut" }}>
            <Card className="mt-2 p-5 sm:p-8">
              <LanguageBadge language={question.language} />
              <h1 id="question" lang={question.language} className="mt-4 text-[1.4rem] font-semibold sm:text-[1.7rem]">{question.questionText}</h1>
              <textarea
                ref={box} aria-labelledby="question" aria-describedby="hint" lang={question.language} value={text} maxLength={MAX_LENGTH} rows={6}
                placeholder={t.placeholder}
                onChange={(e) => setAnswer(question.questionId, e.target.value)}
                onBlur={() => void flush()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    go(index + 1);
                  }
                }}
                className="mt-5 block w-full resize-y rounded-2xl border-2 border-line bg-bg p-4 text-lg leading-relaxed placeholder:text-muted focus:border-accent focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
                <p id="hint" className="text-sm text-muted">
                  <strong className="text-ink">{words === 1 ? t.word : fill(t.words, { n: n(words) })}</strong>{" · "}
                  {text.length >= MAX_LENGTH ? t.tooLong : t.recommended}
                </p>
                <SaveIndicator state={saveState.kind === "saved" && !text ? { kind: "idle" } : saveState} />
              </div>
            </Card>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Button look="secondary" disabled={index === 0} onClick={() => go(index - 1)}><ArrowLeft className="size-4" aria-hidden />{t.previous}</Button>
        <Button onClick={() => go(index + 1)} className="px-8">{last ? t.review : t.next}<ArrowRight className="size-4" aria-hidden /></Button>
      </div>
      <p className="mt-3 hidden text-right text-sm text-muted sm:block">{t.shortcut}</p>

      <nav className="mt-8 flex flex-wrap justify-center gap-1.5">
        {questions.map((q, i) => {
          const done = isAnswered(answers[q.questionId]!.text);
          return (
            <button key={q.questionId} type="button" onClick={() => go(i)} aria-current={i === index ? "step" : undefined}
              aria-label={`${fill(t.goTo, { n: n(i + 1) })}, ${done ? t.answered : t.notAnswered}`}
              className={cx("size-10 rounded-lg text-sm font-semibold transition", done ? "bg-tint text-primary" : "bg-sunken text-muted", i === index && "ring-2 ring-accent")}>
              {n(i + 1)}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

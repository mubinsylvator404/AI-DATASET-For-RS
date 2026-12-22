import { Pencil, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SaveIndicator } from "../components/SaveIndicator";
import { Button, ButtonLink, Card, LanguageBadge, Notice } from "../components/ui";
import { useSurvey } from "../hooks/useSurvey";
import { ApiError, messageOf } from "../services/api";
import { fill, useLang } from "../utils/i18n";
import { isAnswered } from "../utils/text";

export function Review() {
  const { t, n } = useLang();
  const { questions, answers, answeredCount, saveState, submit } = useSurvey();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);
  useEffect(() => { window.scrollTo({ top: 0 }); }, []);
  const missing = questions.filter((q) => !isAnswered(answers[q.questionId]!.text));

  const send = async () => {
    // The ref blocks a second click even before React redraws the button. The server also accepts only one submission.
    if (locked.current) return;
    locked.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await submit();
    } catch (e) {
      setError(fill(t.submitFailed, { m: e instanceof ApiError && e.code === "UNSAVED" ? "" : messageOf(e) }));
      locked.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="text-3xl font-bold">{t.reviewTitle}</h1>
      <p className="mt-2 text-muted">{t.reviewText}</p>
      <div className="mt-2"><SaveIndicator state={saveState} /></div>
      <ol className="mt-4 space-y-3">
        {questions.map((q, i) => {
          const text = answers[q.questionId]!.text;
          return (
            <Card key={q.questionId} className="p-5">
              <li className="list-none">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5"><span className="font-bold text-muted">{n(i + 1)}</span><LanguageBadge language={q.language} /></div>
                  <ButtonLink to={`/survey?q=${i + 1}`} look="ghost" className="-mt-1.5 -mr-2 !px-3" aria-label={`${t.edit}: ${n(i + 1)}`}><Pencil className="size-4" aria-hidden />{t.edit}</ButtonLink>
                </div>
                <h2 lang={q.language} className="mt-1 font-semibold">{q.questionText}</h2>
                {isAnswered(text)
                  ? <p lang={q.language} className="mt-2 break-words whitespace-pre-wrap text-muted">{text}</p>
                  : <p className="mt-2 font-semibold text-warn">{t.noAnswer}</p>}
              </li>
            </Card>
          );
        })}
      </ol>
      <div className="sticky bottom-0 -mx-4 mt-6 border-t border-line bg-bg px-4 py-4">
        {error && <Notice className="mb-3">{error}</Notice>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {missing.length ? (
            <p className="font-semibold text-warn">
              {missing.length === 1 ? t.missingOne : fill(t.missing, { n: n(missing.length) })}{" "}
              <ButtonLink to={`/survey?q=${missing[0]!.number}`} look="ghost" className="!px-2">{t.firstMissing}</ButtonLink>
            </p>
          ) : <p className="font-semibold text-good">{fill(t.progress, { n: n(answeredCount), total: n(questions.length) })}</p>}
          <Button onClick={send} busy={submitting} disabled={missing.length > 0} className="px-8">
            {submitting ? t.submitting : <>{t.submit}<Send className="size-4" aria-hidden /></>}
          </Button>
        </div>
      </div>
    </div>
  );
}

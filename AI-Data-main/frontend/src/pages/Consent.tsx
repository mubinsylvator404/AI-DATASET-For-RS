import { Check } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Button, ButtonLink, Card, Notice } from "../components/ui";
import { useApi } from "../hooks/useApi";
import type { StudyInfo } from "../types";
import { setFlow } from "../utils/flow";
import { fill, useLang } from "../utils/i18n";

export function Consent() {
  const { t, n } = useLang();
  const navigate = useNavigate();
  const study = useApi<StudyInfo>("/study").data;
  const [agreed, setAgreed] = useState(false);
  const [asked, setAsked] = useState(false);
  const next = () => {
    if (!agreed) return setAsked(true);
    setFlow({ consent: true });
    navigate("/about-you");
  };
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <p className="text-sm font-semibold text-muted">{fill(t.step, { n: n(1) })}</p>
      <h1 className="mt-1 text-3xl font-bold">{t.consentTitle}</h1>
      <Card className="mt-6 p-6">
        <ul className="space-y-4 text-[17px]">
          {t.consent.map((line) => (
            <li key={line} className="flex gap-3"><Check className="mt-1 size-5 shrink-0 text-good" aria-hidden />{fill(line, { n: n(study?.questionsPerSession ?? 20) })}</li>
          ))}
        </ul>
        <Link to="/privacy" className="mt-5 inline-block font-semibold text-primary underline underline-offset-4">{t.privacyLink}</Link>
      </Card>
      <label className="mt-5 flex cursor-pointer items-start gap-3.5 rounded-2xl border-2 border-line bg-surface p-5 text-[17px] font-semibold has-checked:border-primary has-checked:bg-tint">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-[var(--primary)]" />
        {t.consentBox}
      </label>
      {asked && !agreed && <Notice className="mt-4">{t.consentNeeded}</Notice>}
      <div className="mt-6 flex justify-between gap-3">
        <ButtonLink to="/" look="secondary">{t.back}</ButtonLink>
        <Button onClick={next} className="px-8">{t.next}</Button>
      </div>
    </div>
  );
}

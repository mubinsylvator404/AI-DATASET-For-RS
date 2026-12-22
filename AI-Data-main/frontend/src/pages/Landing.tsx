import { ArrowRight, Clock, Languages, ListChecks, ShieldCheck, UserRoundX } from "lucide-react";
import { useNavigate } from "react-router";
import { HeroVoices } from "../components/HeroVoices";
import { Button, ButtonLink, Card } from "../components/ui";
import { useApi } from "../hooks/useApi";
import type { Current, StudyInfo } from "../types";
import { fill, useLang } from "../utils/i18n";
import { setFlow } from "../utils/flow";

export function Landing() {
  const { t, n } = useLang();
  const navigate = useNavigate();
  const study = useApi<StudyInfo>("/study").data;
  const session = useApi<Current>("/participants/current").data?.session;
  const count = study?.questionsPerSession ?? 20;
  const unfinished = session && session.status !== "completed" ? session : null;

  const startNew = () => {
    if (!window.confirm(t.startNewConfirm)) return;
    setFlow({ startFresh: true });
    navigate("/consent");
  };
  const facts = [
    { icon: ListChecks, text: fill(t.factQuestions, { n: n(count) }) },
    { icon: Clock, text: fill(t.factTime, { n: n(count) }) },
    { icon: Languages, text: t.factLanguages },
    { icon: UserRoundX, text: t.factAccount },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
      <section className="grid items-center gap-8 overflow-hidden rounded-[2rem] bg-[linear-gradient(135deg,#151c52_0%,#2c37a3_55%,#5a4fd0_100%)] px-6 py-10 text-white sm:px-12 sm:py-14 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t.welcome}</h1>
          <p className="mt-3 text-lg font-medium text-[#d5d0ff]">{t.tagline}</p>
          <div className="mt-6 max-w-xl space-y-3 text-[17px] text-white/90">
            <p>{t.intro1}</p><p>{t.intro2}</p><p>{t.intro3}</p>
          </div>
          {!unfinished && (
            <ButtonLink to="/consent" onClick={() => setFlow({ startFresh: false })} className="mt-8 !bg-white px-7 py-3.5 text-lg !text-[#1d2670] hover:!bg-[#eceaff]">
              {t.start}<ArrowRight className="size-5" aria-hidden />
            </ButtonLink>
          )}
        </div>
        <div className="hidden lg:block"><HeroVoices /></div>
      </section>

      {unfinished && (
        <Card className="relative mx-auto -mt-6 max-w-2xl p-6 text-center">
          <h2 className="text-xl font-bold">{t.continueTitle}</h2>
          <p className="mt-1 text-muted">{fill(t.continueText, { done: n(unfinished.completedQuestions), total: n(unfinished.totalQuestions) })}</p>
          <ButtonLink to="/survey" className="mt-5 px-8">{t.continue}<ArrowRight className="size-5" aria-hidden /></ButtonLink>
          <div className="mt-2"><Button look="ghost" onClick={startNew}>{t.startNew}</Button></div>
        </Card>
      )}

      <ul className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {facts.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3 rounded-2xl bg-sunken px-4 py-4 font-semibold">
            <Icon className="size-6 shrink-0 text-accent" aria-hidden />{text}
          </li>
        ))}
      </ul>

      <div className="mt-14 grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="text-2xl font-bold">{t.howTitle}</h2>
          <ol className="mt-6 space-y-6">
            {[[t.how1, t.how1d], [t.how2, t.how2d], [t.how3, t.how3d]].map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tint text-lg font-bold text-primary">{n(i + 1)}</span>
                <div><h3 className="text-lg font-semibold">{title}</h3><p className="text-muted">{text}</p></div>
              </li>
            ))}
          </ol>
        </section>
        <Card className="self-start p-6">
          <ShieldCheck className="size-8 text-good" aria-hidden />
          <h2 className="mt-3 text-xl font-bold">{t.privacyTitle}</h2>
          <p className="mt-2 text-muted">{t.privacyShort}</p>
          <ButtonLink to="/privacy" look="secondary" className="mt-4">{t.privacyLink}</ButtonLink>
        </Card>
      </div>
    </div>
  );
}

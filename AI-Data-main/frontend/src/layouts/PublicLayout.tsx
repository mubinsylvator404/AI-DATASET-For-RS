import { Outlet } from "react-router";
import { LanguageSwitch, Loading, Logo, Notice, Button, ThemeButton } from "../components/ui";
import { SurveyProvider } from "../hooks/useSurvey";
import { useLang } from "../utils/i18n";

export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Logo />
        <div className="flex items-center gap-1"><LanguageSwitch /><ThemeButton /></div>
      </header>
      <main className="flex-1"><Outlet /></main>
    </div>
  );
}

/** Shares one set of answers between the question and review pages. */
export function SurveyLayout() {
  const { t } = useLang();
  return (
    <SurveyProvider
      fallback={(error, retry) =>
        error ? (
          <div className="mx-auto max-w-lg px-4 py-16">
            <Notice><p className="font-semibold">{t.loadFailed}</p><p>{error}</p><Button className="mt-3" onClick={retry}>{t.retry}</Button></Notice>
          </div>
        ) : <Loading label={t.preparing} />
      }
    >
      <Outlet />
    </SurveyProvider>
  );
}

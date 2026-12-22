import { ButtonLink, Card } from "../components/ui";
import { useApi } from "../hooks/useApi";
import type { Current, StudyInfo } from "../types";
import { fill, useLang } from "../utils/i18n";

export function Privacy() {
  const { t } = useLang();
  const study = useApi<StudyInfo>("/study").data;
  const code = useApi<Current>("/participants/current").data?.participantCode;
  const items = [...t.privacy, [t.retentionTitle, study?.retentionPolicy || t.retentionDefault], [t.contactTitle, study?.contactDetails || t.contactDefault]];
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-3xl font-bold">{t.privacyPageTitle}</h1>
      <Card className="mt-6 divide-y divide-line px-6">
        {items.map(([title, text]) => (
          <section key={title} className="py-5"><h2 className="text-lg font-semibold">{title}</h2><p className="mt-1 whitespace-pre-line text-muted">{text}</p></section>
        ))}
      </Card>
      {code && <p className="mt-4 font-semibold">{fill(t.yourCode, { c: code })}</p>}
      <ButtonLink to="/" look="secondary" className="mt-6">{t.home}</ButtonLink>
    </div>
  );
}

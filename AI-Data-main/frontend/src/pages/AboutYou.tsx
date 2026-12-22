import { useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useNavigate } from "react-router";
import { Button, ButtonLink, Card, Field, Notice, cx, inputClass } from "../components/ui";
import { api, messageOf } from "../services/api";
import type { Lang } from "../types";
import { clearFlow, getFlow } from "../utils/flow";
import { fill, useLang } from "../utils/i18n";

const AGES = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
interface Form { preferredLanguage: Lang; ageRange: string; educationLevel: string }

export function AboutYou() {
  const { t, n, lang, setLang } = useLang();
  const navigate = useNavigate();
  const [flow] = useState(getFlow);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Form>({ defaultValues: { preferredLanguage: lang, ageRange: "", educationLevel: "" } });
  if (!flow.consent) return <Navigate to="/consent" replace />;

  const begin = handleSubmit(async (values) => {
    setError(null);
    try {
      await api("/participants/start", {
        body: {
          consentGiven: true, preferredLanguage: values.preferredLanguage, startFresh: getFlow().startFresh,
          ageRange: values.ageRange || null, educationLevel: values.educationLevel || null,
        },
      });
      await api("/sessions/create", { method: "POST" });
      clearFlow();
      navigate("/survey", { replace: true });
    } catch (e) {
      setError(messageOf(e));
    }
  });
  const optional = <span className="font-normal text-muted">({t.optional})</span>;

  return (
    <form onSubmit={begin} className="mx-auto max-w-2xl px-4 py-8">
      <p className="text-sm font-semibold text-muted">{fill(t.step, { n: n(2) })}</p>
      <h1 className="mt-1 text-3xl font-bold">{t.infoTitle}</h1>
      <p className="mt-2 text-muted">{t.infoText}</p>
      <Card className="mt-6 space-y-6 p-6">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t.prefLang}</legend>
          <div className="grid grid-cols-2 gap-3">
            {(["bn", "en"] as const).map((l) => (
              <label key={l} lang={l} className={cx("flex min-h-14 cursor-pointer items-center justify-center gap-2.5 rounded-xl border-2 border-line text-lg font-semibold has-checked:border-primary has-checked:bg-tint")}>
                <input type="radio" value={l} {...register("preferredLanguage", { onChange: () => setLang(l) })} className="size-4 accent-[var(--primary)]" />
                {l === "bn" ? "বাংলা" : "English"}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={<>{t.age} {optional}</>}>
          <select {...register("ageRange")} className={inputClass}>
            <option value="">{t.preferNot}</option>
            {AGES.map((a) => <option key={a}>{a}</option>)}
          </select>
        </Field>
        <Field label={<>{t.education} {optional}</>}>
          <select {...register("educationLevel")} className={inputClass}>
            <option value="">{t.preferNot}</option>
            {Object.entries(t.edu).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <p className="text-sm text-muted">{t.codeNote}</p>
      </Card>
      {error && <Notice className="mt-4">{error}</Notice>}
      <div className="mt-6 flex justify-between gap-3">
        <ButtonLink to="/consent" look="secondary">{t.back}</ButtonLink>
        <Button type="submit" busy={formState.isSubmitting} className="px-8">{formState.isSubmitting ? t.preparing : t.begin}</Button>
      </div>
    </form>
  );
}

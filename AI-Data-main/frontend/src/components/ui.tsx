import { AlertCircle, LoaderCircle, Moon, Sun } from "lucide-react";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { Link } from "react-router";
import { useTheme } from "../hooks/useTheme";
import { useLang } from "../utils/i18n";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-[15px] font-semibold transition active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100";
const styles = {
  primary: "bg-primary text-on-primary shadow-card hover:bg-primary-hover",
  secondary: "border border-line bg-surface text-ink hover:bg-sunken",
  ghost: "text-primary hover:bg-tint",
  danger: "border border-line bg-surface text-bad hover:bg-bad-tint",
};
export type ButtonStyle = keyof typeof styles;

export function Button({ look = "primary", busy, className, children, disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: ButtonStyle; busy?: boolean }) {
  return (
    <button type="button" {...props} disabled={disabled || busy} className={cx(base, styles[look], className)}>
      {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
export function ButtonLink({ look = "primary", className, ...props }: ComponentProps<typeof Link> & { look?: ButtonStyle }) {
  return <Link {...props} className={cx(base, styles[look], className)} />;
}

export const Card = ({ className, ...props }: ComponentProps<"section">) => (
  <section {...props} className={cx("rounded-2xl border border-line bg-surface shadow-card", className)} />
);

export const inputClass = "min-h-11 w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-[15px] text-ink placeholder:text-muted focus:border-accent";

export function Field({ label, hint, children, className }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-sm text-muted">{hint}</span>}
    </label>
  );
}

const tones = { info: "bg-tint text-ink", good: "bg-good-tint text-good", warn: "bg-warn-tint text-warn", bad: "bg-bad-tint text-bad" };
export function Notice({ tone = "bad", children, className }: { tone?: keyof typeof tones; children: ReactNode; className?: string }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cx("flex items-start gap-2.5 rounded-xl px-4 py-3 text-[15px]", tones[tone], className)}>
      {tone === "bad" && <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden />}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
export function Badge({ tone = "info", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap", tones[tone])}>{children}</span>;
}
export const LanguageBadge = ({ language }: { language: "bn" | "en" }) => (
  <span lang={language} className={cx("inline-flex items-center rounded-full px-3 py-0.5 text-sm font-semibold", language === "bn" ? "bg-good-tint text-good" : "bg-tint text-primary")}>
    {language === "bn" ? "বাংলা" : "English"}
  </span>
);

export const Loading = ({ label = "Loading…" }: { label?: string }) => (
  <div role="status" className="flex items-center justify-center gap-3 py-20 text-muted"><LoaderCircle className="size-6 animate-spin" aria-hidden />{label}</div>
);

export function Logo({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2 rounded-lg font-bold tracking-tight sm:gap-2.5 sm:text-lg" aria-label="HumanVoice">
      <img src="/favicon.svg" alt="" className="size-7 sm:size-8" />
      HumanVoice
    </Link>
  );
}

const iconButton = "inline-flex size-11 items-center justify-center rounded-xl text-muted hover:bg-sunken hover:text-ink";
export function ThemeButton() {
  const { dark, toggle } = useTheme();
  const { t } = useLang();
  return (
    <button type="button" onClick={toggle} className={iconButton} aria-label={dark ? t.light : t.dark}>
      {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
    </button>
  );
}
export function LanguageSwitch() {
  const { lang, setLang } = useLang();
  return (
    <div className="flex rounded-xl border border-line bg-surface p-1">
      {(["bn", "en"] as const).map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}
          className={cx("min-h-9 rounded-lg px-2.5 text-sm font-semibold sm:px-3", lang === l ? "bg-primary text-on-primary" : "text-muted hover:text-ink")}>
          {l === "bn" ? "বাংলা" : "English"}
        </button>
      ))}
    </div>
  );
}

import { Check, CloudOff, LoaderCircle, TriangleAlert } from "lucide-react";
import type { SaveState } from "../hooks/useSurvey";
import { fill, useLang } from "../utils/i18n";

export function SaveIndicator({ state }: { state: SaveState }) {
  const { t } = useLang();
  const row = "flex items-start gap-1.5 text-sm font-medium";
  return (
    <div role="status" aria-live="polite" className="min-h-6">
      {state.kind === "saving" && <span className={`${row} text-muted`}><LoaderCircle className="mt-0.5 size-4 animate-spin" aria-hidden />{t.saving}</span>}
      {state.kind === "saved" && <span className={`${row} text-good`}><Check className="mt-0.5 size-4" aria-hidden />{t.saved}</span>}
      {state.kind === "offline" && <span className={`${row} text-warn`}><CloudOff className="mt-0.5 size-4 shrink-0" aria-hidden />{t.offline}</span>}
      {state.kind === "error" && <span className={`${row} text-bad`}><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{fill(t.saveFailed, { m: state.message })}</span>}
    </div>
  );
}

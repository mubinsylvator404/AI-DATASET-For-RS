import { Download } from "lucide-react";
import { useState } from "react";
import { PageHead } from "../../components/admin";
import { Button, Card, Notice } from "../../components/ui";
import { API_BASE, messageOf } from "../../services/api";

const FILES = [
  ["responses", "All human responses", "One row per answer, with question, word count and dates."],
  ["responses-bn", "Bangla responses", "Only answers to Bangla questions."],
  ["responses-en", "English responses", "Only answers to English questions."],
  ["participants", "Participant information", "Code, preferred language, optional details and consent time."],
  ["sessions", "Session information", "Status, dates, question order, unanswered questions and the seed of the draw."],
  ["questions", "Question statistics", "Times assigned and answered, averages, and the existing answer from your CSV."],
] as const;

export default function Export() {
  const [submittedOnly, setSubmittedOnly] = useState(false);
  const [exact, setExact] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<string | null>(null);
  const download = async (format: "csv" | "json", type: string) => {
    setBusy(`${format}-${type}`);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/admin/export/${format}?type=${type}&submittedOnly=${submittedOnly}&exact=${exact}`, { credentials: "include" });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.error?.message ?? "The download failed. Please try again.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = /filename="?([^"]+)"?/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? `humanvoice-${type}.${format}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) { setError(messageOf(e)); } finally { setBusy(""); }
  };
  return (
    <>
      <PageHead title="Export data" text="CSV files are UTF-8 and open with correct Bangla in Excel and Google Sheets." />
      <Card className="mb-5 space-y-3 p-5">
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 size-5 accent-[var(--primary)]" checked={submittedOnly} onChange={(e) => setSubmittedOnly(e.target.checked)} /><span><strong>Only submitted sessions</strong><span className="block text-sm text-muted">Leaves out answers from people who have not pressed Submit. Applies to the three response files.</span></span></label>
        <label className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 size-5 accent-[var(--primary)]" checked={exact} onChange={(e) => setExact(e.target.checked)} /><span><strong>Exact text in CSV, for analysis software</strong><span className="block text-sm text-muted">By default, answers that begin with = + - or @ get an apostrophe in front so a spreadsheet cannot run them as formulas. JSON files are always exact.</span></span></label>
      </Card>
      {error && <Notice className="mb-4">{error}</Notice>}
      <Card className="divide-y divide-line">
        {FILES.map(([type, title, text]) => (
          <div key={type} className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="min-w-0 flex-1 basis-64"><h2 className="font-bold">{title}</h2><p className="text-sm text-muted">{text}</p></div>
            <div className="flex gap-2">
              {(["csv", "json"] as const).map((f) => <Button key={f} look="secondary" aria-label={`${title}, ${f.toUpperCase()}`} busy={busy === `${f}-${type}`} onClick={() => void download(f, type)}><Download className="size-4" aria-hidden />{f.toUpperCase()}</Button>)}
            </div>
          </div>
        ))}
      </Card>
    </>
  );
}

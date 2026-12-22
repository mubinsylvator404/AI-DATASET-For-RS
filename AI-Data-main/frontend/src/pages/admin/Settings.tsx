import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { PageHead } from "../../components/admin";
import { Button, Card, Field, Loading, Notice, inputClass } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, messageOf } from "../../services/api";
import type { ImportResult, StudySettings } from "../../types";

function StudyForm({ initial }: { initial: StudySettings }) {
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const { register, handleSubmit, formState, watch } = useForm<StudySettings>({ defaultValues: initial });
  const save = handleSubmit(async (v) => {
    setMessage(null);
    try {
      await api("/admin/settings", { method: "PUT", body: { questionsPerSession: v.questionsPerSession, allocationRandomness: v.allocationRandomness, abandonedAfterDays: v.abandonedAfterDays, contactDetails: v.contactDetails, retentionPolicy: v.retentionPolicy } });
      setMessage({ tone: "good", text: "Saved. New participants get these settings. Sessions already started keep theirs." });
    } catch (e) { setMessage({ tone: "bad", text: messageOf(e) }); }
  });
  return (
    <form onSubmit={save} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Questions per participant" hint="Your study design uses 20. Split evenly between Bangla and English."><input type="number" min={2} max={100} required className={inputClass} {...register("questionsPerSession", { valueAsNumber: true })} /></Field>
        <Field label="Mark a session abandoned after (days)" hint="Counted from the last activity. People can still return."><input type="number" min={1} max={365} required className={inputClass} {...register("abandonedAfterDays", { valueAsNumber: true })} /></Field>
      </div>
      <Field label={`How random the question draw is: ${Math.round(watch("allocationRandomness") * 100)}%`} hint="Lower values favour questions with fewer responses more strongly. 100% ignores the counts.">
        <input type="range" min={0.1} max={1} step={0.05} className="w-full accent-[var(--primary)]" {...register("allocationRandomness", { valueAsNumber: true })} />
      </Field>
      <Field label="Researcher contact details" hint="Shown on the privacy page."><textarea rows={2} maxLength={500} className={inputClass} {...register("contactDetails")} /></Field>
      <Field label="Data retention policy" hint="Shown on the privacy page. Say how long answers are kept and who can see them."><textarea rows={3} maxLength={2000} className={inputClass} {...register("retentionPolicy")} /></Field>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <Button type="submit" busy={formState.isSubmitting}>Save settings</Button>
    </form>
  );
}

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^[^,]*,/, ""));
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.readAsDataURL(file);
  });

function ImportForm() {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dataset, setDataset] = useState("HV");
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  // Any change to the choices needs a fresh preview.
  useEffect(() => { setResult(null); setError(null); }, [file, dataset, replace]);
  const run = async (dryRun: boolean) => {
    if (!file) return setError("Please choose a CSV file.");
    if (file.size > 3 * 1024 * 1024) return setError("The file is larger than 3 MB.");
    setBusy(true);
    setError(null);
    try {
      const contentBase64 = await toBase64(file);
      setResult(await api<ImportResult>("/admin/import", { body: { dataset, dryRun, deactivateOthers: replace, fileName: file.name, contentBase64 } }));
    } catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-5">
      <Field label="CSV file" hint="Columns: id, lang (bn or en), question, answer, human_label"><input ref={input} type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-tint file:px-3 file:py-1.5 file:font-semibold file:text-primary`} /></Field>
      <Field label="Dataset name" hint="HV is your original set. Use a new name, such as V2, for a different set of questions."><input className={inputClass} value={dataset} maxLength={30} onChange={(e) => setDataset(e.target.value)} /></Field>
      <label className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 size-5 accent-[var(--primary)]" checked={replace} onChange={(e) => setReplace(e.target.checked)} /><span><strong>Use only this dataset from now on</strong><span className="block text-sm text-muted">Turns off all other questions. Nothing is deleted.</span></span></label>
      {error && <Notice>{error}</Notice>}
      {result && (
        <Notice tone={result.conflicts.length ? "warn" : result.dryRun ? "info" : "good"}>
          <p className="font-semibold">{result.dryRun ? "Preview. Nothing has changed yet." : "Import finished."}</p>
          <p>{result.records} records: {result.bangla} Bangla and {result.english} English, with {result.distinctTexts} different question texts.</p>
          <p>{result.added} {result.dryRun ? "would be added" : "added"}, {result.alreadyPresent} already present{result.dryRun ? "" : `, ${result.deactivated} other questions turned off`}.</p>
          {result.conflicts.length > 0 && <p>These ids already exist in “{result.dataset}” with different content and are left unchanged: {result.conflicts.slice(0, 20).join(", ")}{result.conflicts.length > 20 && "…"}. Use a new dataset name to import them.</p>}
        </Notice>
      )}
      <div className="flex gap-3">
        <Button look={result?.dryRun ? "secondary" : "primary"} busy={busy} onClick={() => void run(true)}>Preview</Button>
        {result?.dryRun && <Button busy={busy} onClick={() => void run(false)}>Import now</Button>}
      </div>
    </div>
  );
}

export default function Settings() {
  const { data, error } = useApi<StudySettings>("/admin/settings");
  return (
    <>
      <PageHead title="Import and settings" />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card className="p-6"><h2 className="mb-5 text-xl font-bold">Study settings</h2>{error ? <Notice>{error}</Notice> : data ? <StudyForm initial={data} /> : <Loading />}</Card>
        <Card className="p-6"><h2 className="mb-5 text-xl font-bold">Import questions</h2><ImportForm /></Card>
      </div>
    </>
  );
}

import { useState } from "react";
import { useSearchParams } from "react-router";
import { Modal, PageHead, Pager, StatusBadge, dateTime, query, td, th, useDebounced } from "../../components/admin";
import { Button, Card, Field, LanguageBadge, Loading, Notice, inputClass } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import type { AdminQuestion, AdminResponse, Paged } from "../../types";

const EMPTY = { search: "", language: "", questionId: "", participant: "", status: "", from: "", to: "" };

export default function Responses() {
  const [params] = useSearchParams();
  const [filters, setFilters] = useState({ ...EMPTY, participant: params.get("participant") ?? "" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AdminResponse | null>(null);
  const { data, error, loading } = useApi<Paged<AdminResponse>>(`/admin/responses?${query({ ...useDebounced(filters), page })}`);
  const questions = useApi<Paged<AdminQuestion>>("/admin/questions?limit=100").data;
  const change = (part: Partial<typeof filters>) => { setFilters({ ...filters, ...part }); setPage(1); };
  return (
    <>
      <PageHead title="Responses" text="Every answer participants have written, exactly as typed." />
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
        <Field label="Answer text"><input type="search" className={inputClass} value={filters.search} onChange={(e) => change({ search: e.target.value })} /></Field>
        <Field label="Participant ID"><input type="search" placeholder="P-…" className={inputClass} value={filters.participant} onChange={(e) => change({ participant: e.target.value })} /></Field>
        <Field label="Question">
          <select className={inputClass} value={filters.questionId} onChange={(e) => change({ questionId: e.target.value })}>
            <option value="">All questions</option>
            {questions?.items.map((q) => <option key={q._id} value={q.questionId}>{q.questionId}: {q.questionText.slice(0, 70)}</option>)}
          </select>
        </Field>
        <Field label="Language"><select className={inputClass} value={filters.language} onChange={(e) => change({ language: e.target.value })}><option value="">Both</option><option value="bn">Bangla</option><option value="en">English</option></select></Field>
        <Field label="Session status"><select className={inputClass} value={filters.status} onChange={(e) => change({ status: e.target.value })}><option value="">Any</option><option value="completed">Completed</option><option value="in_progress">In progress</option><option value="abandoned">Abandoned</option></select></Field>
        <Field label="Saved from"><input type="date" className={inputClass} value={filters.from} onChange={(e) => change({ from: e.target.value })} /></Field>
        <Field label="Saved until"><input type="date" className={inputClass} value={filters.to} onChange={(e) => change({ to: e.target.value })} /></Field>
        <div className="flex items-end"><Button look="secondary" onClick={() => change(EMPTY)} className="w-full">Clear filters</Button></div>
      </Card>
      {error && <Notice className="mb-4">{error}</Notice>}
      {!data ? loading && <Loading /> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px]">
              <thead className="border-b border-line"><tr>{["Participant", "Question", "Language", "Response", "Words", "Submitted", "Session"].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r._id} className="border-b border-line last:border-0">
                    <td className={`${td} font-mono text-sm whitespace-nowrap`}>{r.participantCode}</td>
                    <td className={`${td} max-w-60 text-sm text-muted`}><span lang={r.language} className="line-clamp-2">{r.questionTextSnapshot}</span></td>
                    <td className={td}><LanguageBadge language={r.language} /></td>
                    <td className={`${td} max-w-80`}><button type="button" onClick={() => setOpen(r)} lang={r.language} className="line-clamp-2 text-left font-medium break-words hover:text-primary hover:underline">{r.responseText}</button></td>
                    <td className={`${td} tabular-nums`}>{r.wordCount}</td>
                    <td className={`${td} text-sm whitespace-nowrap`}>{r.submittedAt ? dateTime(r.submittedAt) : "Not submitted"}</td>
                    <td className={td}><StatusBadge status={r.sessionStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.items.length && <p className="p-10 text-center text-muted">No responses match.</p>}
          </div>
          <Pager {...data} onPage={setPage} />
        </Card>
      )}
      {open && (
        <Modal title={`Response from ${open.participantCode}`} onClose={() => setOpen(null)}>
          <LanguageBadge language={open.language} />
          <p lang={open.language} className="mt-3 text-lg font-semibold">{open.questionTextSnapshot}</p>
          <p lang={open.language} className="mt-3 rounded-xl bg-sunken p-4 text-lg break-words whitespace-pre-wrap">{open.responseText}</p>
          <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            {([["Question ID", open.questionId], ["Session ID", open.sessionId], ["Words", open.wordCount], ["Time on question", `${open.responseTimeSeconds} seconds`], ["First saved", dateTime(open.createdAt)], ["Last saved", dateTime(open.updatedAt)], ["Submitted", open.submittedAt ? dateTime(open.submittedAt) : "Not submitted"], ["Reference", open.submissionReference ?? "–"]] as const).map(([k, v]) => (
              <div key={k}><dt className="text-muted">{k}</dt><dd className="font-semibold break-words">{v}</dd></div>
            ))}
          </dl>
        </Modal>
      )}
    </>
  );
}

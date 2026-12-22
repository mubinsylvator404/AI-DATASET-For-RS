import { Lock, Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Modal, PageHead, Pager, query, td, th, useDebounced } from "../../components/admin";
import { Badge, Button, Card, Field, LanguageBadge, Loading, Notice, inputClass } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { api, messageOf } from "../../services/api";
import type { AdminQuestion, Lang, Paged, QuestionDetail } from "../../types";

interface Form { questionText: string; language: Lang; category: string; difficulty: AdminQuestion["difficulty"]; isActive: boolean }

function Editor({ question, onDone }: { question: AdminQuestion | null; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Form>({
    defaultValues: question ?? { questionText: "", language: "bn", category: "", difficulty: "", isActive: false },
  });
  const locked = question !== null && (question.origin === "import" || question.assignedCount > 0);
  const save = handleSubmit(async (v) => {
    setError(null);
    try {
      const details = { category: v.category, difficulty: v.difficulty, isActive: v.isActive };
      const body = locked ? details : { ...details, questionText: v.questionText, language: v.language };
      await api(question ? `/admin/questions/${question._id}` : "/admin/questions", { method: question ? "PUT" : "POST", body });
      onDone();
    } catch (e) { setError(messageOf(e)); }
  });
  const remove = async () => {
    if (!question || !window.confirm("Delete this question for good?")) return;
    try { await api(`/admin/questions/${question._id}`, { method: "DELETE" }); onDone(); } catch (e) { setError(messageOf(e)); }
  };
  return (
    <form onSubmit={save} className="space-y-4">
      {locked && <Notice tone="info"><Lock className="mr-1.5 inline size-4 align-[-2px]" aria-hidden />{question!.origin === "import" ? "This wording comes from your research CSV and stays exactly as supplied." : "Participants already have this question, so its wording is locked."}</Notice>}
      <Field label="Question"><textarea rows={3} required minLength={3} maxLength={2000} disabled={locked} className={`${inputClass} disabled:opacity-70`} {...register("questionText")} /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Language"><select disabled={locked} className={`${inputClass} disabled:opacity-70`} {...register("language")}><option value="bn">Bangla</option><option value="en">English</option></select></Field>
        <Field label="Category"><input maxLength={80} className={inputClass} {...register("category")} /></Field>
        <Field label="Difficulty"><select className={inputClass} {...register("difficulty")}><option value="">Not set</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></Field>
      </div>
      <label className="flex items-center gap-3 font-medium"><input type="checkbox" className="size-5 accent-[var(--primary)]" {...register("isActive")} />Active: new participants can receive this question</label>
      {!question && <p className="text-sm text-muted">Your study uses the 100 research questions. A question you add here joins the draw only when it is active.</p>}
      {error && <Notice>{error}</Notice>}
      <div className="flex justify-between gap-3">
        {question && !locked ? <Button look="danger" onClick={remove}>Delete</Button> : <span />}
        <Button type="submit" busy={formState.isSubmitting}>{question ? "Save changes" : "Add question"}</Button>
      </div>
    </form>
  );
}

function Compare({ id }: { id: string }) {
  const { data, error } = useApi<QuestionDetail>(`/admin/questions/${id}`);
  if (error) return <Notice>{error}</Notice>;
  if (!data) return <Loading />;
  const { question: q, existingAnswers, humanAnswers, sameText } = data;
  return (
    <div className="mt-6 border-t border-line pt-5">
      {sameText.length > 0 && <p className="mb-4 text-sm text-muted">Same wording as {sameText.join(", ")}. Answers to all of them are shown together.</p>}
      <div className="grid gap-6 sm:grid-cols-2">
        <section>
          <h3 className="font-bold">Existing answers ({existingAnswers.length})</h3>
          <ul className="mt-2 space-y-3">{existingAnswers.map((a) => <li key={a._id} className="rounded-xl bg-sunken p-3"><p lang={q.language} className="whitespace-pre-wrap">{a.answerText}</p><p className="mt-1 text-xs text-muted">{a.questionId}{a.originalHumanLabel && ` · label: ${a.originalHumanLabel}`}</p></li>)}</ul>
          {!existingAnswers.length && <p className="mt-2 text-muted">None.</p>}
        </section>
        <section>
          <h3 className="font-bold">Human answers ({humanAnswers.length === 50 ? "latest 50" : humanAnswers.length})</h3>
          <ul className="mt-2 space-y-3">{humanAnswers.map((a) => <li key={a._id} className="rounded-xl bg-tint p-3"><p lang={q.language} className="break-words whitespace-pre-wrap">{a.responseText}</p><p className="mt-1 text-xs text-muted">{a.questionId} · {a.wordCount} words</p></li>)}</ul>
          {!humanAnswers.length && <p className="mt-2 text-muted">None yet.</p>}
        </section>
      </div>
    </div>
  );
}

export default function Questions() {
  const [filters, setFilters] = useState({ search: "", language: "", active: "" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AdminQuestion | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const list = useApi<Paged<AdminQuestion>>(`/admin/questions?${query({ ...useDebounced(filters), page })}`);
  const change = (part: Partial<typeof filters>) => { setFilters({ ...filters, ...part }); setPage(1); };
  const toggle = async (q: AdminQuestion) => {
    setError(null);
    try { await api(`/admin/questions/${q._id}`, { method: "PUT", body: { isActive: !q.isActive } }); list.reload(); } catch (e) { setError(messageOf(e)); }
  };
  return (
    <>
      <PageHead title="Questions" text="Your research questions keep their supplied wording. Open one to compare existing and human answers.">
        <Button onClick={() => setOpen("new")}><Plus className="size-4" aria-hidden />Add question</Button>
      </PageHead>
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <input type="search" aria-label="Search questions" placeholder="Search text, ID or category" className={inputClass} value={filters.search} onChange={(e) => change({ search: e.target.value })} />
        <select aria-label="Language" className={inputClass} value={filters.language} onChange={(e) => change({ language: e.target.value })}><option value="">Both languages</option><option value="bn">Bangla</option><option value="en">English</option></select>
        <select aria-label="Status" className={inputClass} value={filters.active} onChange={(e) => change({ active: e.target.value })}><option value="">Active and inactive</option><option value="true">Active</option><option value="false">Inactive</option></select>
      </div>
      {(error ?? list.error) && <Notice className="mb-4">{error ?? list.error}</Notice>}
      {!list.data ? list.loading && <Loading /> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-line"><tr>{["ID", "Question", "Language", "Assigned", "Answered", "Status"].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
              <tbody>
                {list.data.items.map((q) => (
                  <tr key={q._id} className="border-b border-line last:border-0">
                    <td className={`${td} font-mono text-sm whitespace-nowrap`}>{q.questionId}</td>
                    <td className={td}><button type="button" lang={q.language} onClick={() => setOpen(q)} className="text-left font-medium hover:text-primary hover:underline">{q.questionText}</button>{q.category && <div className="mt-1"><Badge>{q.category}</Badge></div>}</td>
                    <td className={td}><LanguageBadge language={q.language} /></td>
                    <td className={`${td} tabular-nums`}>{q.assignedCount}</td>
                    <td className={`${td} tabular-nums`}>{q.answeredCount}</td>
                    <td className={td}><button type="button" role="switch" aria-checked={q.isActive} aria-label={`${q.questionId} active`} onClick={() => void toggle(q)} className={`relative h-7 w-12 rounded-full transition ${q.isActive ? "bg-primary" : "bg-muted/50"}`}><span className={`absolute top-1 left-1 size-5 rounded-full bg-surface transition-transform ${q.isActive ? "translate-x-5" : ""}`} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.data.items.length && <p className="p-10 text-center text-muted">No questions match.</p>}
          </div>
          <Pager {...list.data} onPage={setPage} />
        </Card>
      )}
      {open && (
        <Modal title={open === "new" ? "Add question" : open.questionId} onClose={() => setOpen(null)}>
          <Editor question={open === "new" ? null : open} onDone={() => { setOpen(null); list.reload(); }} />
          {open !== "new" && <Compare id={open._id} />}
        </Modal>
      )}
    </>
  );
}

import { useState } from "react";
import { Link } from "react-router";
import { PageHead, Pager, StatusBadge, dateTime, query, td, th, useDebounced } from "../../components/admin";
import { Card, Loading, Notice, inputClass } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import type { AdminParticipant, Paged } from "../../types";

const EDUCATION: Record<string, string> = { school: "Primary school", secondary: "Secondary", higher_secondary: "Higher secondary", bachelor: "Bachelor's", master: "Master's", doctorate: "Doctorate", other: "Other" };

export default function Participants() {
  const [filters, setFilters] = useState({ search: "", status: "" });
  const [page, setPage] = useState(1);
  const { data, error, loading } = useApi<Paged<AdminParticipant>>(`/admin/participants?${query({ ...useDebounced(filters), page })}`);
  const change = (part: Partial<typeof filters>) => { setFilters({ ...filters, ...part }); setPage(1); };
  return (
    <>
      <PageHead title="Participants" text="People are only known by their random code. Select a code to see that person's answers." />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <input type="search" aria-label="Search participant ID" placeholder="Search participant ID" className={inputClass} value={filters.search} onChange={(e) => change({ search: e.target.value })} />
        <select aria-label="Session status" className={inputClass} value={filters.status} onChange={(e) => change({ status: e.target.value })}><option value="">Any status</option><option value="completed">Completed</option><option value="in_progress">In progress</option><option value="abandoned">Abandoned</option><option value="not_started">Not started</option></select>
      </div>
      {error && <Notice className="mb-4">{error}</Notice>}
      {!data ? loading && <Loading /> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="border-b border-line"><tr>{["Participant", "Prefers", "Age", "Education", "Answered", "Status", "Started", "Submitted", "Reference"].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p._id} className="border-b border-line last:border-0">
                    <td className={`${td} font-mono text-sm whitespace-nowrap`}><Link className="font-semibold text-primary hover:underline" to={`/admin/responses?participant=${p.participantCode}`}>{p.participantCode}</Link></td>
                    <td className={td}>{p.preferredLanguage === "bn" ? "Bangla" : "English"}</td>
                    <td className={`${td} whitespace-nowrap`}>{p.ageRange ?? "–"}</td>
                    <td className={td}>{p.educationLevel ? EDUCATION[p.educationLevel] : "–"}</td>
                    <td className={`${td} tabular-nums`}>{p.session ? `${p.session.completedQuestions} of ${p.session.totalQuestions}` : "–"}</td>
                    <td className={td}><StatusBadge status={p.session?.status} /></td>
                    <td className={`${td} text-sm whitespace-nowrap`}>{dateTime(p.session?.startedAt ?? p.createdAt)}</td>
                    <td className={`${td} text-sm whitespace-nowrap`}>{dateTime(p.session?.submittedAt)}</td>
                    <td className={`${td} font-mono text-sm whitespace-nowrap`}>{p.session?.submissionReference ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.items.length && <p className="p-10 text-center text-muted">No participants match.</p>}
          </div>
          <Pager {...data} onPage={setPage} />
        </Card>
      )}
    </>
  );
}

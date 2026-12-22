import { useState } from "react";
import { PageHead } from "../../components/admin";
import { ChartCard, Columns, DailyLines } from "../../components/charts";
import { Card, Loading, Notice, inputClass } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import type { Charts, Overview } from "../../types";
import { LANGUAGE_SERIES, SESSION_SERIES } from "./Dashboard";

export default function Analytics() {
  const [days, setDays] = useState(30);
  const { data, error } = useApi<Charts>(`/admin/analytics?days=${days}`);
  const totals = useApi<Overview>("/admin/dashboard").data;
  if (error) return <Notice>{error}</Notice>;
  if (!data || !totals) return <Loading />;
  const nothing = !totals.sessionsStarted;
  const languages = [{ language: "Bangla", responses: totals.banglaResponses }, { language: "English", responses: totals.englishResponses }];
  const questions = data.questions.map((q) => ({ id: q.questionId, text: q.questionText, assigned: q.assignedCount, answered: q.answeredCount }));
  const { allocation: a } = data;
  return (
    <>
      <PageHead title="Analytics" text={`Days follow the ${data.timezone} time zone.`}>
        <label className="flex items-center gap-2 text-sm font-semibold">Period
          <select className={`${inputClass} !w-auto`} value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last year</option>
          </select>
        </label>
      </PageHead>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Daily participation" text="Sessions started and completed" empty={nothing} rows={data.daily} columns={[{ key: "date", name: "Date" }, ...SESSION_SERIES]}>
          <DailyLines rows={data.daily} series={SESSION_SERIES} />
        </ChartCard>
        <ChartCard title="Answers per day" text="By question language" empty={!totals.totalResponses} rows={data.daily} columns={[{ key: "date", name: "Date" }, ...LANGUAGE_SERIES]}>
          <Columns rows={data.daily} x="date" series={LANGUAGE_SERIES} stacked day />
        </ChartCard>
        <ChartCard title="Bangla vs English" text="All answers so far" empty={!totals.totalResponses} rows={languages} columns={[{ key: "language", name: "Language" }, { key: "responses", name: "Responses" }]}>
          <Columns rows={languages} x="language" series={[{ key: "responses", name: "Responses", color: "var(--series-1)" }]} labels />
        </ChartCard>
        <ChartCard title="How far participants get" text="Share of questions answered, by number of sessions" empty={nothing} rows={data.completion} columns={[{ key: "label", name: "Answered" }, { key: "sessions", name: "Sessions" }]}>
          <Columns rows={data.completion} x="label" series={[{ key: "sessions", name: "Sessions", color: "var(--series-1)" }]} labels />
        </ChartCard>
        <ChartCard className="xl:col-span-2" title="Answers per question" text="One column per question record, in ID order. Point at a column to read the question." empty={!totals.totalResponses}
          rows={questions} columns={[{ key: "id", name: "ID" }, { key: "text", name: "Question" }, { key: "assigned", name: "Assigned" }, { key: "answered", name: "Answered" }]}>
          <Columns rows={questions} x="id" hideTicks series={[{ key: "answered", name: "Answers", color: "var(--series-1)" }]} tooltipLabel={(r) => `${r.id}: ${r.text} (assigned ${r.assigned} times)`} />
        </ChartCard>
        <Card className="p-5 xl:col-span-2">
          <h2 className="font-bold">How evenly questions are given out</h2>
          <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {([["Fewest assignments", a.min], ["Average", a.mean], ["Most assignments", a.max], ["Never assigned", a.neverAssigned]] as const).map(([label, value]) => (
              <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="text-2xl font-bold">{value}</dd></div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-muted">Counts cover active question records. Records that share their wording with others are given out less often each, because one participant only ever sees one of them.</p>
        </Card>
      </div>
    </>
  );
}

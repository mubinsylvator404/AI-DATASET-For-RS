import { ArrowRight } from "lucide-react";
import { PageHead } from "../../components/admin";
import { ChartCard, Columns, DailyLines, Meter } from "../../components/charts";
import { ButtonLink, Card, Loading, Notice } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import type { Charts, Overview } from "../../types";

export const LANGUAGE_SERIES = [
  { key: "bangla", name: "Bangla", color: "var(--series-1)" },
  { key: "english", name: "English", color: "var(--series-2)" },
];
export const SESSION_SERIES = [
  { key: "started", name: "Started", color: "var(--series-1)" },
  { key: "completed", name: "Completed", color: "var(--series-2)" },
];

export default function Dashboard() {
  const { data, error } = useApi<Overview>("/admin/dashboard");
  const charts = useApi<Charts>("/admin/analytics?days=30").data;
  if (error) return <Notice>{error}</Notice>;
  if (!data) return <Loading />;
  const cards: [string, number, string?][] = [
    ["Total participants", data.totalParticipants],
    ["Sessions started", data.sessionsStarted],
    ["Completed sessions", data.completedSessions],
    ["Incomplete sessions", data.incompleteSessions, `${data.inProgressSessions} in progress, ${data.abandonedSessions} abandoned`],
    ["Human responses", data.totalResponses],
    ["Average answered per participant", data.averageAnswered],
    ["Bangla responses", data.banglaResponses],
    ["English responses", data.englishResponses],
  ];
  return (
    <>
      <PageHead title="Dashboard" text={`${data.activeQuestions} of ${data.totalQuestions} questions are active, with ${data.distinctActiveTexts} different wordings.`}>
        <ButtonLink to="/admin/analytics" look="secondary">All analytics<ArrowRight className="size-4" aria-hidden /></ButtonLink>
      </PageHead>
      {data.totalQuestions === 0 && <Notice className="mb-6">There are no questions yet. Import your CSV under “Import and settings”.</Notice>}
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {cards.map(([label, value, note]) => (
          <Card key={label} className="flex flex-col p-4 sm:p-5">
            <dt className="text-sm font-medium text-muted">{label}</dt>
            <dd className="mt-1 text-3xl font-bold tracking-tight">{value.toLocaleString()}</dd>
            {note && <dd className="mt-1 text-sm text-muted">{note}</dd>}
          </Card>
        ))}
      </dl>
      {charts && (
        <div className="mt-6 grid gap-4 xl:grid-cols-3">
          <ChartCard className="xl:col-span-2" title="Daily participation" text="Sessions per day, last 30 days" empty={!data.sessionsStarted} rows={charts.daily} columns={[{ key: "date", name: "Date" }, ...SESSION_SERIES]}>
            <DailyLines rows={charts.daily} series={SESSION_SERIES} />
          </ChartCard>
          <Card className="p-5"><h2 className="mb-4 font-bold">Session completion rate</h2><Meter percent={data.completionRate} label={`${data.completedSessions} of ${data.sessionsStarted} started sessions were submitted`} /></Card>
          <ChartCard className="xl:col-span-3" title="Bangla and English responses" text="Answers per day, last 30 days" empty={!data.totalResponses} rows={charts.daily} columns={[{ key: "date", name: "Date" }, ...LANGUAGE_SERIES]}>
            <Columns rows={charts.daily} x="date" series={LANGUAGE_SERIES} stacked day />
          </ChartCard>
        </div>
      )}
    </>
  );
}

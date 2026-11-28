import { lazy, Suspense, useCallback, useContext, useState } from "react";
import { CalendarDays, ChartNoAxesCombined } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { DatePicker } from "../components/Controls";
import {
  DataFeedback,
  EmptyState,
  LoadingSpinner,
} from "../components/Feedback";
import { ReadingTable, ReportSummary } from "../components/ReadingViews";
import { AuthContext } from "../context/contexts";
import { useAsyncData } from "../hooks/useAsyncData";
import { useToday } from "../hooks/useToday";
import { reportsApi } from "../services/api";
import { formatDate } from "../utils/dates";

const GlucoseTrendChart = lazy(() => import("../components/GlucoseTrendChart"));

const types = [
  {
    id: "daily",
    label: "Daily",
    description: "Readings recorded on the selected date.",
  },
  {
    id: "mtd",
    label: "Month-to-date",
    description:
      "Readings from the start of the month through the selected date.",
  },
  {
    id: "monthly",
    label: "Previous month",
    description:
      "Readings from the full calendar month before the selected date.",
  },
];

export function ReportsPage() {
  const { patientId } = useParams();
  const { session } = useContext(AuthContext);
  const today = useToday(session.timezone);
  const [selected, setSelected] = useState("");
  const [kind, setKind] = useState("daily");
  const date = selected || today;
  const active = types.find(({ id }) => id === kind);
  const load = useCallback(
    (signal) => reportsApi.get(kind, date, signal, patientId),
    [kind, date, patientId],
  );
  const resource = useAsyncData(load);
  const report = resource.data;

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{patientId ? "Patient reports" : "Reports"}</h1>
          <p>Review glucose readings across reporting periods.</p>
          {patientId && (
            <Link className="button button-plain" to="/">
              Assigned patients
            </Link>
          )}
        </div>
        <DatePicker
          id="report-date"
          label="Report date"
          className="compact-date"
          value={date}
          max={today}
          onChange={(event) => setSelected(event.target.value)}
        />
      </div>
      <div className="report-options" role="group" aria-label="Report type">
        {types.map(({ id, label }) => (
          <button
            type="button"
            key={id}
            aria-pressed={kind === id}
            onClick={() => setKind(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <DataFeedback {...resource}>
        {report && (
          <>
            <section className="report-period">
              <span className="icon-tile teal">
                <CalendarDays size={22} aria-hidden="true" />
              </span>
              <div>
                <h2>
                  {report.period.from === report.period.to
                    ? formatDate(report.period.from, { month: "long" })
                    : `${formatDate(report.period.from)} – ${formatDate(report.period.to)}`}
                </h2>
                <p>{active.description}</p>
              </div>
            </section>
            <div className="report-stats">
              <ReportSummary statistics={report.statistics} />
            </div>
            {report.statistics.count === 0 && (
              <div className="panel">
                <EmptyState
                  title="No readings for this period"
                  icon={ChartNoAxesCombined}
                >
                  Choose another date or report type.
                </EmptyState>
              </div>
            )}
            {kind === "daily" && report.readings.length > 0 && (
              <section className="panel" aria-labelledby="report-readings">
                <div className="panel-heading">
                  <h2 id="report-readings">Daily readings</h2>
                </div>
                <ReadingTable readings={report.readings} showDate={false} />
              </section>
            )}
          </>
        )}
      </DataFeedback>
      <Suspense fallback={<LoadingSpinner />}>
        <GlucoseTrendChart today={today} patientId={patientId} />
      </Suspense>
    </>
  );
}

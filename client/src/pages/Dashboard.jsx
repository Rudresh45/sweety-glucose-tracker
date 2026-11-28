import { useCallback, useContext, useState } from "react";
import { Activity, CalendarDays, Plus } from "lucide-react";
import { Button, DatePicker } from "../components/Controls";
import { DataFeedback } from "../components/Feedback";
import { ReadingDialogs } from "../components/ReadingDialogs";
import { ReadingCard, ReportSummary } from "../components/ReadingViews";
import { slots } from "../constants/readings";
import { AuthContext } from "../context/contexts";
import { useAsyncData } from "../hooks/useAsyncData";
import { useToday } from "../hooks/useToday";
import { reportsApi } from "../services/api";
import { formatDate } from "../utils/dates";

function DayProgress({ date, count }) {
  const message =
    count === 4
      ? "All four daily slots are recorded."
      : count === 0
        ? "Start by recording your first reading for this date."
        : `${4 - count} ${count === 3 ? "slot" : "slots"} left to complete this day.`;
  return (
    <section className="day-progress" aria-labelledby="progress-title">
      <div className="progress-content">
        <span className="progress-date">
          <CalendarDays size={15} aria-hidden="true" />
          {formatDate(date, { weekday: "long", month: "long" })}
        </span>
        <h2 id="progress-title">Daily progress</h2>
        <p>{message}</p>
      </div>
      <div className="progress-meter">
        <span className="progress-icon">
          <Activity size={20} aria-hidden="true" />
        </span>
        <div className="progress-count">
          <strong>{count}</strong>
          <span> / 4 readings</span>
        </div>
        <div
          className="progress-bars"
          role="progressbar"
          aria-label="Daily readings recorded"
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={count}
        >
          {slots.map(({ id }) => (
            <span key={id} className={id <= count ? "filled" : ""} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function Dashboard() {
  const { session } = useContext(AuthContext);
  const today = useToday(session.timezone);
  const [chosenDate, setChosenDate] = useState("");
  const [dialog, setDialog] = useState(null);
  const date = chosenDate || today;
  const load = useCallback(
    (signal) => reportsApi.get("daily", date, signal),
    [date],
  );
  const resource = useAsyncData(load);
  const report = resource.data;
  const firstName = session.user.name.split(/\s+/)[0];
  const add = (slot) => setDialog({ kind: "add", reading: { date, slot } });
  const edit = (reading) => setDialog({ kind: "edit", reading });
  const remove = (reading) => setDialog({ kind: "delete", reading });

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Welcome, {firstName}</h1>
          <p>Here’s your glucose overview for the selected day.</p>
        </div>
        <div className="page-controls">
          <DatePicker
            id="dashboard-date"
            label="Select date"
            className="compact-date"
            value={date}
            max={today}
            onChange={(event) => setChosenDate(event.target.value)}
          />
          <Button onClick={() => add()}>
            <Plus size={19} aria-hidden="true" />
            Add reading
          </Button>
        </div>
      </div>
      <DataFeedback {...resource}>
        {report && (
          <>
            <DayProgress date={date} count={report.statistics.count} />
            <section
              className="dashboard-section"
              aria-labelledby="summary-heading"
            >
              <div className="section-heading">
                <h2 id="summary-heading">Glucose summary</h2>
              </div>
              <ReportSummary statistics={report.statistics} />
            </section>
            <section
              className="dashboard-section"
              aria-labelledby="slots-heading"
            >
              <div className="section-heading">
                <h2 id="slots-heading">Daily readings</h2>
                <p>One reading per time slot.</p>
              </div>
              <div className="slot-grid">
                {slots.map((slot) => (
                  <ReadingCard
                    key={slot.id}
                    slot={slot}
                    reading={report.readings.find(
                      (item) => item.slot === slot.id,
                    )}
                    onAdd={add}
                    onEdit={edit}
                    onDelete={remove}
                  />
                ))}
              </div>
            </section>
          </>
        )}
      </DataFeedback>
      <ReadingDialogs
        {...{ dialog, today }}
        close={() => setDialog(null)}
        onChange={(reading) => {
          if (reading) setChosenDate(reading.date);
          resource.refresh();
        }}
      />
    </>
  );
}

import { useCallback, useContext, useState } from "react";
import { ClipboardList, ListFilter, Plus } from "lucide-react";
import { Button, DatePicker, Select } from "../components/Controls";
import { DataFeedback, EmptyState } from "../components/Feedback";
import { ReadingDialogs } from "../components/ReadingDialogs";
import { ReadingTable } from "../components/ReadingViews";
import { slots } from "../constants/readings";
import { AuthContext } from "../context/contexts";
import { useAsyncData } from "../hooks/useAsyncData";
import { useToday } from "../hooks/useToday";
import { readingsApi } from "../services/api";

export function ReadingsPage() {
  const { session } = useContext(AuthContext);
  const today = useToday(session.timezone);
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState("");
  const [dialog, setDialog] = useState(null);
  const filtered = Boolean(date || slot);
  const load = useCallback(
    (signal) =>
      readingsApi.list(
        { date: date || undefined, slot: slot || undefined },
        signal,
      ),
    [date, slot],
  );
  const resource = useAsyncData(load);
  const add = () => setDialog({ kind: "add", reading: {} });
  const reset = () => {
    setDate("");
    setSlot("");
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>My Readings</h1>
          <p>Review and manage your recorded blood glucose values.</p>
        </div>
        <div className="page-controls">
          <Button onClick={add}>
            <Plus size={19} aria-hidden="true" />
            Add reading
          </Button>
        </div>
      </div>
      <section className="panel filter-panel" aria-label="Reading filters">
        <div className="filter-title">
          <ListFilter size={19} aria-hidden="true" />
          <h2>Filters</h2>
        </div>
        <DatePicker
          id="history-date"
          label="Date"
          value={date}
          max={today}
          onChange={(event) => setDate(event.target.value)}
        />
        <Select
          id="history-slot"
          label="Time slot"
          value={slot}
          onChange={(event) => setSlot(event.target.value)}
        >
          <option value="">All time slots</option>
          {slots.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </Select>
        <Button variant="secondary" disabled={!filtered} onClick={reset}>
          Reset filters
        </Button>
      </section>
      <section
        className="panel history-panel"
        aria-labelledby="history-heading"
      >
        <div className="panel-heading">
          <h2 id="history-heading">Reading history</h2>
          {resource.data && (
            <span className="count-label">
              {resource.data.length}{" "}
              {resource.data.length === 1 ? "reading" : "readings"}
            </span>
          )}
        </div>
        <DataFeedback {...resource}>
          {resource.data?.length ? (
            <ReadingTable
              readings={resource.data}
              onEdit={(reading) => setDialog({ kind: "edit", reading })}
              onDelete={(reading) => setDialog({ kind: "delete", reading })}
            />
          ) : (
            <EmptyState
              title={filtered ? "No matching readings" : "No readings yet"}
              icon={ClipboardList}
              action={
                <Button variant="secondary" onClick={filtered ? reset : add}>
                  {filtered ? "Clear filters" : "Add a reading"}
                </Button>
              }
            >
              {filtered
                ? "Choose a different date or time slot."
                : "Add your first reading to start building your history."}
            </EmptyState>
          )}
        </DataFeedback>
      </section>
      <ReadingDialogs
        {...{ dialog, today }}
        close={() => setDialog(null)}
        onChange={resource.refresh}
      />
    </>
  );
}

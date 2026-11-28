import { useCallback, useRef, useState } from "react";
import { Droplet } from "lucide-react";
import { slots } from "../constants/readings";
import { useAsyncData } from "../hooks/useAsyncData";
import { apiError, readingsApi } from "../services/api";
import { isCalendarDate } from "../utils/dates";
import { Button, DatePicker, ErrorMessage, Input, Select } from "./Controls";
import { Modal } from "./Modal";

export function ReadingForm({ today, initial, onSave, onDismiss }) {
  const editing = Boolean(initial.id);
  const [values, setValues] = useState({
    date: initial.date ?? today,
    slot: String(initial.slot ?? ""),
    glucose: String(initial.glucose ?? ""),
  });
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const load = useCallback(
    (signal) => readingsApi.list({ date: values.date }, signal),
    [values.date],
  );
  const validDate = isCalendarDate(values.date) && values.date <= today;
  const availability = useAsyncData(validDate ? load : null);
  const taken = new Set(
    availability.data
      ?.filter(({ id }) => id !== initial.id)
      .map(({ slot }) => slot),
  );
  const full = taken.size >= 4;
  const limitMessage = "You can add only 4 readings per day.";

  function change(field, value) {
    setValues({ ...values, [field]: value });
    setErrors({
      ...errors,
      [field]: undefined,
      ...(field === "date" ? { slot: undefined } : {}),
    });
    setProblem("");
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    const nextErrors = {};
    const glucose = Number(values.glucose);
    const slot = Number(values.slot);
    if (!validDate)
      nextErrors.date =
        values.date > today
          ? "Date cannot be in the future."
          : "Choose a valid date.";
    if (!values.glucose.trim())
      nextErrors.glucose = "Please enter a glucose value.";
    else if (
      !/^\d+$/.test(values.glucose.trim()) ||
      !Number.isInteger(glucose) ||
      glucose < 40 ||
      glucose > 600
    ) {
      nextErrors.glucose =
        "Value must be a whole number between 40 and 600 mg/dl.";
    }
    if (!slots.some(({ id }) => id === slot))
      nextErrors.slot = "Choose a valid time slot.";
    else if (taken.has(slot) && !full)
      nextErrors.slot = `You already have ${slot === 1 ? "a" : "an"} ${slots.find(({ id }) => id === slot).label} reading for this date.`;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || full) return;

    pending.current = true;
    setBusy(true);
    try {
      const data = { date: values.date, slot, glucose };
      const reading = await (editing
        ? readingsApi.edit(initial.id, data)
        : readingsApi.create(data));
      onSave(reading, editing ? "Reading updated." : "Reading added.");
    } catch (error) {
      const failure = apiError(error);
      setErrors(failure.fields ?? {});
      if (!Object.keys(failure.fields ?? {}).length)
        setProblem(failure.message);
      if (["SLOT_TAKEN", "DAILY_LIMIT"].includes(failure.code))
        availability.refresh();
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal
      title={editing ? "Edit reading" : "Add reading"}
      icon={Droplet}
      {...{ busy, onDismiss }}
      description={
        editing
          ? "Update the date, time slot or glucose value."
          : "Record a glucose value for one of your daily time slots."
      }
    >
      <form className="reading-form" onSubmit={submit} noValidate>
        <DatePicker
          id="entry-date"
          required
          max={today}
          value={values.date}
          error={errors.date}
          onChange={(event) => change("date", event.target.value)}
        />
        <Select
          id="entry-slot"
          label="Time slot"
          required
          value={values.slot}
          error={errors.slot}
          onChange={(event) => change("slot", event.target.value)}
        >
          <option value="">Choose a time slot</option>
          {slots.map(({ id, label }) => (
            <option key={id} value={id} disabled={taken.has(id)}>
              {label}
              {taken.has(id) ? " (recorded)" : ""}
            </option>
          ))}
        </Select>
        <Input
          id="entry-glucose"
          label="Glucose value"
          inputMode="numeric"
          required
          value={values.glucose}
          error={errors.glucose}
          placeholder="Enter a whole number"
          suffix="mg/dL"
          onChange={(event) => change("glucose", event.target.value)}
        />
        {availability.loading && (
          <p className="field-hint" role="status">
            Checking time slots…
          </p>
        )}
        {availability.error && (
          <p className="field-hint">
            Availability will be checked when you save.
          </p>
        )}
        <ErrorMessage>{full ? limitMessage : problem}</ErrorMessage>
        <div className="modal-actions">
          <Button variant="secondary" onClick={onDismiss} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || availability.loading || full}>
            {busy ? "Saving…" : "Save reading"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

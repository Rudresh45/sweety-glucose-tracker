import { useContext, useState } from "react";
import { slots } from "../constants/readings";
import { ToastContext } from "../context/contexts";
import { apiError, readingsApi } from "../services/api";
import { formatDate } from "../utils/dates";
import { ConfirmationDialog } from "./Modal";
import { ReadingForm } from "./ReadingForm";

export function ReadingDialogs({ dialog, close, today, onChange }) {
  const notify = useContext(ToastContext);
  if (!dialog) return null;

  function finish(reading, message) {
    close();
    onChange(reading);
    notify(message);
  }

  if (dialog.kind === "delete") {
    return (
      <DeleteReading
        reading={dialog.reading}
        onDismiss={close}
        onDelete={() => finish(null, "Reading deleted.")}
      />
    );
  }

  return (
    <ReadingForm
      today={today}
      initial={dialog.reading}
      onDismiss={close}
      onSave={finish}
    />
  );
}

function DeleteReading({ reading, onDismiss, onDelete }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const slot = slots.find(({ id }) => id === reading.slot);

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await readingsApi.remove(reading.id);
      onDelete();
    } catch (failure) {
      setError(apiError(failure).message);
      setBusy(false);
    }
  }

  return (
    <ConfirmationDialog
      {...{ busy, error, onDismiss }}
      onConfirm={remove}
      description={`Remove the ${slot.label} reading from ${formatDate(reading.date)}? This can’t be undone.`}
    />
  );
}

import { useEffect, useId, useRef } from "react";
import { Trash2, X } from "lucide-react";
import { Button, ErrorMessage } from "./Controls";

export function Modal({
  title,
  description,
  icon: Icon,
  tone = "teal",
  onDismiss,
  busy,
  children,
}) {
  const ref = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onDismiss();
      }}
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) onDismiss();
      }}
    >
      <div className="modal-inner">
        <div className="modal-heading">
          {Icon && (
            <span className={`icon-tile ${tone}`}>
              <Icon size={21} aria-hidden="true" />
            </span>
          )}
          <button
            type="button"
            aria-label="Close dialog"
            className="icon-button modal-close"
            disabled={busy}
            onClick={onDismiss}
          >
            <X size={21} />
          </button>
          <h2 id={titleId}>{title}</h2>
          {description && <p id={descriptionId}>{description}</p>}
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function ConfirmationDialog({
  description,
  error,
  busy,
  onDismiss,
  onConfirm,
}) {
  return (
    <Modal
      title="Delete reading?"
      icon={Trash2}
      tone="red"
      {...{ description, busy, onDismiss }}
    >
      <ErrorMessage>{error}</ErrorMessage>
      <div className="modal-actions">
        <Button variant="secondary" onClick={onDismiss} disabled={busy}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm} disabled={busy}>
          {busy ? "Deleting…" : "Delete reading"}
        </Button>
      </div>
    </Modal>
  );
}

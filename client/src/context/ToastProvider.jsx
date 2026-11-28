import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { ToastContext } from "./contexts";

function ToastNotification({ toast, dismiss }) {
  const Icon = toast.kind === "error" ? CircleAlert : CircleCheck;
  return (
    <div
      className={`toast toast-${toast.kind}`}
      role={toast.kind === "error" ? "alert" : "status"}
    >
      <Icon size={20} aria-hidden="true" />
      <span>{toast.message}</span>
      <button
        type="button"
        className="icon-button"
        aria-label="Dismiss notification"
        onClick={dismiss}
      >
        <X size={16} />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext.Provider
      value={(message, kind = "success") => setToast({ message, kind })}
    >
      {children}
      {toast && (
        <ToastNotification toast={toast} dismiss={() => setToast(null)} />
      )}
    </ToastContext.Provider>
  );
}

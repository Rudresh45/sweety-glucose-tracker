import { Inbox, LoaderCircle } from "lucide-react";
import { Button, ErrorMessage } from "./Controls";

export function LoadingSpinner({ children = "Loading…" }) {
  return (
    <div className="loading-state" role="status">
      <LoaderCircle size={22} className="spinner" aria-hidden="true" />
      {children}
    </div>
  );
}

export function EmptyState({ title, children, action, icon: Icon = Inbox }) {
  return (
    <div className="empty-state">
      <span className="icon-tile teal">
        <Icon size={23} aria-hidden="true" />
      </span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function DataFeedback({ loading, error, refresh, children }) {
  if (loading) return <LoadingSpinner />;
  if (error)
    return (
      <div className="error-state">
        <ErrorMessage>{error}</ErrorMessage>
        <Button variant="secondary" onClick={refresh}>
          Try again
        </Button>
      </div>
    );
  return children;
}

import { useContext } from "react";
import { Activity, CalendarDays, ClipboardList } from "lucide-react";
import { Link, Navigate, Outlet } from "react-router-dom";
import { Brand } from "../components/Brand";
import { DataFeedback } from "../components/Feedback";
import { AuthContext } from "../context/contexts";

export function SessionStatus({ children }) {
  const { loading, error, retry } = useContext(AuthContext);
  if (!loading && !error) return children;
  return (
    <div className="screen-status">
      <DataFeedback {...{ loading, error }} refresh={retry} />
    </div>
  );
}

export function ProtectedRoute() {
  const { session } = useContext(AuthContext);
  return (
    <SessionStatus>
      {session ? <Outlet /> : <Navigate to="/login" replace />}
    </SessionStatus>
  );
}

export function AuthLayout() {
  const { session } = useContext(AuthContext);
  return (
    <SessionStatus>
      {session ? (
        <Navigate to="/" replace />
      ) : (
        <div className="auth-layout">
          <section className="auth-aside">
            <Link to="/login" className="brand-link">
              <Brand />
            </Link>
            <div className="auth-aside-content">
              <span className="auth-activity">
                <Activity size={40} strokeWidth={1.6} aria-hidden="true" />
              </span>
              <p className="auth-aside-title">
                A clearer view of your daily readings.
              </p>
              <p className="auth-aside-copy">
                Log your blood glucose across four daily slots and review your
                readings over time.
              </p>
              <div className="auth-features">
                <span>
                  <ClipboardList size={17} aria-hidden="true" />
                  Reading history
                </span>
                <span>
                  <CalendarDays size={17} aria-hidden="true" />
                  Daily and monthly reports
                </span>
              </div>
            </div>
          </section>
          <main className="auth-main">
            <Link to="/login" className="brand-link mobile-brand">
              <Brand />
            </Link>
            <div className="auth-form">
              <Outlet />
            </div>
          </main>
        </div>
      )}
    </SessionStatus>
  );
}

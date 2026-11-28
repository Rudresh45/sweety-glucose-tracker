import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { Button, ErrorMessage, Input } from "../components/Controls";
import { DataFeedback, EmptyState } from "../components/Feedback";
import { AuthContext, ToastContext } from "../context/contexts";
import { useAsyncData } from "../hooks/useAsyncData";
import { apiError, careApi } from "../services/api";

export function CareAccessPage() {
  const access = useAsyncData(careApi.list);
  const notify = useContext(ToastContext);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function changeAccess(action, message) {
    setBusy(true);
    setError("");
    try {
      await action();
      access.refresh();
      notify(message);
    } catch (failure) {
      setError(apiError(failure).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Care access</h1>
          <p>
            Give a doctor read-only access to your reports and trends. You can
            revoke access at any time.
          </p>
        </div>
      </div>
      <section className="panel care-panel">
        <h2>Share my reports</h2>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void changeAccess(async () => {
              await careApi.grant(email.trim());
              setEmail("");
            }, "Report access granted.");
          }}
        >
          <Input
            id="doctor-email"
            type="email"
            label="Doctor account email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Button type="submit" disabled={busy}>
            Grant report access
          </Button>
        </form>
        <ErrorMessage>{error}</ErrorMessage>
      </section>
      <section className="panel care-panel">
        <h2>Doctors with access</h2>
        <DataFeedback {...access}>
          {access.data?.length ? (
            <ul className="care-list">
              {access.data.map(({ id, name }) => (
                <li key={id}>
                  <span>{name}</span>
                  <Button
                    variant="secondary"
                    disabled={busy}
                    aria-label={`Revoke access for ${name}`}
                    onClick={() =>
                      changeAccess(
                        () => careApi.revoke(id),
                        "Report access revoked.",
                      )
                    }
                  >
                    Revoke access
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="You haven’t shared your reports" />
          )}
        </DataFeedback>
      </section>
    </>
  );
}

export function PatientsPage() {
  const { session } = useContext(AuthContext);
  const patients = useAsyncData(careApi.list);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Assigned patients</h1>
          <p>
            Patients can share their reports using your doctor account email,{" "}
            {session.user.email}.
          </p>
        </div>
      </div>
      <section className="panel care-panel">
        <DataFeedback {...patients}>
          {patients.data?.length ? (
            <ul className="care-list">
              {patients.data.map(({ id, name }) => (
                <li key={id}>
                  <span>{name}</span>
                  <Link
                    className="button button-secondary"
                    to={`/patients/${id}/reports`}
                  >
                    View reports<span className="sr-only"> for {name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No assigned patients" />
          )}
        </DataFeedback>
      </section>
    </>
  );
}

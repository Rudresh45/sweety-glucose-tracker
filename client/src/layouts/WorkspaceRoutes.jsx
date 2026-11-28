import { useContext } from "react";
import { Navigate } from "react-router-dom";
import { AuthContext } from "../context/contexts";
import { Dashboard } from "../pages/Dashboard";
import { PatientsPage } from "../pages/CarePages";

export function WorkspaceHome() {
  const { session } = useContext(AuthContext);
  return session.user.role === "doctor" ? <PatientsPage /> : <Dashboard />;
}

export function AccountRoute({ role, children }) {
  const { session } = useContext(AuthContext);
  return (session.user.role ?? "patient") === role ? (
    children
  ) : (
    <Navigate to="/" replace />
  );
}

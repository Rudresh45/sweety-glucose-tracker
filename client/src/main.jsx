import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import "@fontsource-variable/dm-sans";
import "./styles.css";
import { AuthProvider } from "./context/AuthProvider";
import { ToastProvider } from "./context/ToastProvider";
import { AppLayout } from "./layouts/AppLayout";
import { AuthLayout, ProtectedRoute } from "./layouts/AuthLayout";
import { AuthPage } from "./pages/AuthPage";
import { AccountRoute, WorkspaceHome } from "./layouts/WorkspaceRoutes";
import { CareAccessPage } from "./pages/CarePages";
import { NotFound } from "./pages/NotFound";
import { ReadingsPage } from "./pages/ReadingsPage";
import { ReportsPage } from "./pages/ReportsPage";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<AuthPage key="login" />} />
              <Route
                path="/register"
                element={<AuthPage key="register" register />}
              />
            </Route>
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route index element={<WorkspaceHome />} />
                <Route
                  path="readings"
                  element={
                    <AccountRoute role="patient">
                      <ReadingsPage />
                    </AccountRoute>
                  }
                />
                <Route
                  path="reports"
                  element={
                    <AccountRoute role="patient">
                      <ReportsPage />
                    </AccountRoute>
                  }
                />
                <Route
                  path="care-access"
                  element={
                    <AccountRoute role="patient">
                      <CareAccessPage />
                    </AccountRoute>
                  }
                />
                <Route
                  path="patients/:patientId/reports"
                  element={
                    <AccountRoute role="doctor">
                      <ReportsPage />
                    </AccountRoute>
                  }
                />
              </Route>
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);

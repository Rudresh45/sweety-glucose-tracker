import { useCallback, useEffect, useState } from "react";
import { apiError, authApi, sessionExpiredEvent } from "../services/api";
import { AuthContext } from "./contexts";

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [state, setState] = useState({ loading: true, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    authApi
      .me(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setSession(result);
          setState({ loading: false, error: null });
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setState({
            loading: false,
            error:
              error.response?.status === 401 ? null : apiError(error).message,
          });
        }
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    const expire = () => setSession(null);
    window.addEventListener(sessionExpiredEvent, expire);
    return () => window.removeEventListener(sessionExpiredEvent, expire);
  }, []);

  const retry = useCallback(() => {
    setState({ loading: true, error: null });
    setAttempt((value) => value + 1);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        ...state,
        retry,
        login: async (values) => setSession(await authApi.login(values)),
        logout: async () => {
          await authApi.logout();
          setSession(null);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

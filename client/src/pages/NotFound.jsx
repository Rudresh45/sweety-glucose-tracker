import { Link } from "react-router-dom";
import { Brand } from "../components/Brand";

export function NotFound() {
  return (
    <main className="not-found">
      <Brand />
      <div>
        <p className="not-found-code">404</p>
        <h1>Page not found</h1>
        <p>Check the address or return to the dashboard.</p>
      </div>
      <Link to="/" className="button button-primary">
        Go to dashboard
      </Link>
    </main>
  );
}

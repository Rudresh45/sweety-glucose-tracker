import { useContext, useEffect, useRef, useState } from "react";
import {
  Activity,
  ChartNoAxesCombined,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Brand } from "../components/Brand";
import { AuthContext, ToastContext } from "../context/contexts";
import { apiError } from "../services/api";

const patientLinks = [
  { href: "/", text: "Dashboard", icon: LayoutDashboard },
  { href: "/readings", text: "My Readings", icon: Activity },
  { href: "/reports", text: "Reports", icon: ChartNoAxesCombined },
  { href: "/care-access", text: "Care access", icon: ShieldCheck },
];
const doctorLinks = [{ href: "/", text: "Assigned patients", icon: Users }];

function Sidebar({ links, close, logout, signingOut }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        {close && (
          <button
            type="button"
            className="icon-button nav-close"
            aria-label="Close menu"
            onClick={close}
          >
            <X size={22} />
          </button>
        )}
        <Link
          to="/"
          className="brand-link"
          aria-label="Sweety home"
          onClick={close}
        >
          <Brand />
        </Link>
      </div>
      <nav className="primary-nav" aria-label="Main navigation">
        {links.map(({ href, text, icon: Icon }) => (
          <NavLink key={href} to={href} end={href === "/"} onClick={close}>
            <Icon size={19} aria-hidden="true" />
            <span>{text}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <button
          className="logout-button"
          type="button"
          disabled={signingOut}
          onClick={logout}
        >
          <LogOut size={19} aria-hidden="true" />
          {signingOut ? "Signing out…" : "Log out"}
        </button>
      </div>
    </aside>
  );
}

function MobileSidebar({ links, open, close, logout, signingOut }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sidebar-dialog"
      id="app-sidebar"
      aria-label="Main menu"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <Sidebar {...{ links, close, logout, signingOut }} />
    </dialog>
  );
}

function Header({ user, title, open, toggle }) {
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((name) => Array.from(name)[0])
    .join("")
    .toUpperCase();
  return (
    <header className="topbar">
      <div className="topbar-title">
        <button
          className="icon-button menu-toggle"
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={open}
          aria-controls="app-sidebar"
          onClick={toggle}
        >
          <Menu size={23} />
        </button>
        <span>{title}</span>
      </div>
      <div className="profile">
        <span className="avatar" aria-hidden="true">
          {initials}
        </span>
        <span>{user.name}</span>
      </div>
    </header>
  );
}

export function AppLayout() {
  const { session, logout } = useContext(AuthContext);
  const notify = useContext(ToastContext);
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { pathname } = useLocation();
  const links = session.user.role === "doctor" ? doctorLinks : patientLinks;
  const title =
    links.find(({ href }) => href === pathname)?.text ?? "Patient reports";
  const close = () => setOpen(false);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 800px)");
    const onResize = (event) => {
      if (!event.matches) setOpen(false);
    };
    mobile.addEventListener("change", onResize);
    return () => mobile.removeEventListener("change", onResize);
  }, []);

  async function signOut() {
    setSigningOut(true);
    try {
      await logout();
      notify("You’ve been logged out.");
    } catch (error) {
      notify(apiError(error).message, "error");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="app-shell">
      <Sidebar {...{ links, signingOut }} logout={signOut} />
      <MobileSidebar {...{ links, open, close, signingOut }} logout={signOut} />
      <div className="workspace">
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <Header
          user={session.user}
          {...{ title, open }}
          toggle={() => setOpen(!open)}
        />
        <main className="content" id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

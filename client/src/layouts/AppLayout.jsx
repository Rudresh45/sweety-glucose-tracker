import { useContext, useEffect, useRef, useState } from "react";
import {
  Activity,
  ChartNoAxesCombined,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Brand } from "../components/Brand";
import { AuthContext, ToastContext } from "../context/contexts";
import { apiError } from "../services/api";

const links = [
  { href: "/", text: "Dashboard", icon: LayoutDashboard },
  { href: "/readings", text: "My Readings", icon: Activity },
  { href: "/reports", text: "Reports", icon: ChartNoAxesCombined },
];

function Sidebar({ open, close, logout, signingOut, closeButton }) {
  return (
    <aside className={`sidebar ${open ? "sidebar-open" : ""}`} id="app-sidebar">
      <div className="sidebar-top">
        <Link
          to="/"
          className="brand-link"
          aria-label="Sweety dashboard"
          onClick={close}
        >
          <Brand />
        </Link>
        <button
          ref={closeButton}
          type="button"
          className="icon-button nav-close"
          aria-label="Close menu"
          onClick={close}
        >
          <X size={22} />
        </button>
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

function Header({ user, title, open, toggle, menuButton }) {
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
          ref={menuButton}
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
  const menuButton = useRef(null);
  const closeButton = useRef(null);
  const wasOpen = useRef(false);
  const { pathname } = useLocation();
  const title = links.find(({ href }) => href === pathname)?.text ?? "Sweety";
  const close = () => setOpen(false);

  useEffect(() => {
    if (open) closeButton.current.focus();
    else if (wasOpen.current) menuButton.current.focus();
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 801px)");
    const onResize = (event) => {
      if (event.matches) setOpen(false);
    };
    desktop.addEventListener("change", onResize);
    return () => desktop.removeEventListener("change", onResize);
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
    <div
      className="app-shell"
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
    >
      {open && (
        <button
          type="button"
          className="nav-overlay"
          aria-label="Close navigation"
          tabIndex={-1}
          onClick={close}
        />
      )}
      <Sidebar {...{ open, close, signingOut, closeButton }} logout={signOut} />
      <div className="workspace" inert={open}>
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <Header
          user={session.user}
          {...{ title, open, menuButton }}
          toggle={() => setOpen(!open)}
        />
        <main className="content" id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import { useState } from "react";
import { Navigate, NavLink, Outlet, Route, Routes, useNavigate } from "react-router-dom";

import { AuthProvider, useAuth } from "./context/auth-context";
import { signOut } from "./services/firebase/auth";
import {
  AppointmentsPage,
  DashboardPage,
  ForgotPasswordPage,
  InventoryPage,
  LoginPage,
  ProfilePage,
  RecordsPage,
} from "./web/pages";

function LoadingScreen() {
  return (
    <main className="loading-screen">
      <div className="spinner-border text-rose" role="status">
        <span className="visually-hidden">Cargando…</span>
      </div>
    </main>
  );
}

function ProtectedRoutes() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;
  if (!user) return <Navigate to="/sign-in" replace />;
  return <Outlet />;
}

function PublicRoutes() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}

function AppShell() {
  const { user, profile, accountProfile } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const displayName =
    accountProfile?.nombre_completo ||
    profile?.nombre ||
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "Yassira";

  async function handleSignOut() {
    try {
      await signOut();
      navigate("/sign-in", { replace: true });
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "No se pudo cerrar sesión.");
    }
  }

  const navigation = [
    { to: "/", label: "Inicio", icon: "⌂", end: true },
    { to: "/agenda", label: "Agenda", icon: "▦" },
    { to: "/clientes", label: "Clientes", icon: "♙" },
    { to: "/servicios", label: "Servicios", icon: "✂" },
    { to: "/inventario", label: "Inventario", icon: "▣" },
    { to: "/perfil", label: "Perfil", icon: "⚙" },
  ];

  return (
    <div className="app-shell">
      <header className="mobile-topbar">
        <NavLink className="brand-lockup" to="/" onClick={() => setSidebarOpen(false)}>
          <span className="brand-mark">Y</span>
          <span>
            <span className="brand-name">Yassira Studio</span>
            <span className="brand-caption">BEAUTY &amp; CARE</span>
          </span>
        </NavLink>
        <button
          className="sidebar-toggle"
          type="button"
          aria-label={sidebarOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={sidebarOpen}
          onClick={() => setSidebarOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
      </header>
      {sidebarOpen ? (
        <button
          className="sidebar-backdrop"
          aria-label="Cerrar menú"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}
      <aside className={`app-sidebar${sidebarOpen ? " app-sidebar-open" : ""}`}>
        <NavLink className="brand-lockup sidebar-brand" to="/" onClick={() => setSidebarOpen(false)}>
          <span className="brand-mark">Y</span>
          <span>
            <span className="brand-name">Yassira Studio</span>
            <span className="brand-caption">BEAUTY &amp; CARE</span>
          </span>
        </NavLink>
        <div className="sidebar-section-label">MENÚ PRINCIPAL</div>
        <nav className="sidebar-nav" aria-label="Navegación principal">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `sidebar-link${isActive ? " active" : ""}`
              }
            >
              <span className="sidebar-icon" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
              {item.to === "/agenda" ? <span className="sidebar-link-arrow">›</span> : null}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-account">
            <span className="sidebar-avatar">{displayName.trim().charAt(0).toUpperCase() || "Y"}</span>
            <span className="sidebar-account-copy">
              <strong>{displayName}</strong>
              <small>{user?.email || "Cuenta del estudio"}</small>
            </span>
          </div>
          <button className="sidebar-signout" onClick={handleSignOut}>
            <span aria-hidden="true">↪</span>
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="app-main">
        <div className="container-fluid app-container page-container">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicRoutes />}>
        <Route path="/sign-in" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>
      <Route element={<ProtectedRoutes />}>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="/agenda" element={<AppointmentsPage />} />
          <Route path="/clientes" element={<RecordsPage type="clients" />} />
          <Route path="/servicios" element={<RecordsPage type="services" />} />
          <Route path="/inventario" element={<InventoryPage />} />
          <Route path="/perfil" element={<ProfilePage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

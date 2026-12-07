import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { doc, updateDoc } from "firebase/firestore";

import logo from "../../assets/images/Yassi.png";
import { useAuth } from "../context/auth-context";
import {
  cancelAppointment,
  completeAppointment,
  deleteAppointment,
  listAppointments,
  saveAppointment,
} from "../services/firebase/appointments";
import { signIn, resetPassword } from "../services/firebase/auth";
import { getDashboardSummary } from "../services/firebase/dashboard";
import { db } from "../services/firebase/firestore";
import { deleteRecord, listRecords, saveRecord } from "../services/firebase/records";
import {
  isValidEmail,
  isValidPersonName,
  normalizeEmail,
  sanitizeDecimal,
  sanitizeDigits,
  sanitizeLetters,
} from "../utils/form-validation";

const RECORD_TYPES = {
  clients: {
    collectionName: "clientes",
    title: "Clientes",
    description: "Guarda y actualiza la información de tus clientes.",
    singular: "cliente",
    emptyTitle: "Aún no hay clientes",
    fields: [
      { name: "nombre", label: "Nombre completo", required: true, inputFilter: "letters" },
      { name: "telefono", label: "Teléfono", type: "phone", required: true },
      { name: "correo", label: "Correo electrónico", type: "email" },
      { name: "notas", label: "Notas", type: "textarea" },
    ],
    secondaryText: (record) => record.telefono || record.correo || "",
  },
  services: {
    collectionName: "servicios",
    title: "Servicios",
    description: "Mantén actualizado el catálogo y los valores que usa la agenda.",
    singular: "servicio",
    emptyTitle: "Aún no hay servicios",
    fields: [
      { name: "nombre", label: "Nombre del servicio", required: true },
      { name: "categoria", label: "Categoría", type: "category", required: true },
      { name: "descripcion", label: "Descripción", type: "textarea" },
      { name: "duracion_minutos", label: "Duración (minutos)", type: "number", min: 1, integer: true, required: true, defaultValue: 30 },
      { name: "precio", label: "Precio", type: "number", min: 0, required: true, defaultValue: 0 },
      { name: "activo", label: "Servicio activo", type: "boolean", defaultValue: true },
    ],
    filterField: "categoria",
    secondaryText: (record) =>
      `${record.categoria || "Sin categoría"} · ${record.duracion_minutos || 0} min · C$${Number(record.precio || 0).toFixed(2)}`,
  },
  inventory: {
    collectionName: "inventario",
    title: "Inventario",
    description: "Registra productos y monitorea las existencias del estudio.",
    singular: "producto",
    emptyTitle: "Aún no hay productos",
    fields: [
      { name: "nombre", label: "Nombre del producto", required: true },
      { name: "unidad", label: "Unidad (piezas, ml, etc.)", required: true },
      { name: "cantidad", label: "Existencias", type: "number", min: 0, required: true, defaultValue: 0 },
      { name: "stock_minimo", label: "Avisar al llegar a", type: "number", min: 0, required: true, defaultValue: 0 },
      { name: "observaciones", label: "Observaciones", type: "textarea" },
    ],
    secondaryText: (record) =>
      `${record.cantidad ?? 0} ${record.unidad || ""} · mínimo ${record.stock_minimo ?? 0}`,
  },
};

const STATUS_LABELS = {
  pendiente: "Pendiente",
  confirmada: "Confirmada",
  en_proceso: "En proceso",
  completada: "Atendida",
  cancelada: "Cancelada",
};
const CALENDAR_WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function localDateString(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function normalizeSearchText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();
}

function formatLongDate(value) {
  const formatted = new Date(`${value}T00:00:00`).toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function PageHeader({ eyebrow, title, description, action }) {
  return (
    <div className="page-header">
      <div>
        <div className="eyebrow">{eyebrow || "YASSIRA STUDIO"}</div>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

function ErrorAlert({ children }) {
  return children ? <div className="alert alert-danger" role="alert">{children}</div> : null;
}

function Modal({ title, children, onClose, wide = false }) {
  useEffect(() => {
    function closeOnEscape(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <>
      <div className="modal-backdrop show" onMouseDown={onClose} />
      <div className="modal d-block" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}>
        <div className={`modal-dialog modal-dialog-centered modal-dialog-scrollable${wide ? " modal-lg" : ""}`}>
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title fs-5">{title}</h2>
              <button type="button" className="btn-close" aria-label="Cerrar" onClick={onClose} />
            </div>
            {children}
          </div>
        </div>
      </div>
    </>
  );
}

export function LoginPage() {
  const { configurationError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail) || !password) {
      setError("Ingresa tu correo y contraseña.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await signIn(cleanEmail, password);
    } catch (signInError) {
      setError(
        signInError instanceof Error && signInError.message === "Cuenta inactiva"
          ? signInError.message
          : "No fue posible iniciar sesión. Revisa tus datos.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="card auth-card">
        <img className="auth-logo" src={logo} alt="Logotipo de Yassira Beauty Studio" />
        <h1>Iniciar sesión</h1>
        <p className="text-secondary text-center mb-4">Administra tu estudio desde cualquier navegador.</p>
        <ErrorAlert>{configurationError}</ErrorAlert>
        <form onSubmit={handleSubmit}>
          <label className="form-label" htmlFor="login-email">Correo electrónico</label>
          <input
            id="login-email"
            className="form-control mb-3"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(normalizeEmail(event.target.value))}
            placeholder="correo@ejemplo.com"
            required
          />
          <label className="form-label" htmlFor="login-password">Contraseña</label>
          <input
            id="login-password"
            className="form-control mb-3"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Tu contraseña"
            required
          />
          {error && !configurationError ? <ErrorAlert>{error}</ErrorAlert> : null}
          <button className="btn btn-primary w-100 py-2" disabled={submitting || Boolean(configurationError)}>
            {submitting ? "Ingresando…" : "Entrar"}
          </button>
        </form>
        <Link className="auth-link" to="/forgot-password">¿Olvidaste tu contraseña?</Link>
        <details className="ios-install-guide">
          <summary>Instalar en iPhone</summary>
          <ol>
            <li>Abre esta página en Safari.</li>
            <li>Toca <strong>Compartir</strong> y luego <strong>Añadir a pantalla de inicio</strong>.</li>
            <li>Confirma con <strong>Añadir</strong>.</li>
          </ol>
        </details>
      </section>
    </main>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      setError("Ingresa un correo electrónico válido.");
      return;
    }
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      await resetPassword(cleanEmail);
      setMessage("Revisa tu correo para restablecer la contraseña.");
    } catch {
      setError("No fue posible enviar el correo. Revisa el dato ingresado.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="card auth-card">
        <div className="eyebrow text-center">YASSIRA STUDIO</div>
        <h1>Recuperar contraseña</h1>
        <p className="text-secondary text-center mb-4">Te enviaremos un enlace para restablecerla.</p>
        {error ? <ErrorAlert>{error}</ErrorAlert> : null}
        {message ? <div className="alert alert-success">{message}</div> : null}
        <form onSubmit={handleSubmit}>
          <label className="form-label" htmlFor="reset-email">Correo electrónico</label>
          <input
            id="reset-email"
            className="form-control mb-3"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(normalizeEmail(event.target.value))}
            required
          />
          <button className="btn btn-primary w-100 py-2" disabled={submitting}>
            {submitting ? "Enviando…" : "Enviar enlace"}
          </button>
        </form>
        <Link className="auth-link" to="/sign-in">Volver a iniciar sesión</Link>
      </section>
    </main>
  );
}

export function DashboardPage() {
  const { user, profile, accountProfile, accountProfileError } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const displayName =
    accountProfile?.nombre_completo ||
    profile?.nombre ||
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "Yassira";
  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setSummary(await getDashboardSummary());
    } catch (loadError) {
      setSummary(null);
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las citas.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getDashboardSummary()
      .then((result) => {
        if (active) setSummary(result);
      })
      .catch((loadError) => {
        if (!active) return;
        setSummary(null);
        setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las citas.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const date = new Date();
  const greeting = date.getHours() < 12 ? "Buenos días" : date.getHours() < 19 ? "Buenas tardes" : "Buenas noches";
  const metrics = [
    ["Citas de hoy", summary?.appointmentsToday, "Citas no canceladas"],
    ["Pendientes", summary?.pending, "Por atender hoy"],
    ["Completadas", summary?.completed, "Finalizadas hoy"],
    ["Ingresos del día", summary ? `C$${summary.revenue.toFixed(2)}` : undefined, "De citas completadas"],
  ];

  return (
    <>
      <div className="welcome-panel">
        <div>
          <div className="eyebrow">YASSIRA STUDIO · PANEL DE CONTROL</div>
          <h1>¡{greeting}, {displayName}!</h1>
          <p>{date.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <div className="d-flex gap-2">
          <button className="btn btn-outline-secondary" onClick={loadSummary}>Actualizar</button>
          <Link className="btn btn-primary" to="/agenda">＋ Nueva cita</Link>
        </div>
      </div>
      {accountProfileError ? <div className="alert alert-warning">{accountProfileError}</div> : null}
      <ErrorAlert>{error}</ErrorAlert>
      <div className="row g-3 mb-4">
        {metrics.map(([title, value, note]) => (
          <div className="col-6 col-xl-3" key={title}>
            <div className="card metric-card h-100">
              <div className="metric-value">{loading ? "…" : value ?? "—"}</div>
              <div className="metric-title">{title}</div>
              <div className="metric-note">{note}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="section-heading">
        <div>
          <h2>Próximas citas</h2>
          <p>Tu agenda más cercana, en un solo lugar.</p>
        </div>
        <Link to="/agenda">Ver agenda ›</Link>
      </div>
      {loading ? (
        <div className="text-center py-5"><div className="spinner-border text-rose" role="status" /></div>
      ) : summary?.upcoming?.length ? (
        <div className="row g-3">
          {summary.upcoming.map((appointment) => (
            <div className="col-12 col-lg-4" key={appointment.id}>
              <div className="card appointment-preview h-100">
                <div className="d-flex justify-content-between gap-2">
                  <strong>{appointment.hora_inicio} · {appointment.fecha}</strong>
                  <span className={`badge status-${appointment.estado || "pendiente"}`}>
                    {STATUS_LABELS[appointment.estado] || "Pendiente"}
                  </span>
                </div>
                <h3>{appointment.nombre_cliente || "Cliente"}</h3>
                <p>{(appointment.servicios || []).map((item) => item.nombre).join(", ")}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-panel">
          <h3>No hay próximas citas</h3>
          <p>Cuando registres una cita aparecerá aquí.</p>
          <Link className="btn btn-primary" to="/agenda">Registrar cita</Link>
        </div>
      )}
    </>
  );
}

function getDefaultForm(fields) {
  return Object.fromEntries(fields.map((field) => [
    field.name,
    field.type === "boolean" ? field.defaultValue !== false : String(field.defaultValue ?? ""),
  ]));
}

function recordToForm(fields, record) {
  return Object.fromEntries(fields.map((field) => {
    const value = record[field.name];
    if (field.type === "boolean") return [field.name, value !== false];
    return [field.name, value === undefined || value === null ? "" : String(value)];
  }));
}

function filterInput(field, value) {
  if (field.type === "phone") return sanitizeDigits(value, 15);
  if (field.type === "email") return normalizeEmail(value);
  if (field.type === "number") return field.integer ? sanitizeDigits(value) : sanitizeDecimal(value);
  if (field.inputFilter === "letters") return sanitizeLetters(value);
  return value;
}

function serializeRecord(fields, form) {
  const values = {};
  for (const field of fields) {
    const value = form[field.name];
    if (field.required && !String(value ?? "").trim()) {
      throw new Error(`Completa el campo ${field.label.toLowerCase()}.`);
    }
    if (field.type === "boolean") {
      values[field.name] = Boolean(value);
    } else if (field.type === "number") {
      if (!String(value ?? "").trim()) {
        values[field.name] = null;
        continue;
      }
      const number = Number(value);
      if (
        !Number.isFinite(number) ||
        (field.min !== undefined && number < field.min) ||
        (field.integer && !Number.isInteger(number))
      ) {
        throw new Error(`Revisa el valor de ${field.label.toLowerCase()}.`);
      }
      values[field.name] = number;
    } else if (field.type === "email") {
      const email = normalizeEmail(value);
      if (email && !isValidEmail(email)) throw new Error("Ingresa un correo válido.");
      values[field.name] = email;
    } else if (field.type === "phone") {
      const phone = sanitizeDigits(value, 15);
      if (phone && (phone.length < 7 || phone.length > 15)) {
        throw new Error("Ingresa un teléfono válido (de 7 a 15 dígitos).");
      }
      values[field.name] = phone;
    } else {
      const text = String(value || "").trim();
      if (field.inputFilter === "letters" && text && !isValidPersonName(text)) {
        throw new Error(`Usa solo letras en ${field.label.toLowerCase()}.`);
      }
      values[field.name] = text;
    }
  }
  return values;
}

export function RecordsPage({ type = "clients" }) {
  const config = RECORD_TYPES[type];
  return <RecordManager key={type} config={config} />;
}

export function InventoryPage() {
  return <RecordManager config={RECORD_TYPES.inventory} />;
}

function RecordManager({ config }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [categoryRecords, setCategoryRecords] = useState([]);
  const [categoryName, setCategoryName] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [categorySaving, setCategorySaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(() => getDefaultForm(config.fields));
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextRecords, nextCategories] = await Promise.all([
        listRecords(config.collectionName),
        config.collectionName === "servicios"
          ? listRecords("categorias_servicios")
          : Promise.resolve([]),
      ]);
      setRecords(nextRecords);
      setCategoryRecords(nextCategories);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los datos.");
    } finally {
      setLoading(false);
    }
  }, [config.collectionName]);

  useEffect(() => {
    let active = true;
    Promise.all([
      listRecords(config.collectionName),
      config.collectionName === "servicios"
        ? listRecords("categorias_servicios")
        : Promise.resolve([]),
    ])
      .then(([nextRecords, nextCategories]) => {
        if (!active) return;
        setRecords(nextRecords);
        setCategoryRecords(nextCategories);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los datos.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [config.collectionName]);

  const categories = useMemo(() => [...new Set(
    records.map((record) => String(record[config.filterField] || "").trim()).filter(Boolean),
  )].sort((a, b) => a.localeCompare(b, "es")), [config.filterField, records]);
  const serviceCategoryOptions = useMemo(() => {
    const options = new Map();
    categoryRecords
      .filter((record) => record.activo !== false)
      .forEach((record) => {
        const name = String(record.nombre || "").trim();
        if (name) options.set(name.toLocaleLowerCase(), name);
      });
    records.forEach((record) => {
      const name = String(record.categoria || "").trim();
      if (name && !options.has(name.toLocaleLowerCase())) {
        options.set(name.toLocaleLowerCase(), name);
      }
    });
    return Array.from(options.values()).sort((a, b) => a.localeCompare(b, "es"));
  }, [categoryRecords, records]);
  const filteredRecords = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return records.filter((record) => {
      const matchesCategory = !category || record[config.filterField] === category;
      const searchable = `${record.nombre || ""} ${config.secondaryText?.(record) || ""}`.toLocaleLowerCase();
      return matchesCategory && (!query || searchable.includes(query));
    });
  }, [category, config, records, search]);

  function openForm(record) {
    setEditing(record || null);
    setForm(record ? recordToForm(config.fields, record) : getDefaultForm(config.fields));
    setFormError("");
    setFormOpen(true);
  }

  async function submitForm(event) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const values = serializeRecord(config.fields, form);
      await saveRecord(config.collectionName, editing?.id, values);
      setFormOpen(false);
      setEditing(null);
      await reload();
    } catch (saveError) {
      setFormError(saveError instanceof Error ? saveError.message : "No se pudo guardar el registro.");
    } finally {
      setSaving(false);
    }
  }

  async function removeRecord(record) {
    if (!window.confirm(`¿Eliminar ${record.nombre || config.singular}? Esta acción no se puede deshacer.`)) return;
    setError("");
    try {
      await deleteRecord(config.collectionName, record.id);
      await reload();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "No se pudo eliminar el registro.");
    }
  }

  async function createCategory(event) {
    event.preventDefault();
    const cleanName = categoryName.trim().replace(/\s+/g, " ");
    if (!cleanName) {
      setCategoryError("Escribe el nombre de la categoría.");
      return;
    }
    if (categoryRecords.some((item) => item.nombre?.trim().toLocaleLowerCase() === cleanName.toLocaleLowerCase())) {
      setCategoryError("Ya existe una categoría con ese nombre.");
      return;
    }
    setCategorySaving(true);
    setCategoryError("");
    try {
      await saveRecord("categorias_servicios", undefined, { nombre: cleanName, activo: true });
      setCategoryName("");
      await reload();
    } catch (saveError) {
      setCategoryError(saveError instanceof Error ? saveError.message : "No se pudo guardar la categoría.");
    } finally {
      setCategorySaving(false);
    }
  }

  async function removeCategory(categoryRecord) {
    if (!window.confirm(`¿Borrar la categoría "${categoryRecord.nombre}"?`)) return;
    setCategoryError("");
    try {
      const currentServices = await listRecords("servicios");
      const categoryInUse = currentServices.some(
        (record) => String(record.categoria || "").trim().toLocaleLowerCase() ===
          String(categoryRecord.nombre || "").trim().toLocaleLowerCase(),
      );
      if (categoryInUse) {
        setCategoryError("No se puede borrar esta categoría porque hay servicios que la utilizan.");
        return;
      }
      await deleteRecord("categorias_servicios", categoryRecord.id);
      await reload();
    } catch (deleteError) {
      setCategoryError(deleteError instanceof Error ? deleteError.message : "No se pudo borrar la categoría.");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="YASSIRA STUDIO · ADMINISTRACIÓN"
        title={config.title}
        description={config.description}
        action={<button className="btn btn-primary" onClick={() => openForm(null)}>＋ Agregar {config.singular}</button>}
      />
      <ErrorAlert>{error}</ErrorAlert>
      <div className="card records-card">
        <div className="records-toolbar">
          <input
            className="form-control"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={config.title === "Servicios" ? "Buscar por nombre o categoría…" : "Buscar…"}
            aria-label={`Buscar ${config.title.toLowerCase()}`}
          />
          {config.filterField ? (
            <select className="form-select category-filter" value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filtrar por categoría">
              <option value="">Todas las categorías</option>
              {categories.map((item) => <option key={item}>{item}</option>)}
            </select>
          ) : null}
        </div>
        {loading ? (
          <div className="text-center p-5"><div className="spinner-border text-rose" role="status" /></div>
        ) : filteredRecords.length ? (
          <div className="records-table-wrap">
            <table className="table records-table align-middle mb-0">
              <thead><tr><th>{config.title === "Inventario" ? "Producto" : "Nombre"}</th><th>Detalles</th><th className="text-end">Acciones</th></tr></thead>
              <tbody>
                {filteredRecords.map((record) => (
                  <tr key={record.id}>
                    <td data-label={config.title === "Inventario" ? "Producto" : "Nombre"} className="fw-semibold">{record.nombre || config.singular}{record.activo === false ? <span className="badge text-bg-secondary ms-2">Inactivo</span> : null}</td>
                    <td data-label="Detalles" className="text-secondary">{config.secondaryText?.(record)}</td>
                    <td data-label="Acciones" className="text-end text-nowrap">
                      <div className="records-table-actions">
                        <button className="btn btn-sm btn-outline-secondary" onClick={() => openForm(record)}>
                          <svg className="record-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                            <path d="m15.5 5.5 3 3" />
                            <path d="M4 20l4.25-.85L19 8.4a2.12 2.12 0 0 0-3-3L5.25 16.15 4 20Z" />
                          </svg>
                          Editar
                        </button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => removeRecord(record)}>
                          <svg className="record-action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                            <path d="M3 6h18" />
                            <path d="M8 6V4h8v2" />
                            <path d="m19 6-1 14H6L5 6" />
                            <path d="M10 11v5M14 11v5" />
                          </svg>
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-panel">
            <h2>{records.length ? "No hay resultados" : config.emptyTitle}</h2>
            <p>{records.length ? "Prueba con otro término o limpia el filtro." : "Agrega un registro para comenzar."}</p>
            {!records.length ? <button className="btn btn-primary" onClick={() => openForm(null)}>Agregar {config.singular}</button> : null}
          </div>
        )}
      </div>
      {config.collectionName === "servicios" ? (
        <section className="card category-manager-card">
          <div className="category-manager-heading">
            <div>
              <h2>Categorías</h2>
              <p>Las categorías en uso no se pueden borrar.</p>
            </div>
          </div>
          <form className="category-create-form" onSubmit={createCategory}>
            <input
              className="form-control"
              maxLength={40}
              value={categoryName}
              onChange={(event) => setCategoryName(event.target.value)}
              placeholder="Nombre de la nueva categoría"
              aria-label="Nombre de la nueva categoría"
            />
            <button type="submit" className="btn btn-primary" disabled={categorySaving}>
              {categorySaving ? "Guardando…" : "Agregar categoría"}
            </button>
          </form>
          <ErrorAlert>{categoryError}</ErrorAlert>
          {categoryRecords.length ? (
            <div className="category-list">
              {categoryRecords.map((item) => {
                const inUse = records.some(
                  (record) => String(record.categoria || "").trim().toLocaleLowerCase() ===
                    String(item.nombre || "").trim().toLocaleLowerCase(),
                );
                return (
                  <div className="category-row" key={item.id}>
                    <span>
                      <strong>{item.nombre || "Sin nombre"}</strong>
                      {inUse ? <small>En uso</small> : null}
                      {item.activo === false ? <small>Inactiva</small> : null}
                    </span>
                    <button
                      className="btn btn-sm btn-outline-danger"
                      disabled={inUse}
                      onClick={() => removeCategory(item)}
                    >
                      Borrar
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="category-empty">Todavía no hay categorías guardadas.</p>
          )}
        </section>
      ) : null}

      {formOpen ? (
        <Modal title={`${editing ? "Editar" : "Nuevo"} ${config.singular}`} onClose={() => { setFormOpen(false); setEditing(null); setFormError(""); }} wide>
          <form onSubmit={submitForm}>
            <div className="modal-body">
              <div className="row g-3">
                {config.fields.map((field) => (
                  <div className={field.type === "textarea" ? "col-12" : "col-12 col-md-6"} key={field.name}>
                    {field.type === "boolean" ? (
                      <div className="form-check form-switch mt-4">
                        <input
                          className="form-check-input"
                          id={`field-${field.name}`}
                          type="checkbox"
                          checked={Boolean(form[field.name])}
                          onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.checked }))}
                        />
                        <label className="form-check-label" htmlFor={`field-${field.name}`}>{field.label}</label>
                      </div>
                    ) : (
                      <>
                        <label className="form-label" htmlFor={`field-${field.name}`}>{field.label}{field.required ? " *" : ""}</label>
                        {field.type === "category" ? (
                          <select
                            id={`field-${field.name}`}
                            className="form-select"
                            required={field.required}
                            value={form[field.name]}
                            onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))}
                          >
                            <option value="">Seleccionar categoría</option>
                            {serviceCategoryOptions.map((item) => <option key={item} value={item}>{item}</option>)}
                          </select>
                        ) : field.type === "textarea" ? (
                          <textarea
                            id={`field-${field.name}`}
                            className="form-control"
                            rows="3"
                            value={form[field.name]}
                            onChange={(event) => setForm((current) => ({ ...current, [field.name]: event.target.value }))}
                          />
                        ) : (
                          <input
                            id={`field-${field.name}`}
                            className="form-control"
                            type={field.type === "number" ? "number" : field.type === "email" ? "email" : "text"}
                            min={field.min}
                            step={field.integer ? "1" : field.type === "number" ? "0.01" : undefined}
                            required={field.required}
                            value={form[field.name]}
                            onChange={(event) => setForm((current) => ({ ...current, [field.name]: filterInput(field, event.target.value) }))}
                          />
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
              <ErrorAlert>{formError}</ErrorAlert>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={() => { setFormOpen(false); setEditing(null); setFormError(""); }}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Guardando…" : "Guardar"}</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}

function AppointmentCalendar({ value, markedDates, onSelect }) {
  const selectedDate = new Date(`${value}T00:00:00`);
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  );
  const days = useMemo(() => {
    const first = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth(),
      1,
    );
    const offset = (first.getDay() + 6) % 7;
    const count = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + 1,
      0,
    ).getDate();
    const cells = [
      ...Array(offset).fill(null),
      ...Array.from({ length: count }, (_, index) => index + 1),
    ];
    while (cells.length % 7) cells.push(null);
    return cells;
  }, [visibleMonth]);
  const monthLabel = visibleMonth.toLocaleDateString("es-MX", {
    month: "long",
    year: "numeric",
  });

  function changeMonth(amount) {
    setVisibleMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + amount, 1),
    );
  }

  return (
    <div className="appointment-calendar" aria-label="Calendario de citas">
      <div className="appointment-calendar-header">
        <button
          type="button"
          className="appointment-calendar-nav"
          aria-label="Mes anterior"
          onClick={() => changeMonth(-1)}>
          ‹
        </button>
        <strong>{monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}</strong>
        <button
          type="button"
          className="appointment-calendar-nav"
          aria-label="Mes siguiente"
          onClick={() => changeMonth(1)}>
          ›
        </button>
      </div>
      <div className="appointment-calendar-grid">
        {CALENDAR_WEEKDAYS.map((weekday) => (
          <span className="appointment-calendar-weekday" key={weekday}>
            {weekday}
          </span>
        ))}
        {days.map((day, index) => {
          if (day === null) {
            return <span className="appointment-calendar-empty" key={`empty-${index}`} />;
          }
          const date = new Date(
            visibleMonth.getFullYear(),
            visibleMonth.getMonth(),
            day,
          );
          const dateValue = localDateString(date);
          const marked = markedDates.has(dateValue);
          return (
            <button
              type="button"
              className={`appointment-calendar-day${dateValue === value ? " is-selected" : ""}`}
              key={dateValue}
              aria-label={`${date.toLocaleDateString("es-MX", { dateStyle: "full" })}${marked ? ", tiene citas" : ""}`}
              aria-pressed={dateValue === value}
              onClick={() => onSelect(dateValue)}>
              {day}
              {marked ? <span className="appointment-calendar-dot" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
      <small className="appointment-calendar-legend">• Días con citas</small>
    </div>
  );
}

export function AppointmentsPage() {
  const { user, profile, accountProfile } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [clients, setClients] = useState([]);
  const [services, setServices] = useState([]);
  const [dateFilter, setDateFilter] = useState(localDateString());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSearch, setClientSearch] = useState("");
  const [serviceIds, setServiceIds] = useState([]);
  const [serviceSearch, setServiceSearch] = useState("");
  const [date, setDate] = useState(localDateString());
  const [startTime, setStartTime] = useState("");
  const [status, setStatus] = useState("pendiente");
  const [notes, setNotes] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextAppointments, nextClients, nextServices] = await Promise.all([
        listAppointments(),
        listRecords("clientes"),
        listRecords("servicios"),
      ]);
      setAppointments(nextAppointments);
      setClients(nextClients);
      setServices(nextServices);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la agenda.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([listAppointments(), listRecords("clientes"), listRecords("servicios")])
      .then(([nextAppointments, nextClients, nextServices]) => {
        if (!active) return;
        setAppointments(nextAppointments);
        setClients(nextClients);
        setServices(nextServices);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la agenda.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const selectedServices = useMemo(
    () => services.filter((service) => serviceIds.includes(service.id)),
    [serviceIds, services],
  );
  const duration = selectedServices.reduce((total, service) => total + Number(service.duracion_minutos || 0), 0);
  const price = selectedServices.reduce((total, service) => total + Number(service.precio || 0), 0);
  const endTime = startTime && duration
    ? `${String(Math.floor((Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3, 5)) + duration) / 60)).padStart(2, "0")}:${String((Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3, 5)) + duration) % 60).padStart(2, "0")}`
    : "";
  const appointmentsForDate = appointments.filter((appointment) => appointment.fecha === dateFilter);
  const markedDates = useMemo(
    () => new Set(appointments.map((appointment) => appointment.fecha)),
    [appointments],
  );
  const client = clients.find((record) => record.id === clientId);
  const filteredClients = useMemo(() => {
    const query = normalizeSearchText(clientSearch.trim());
    if (!query) return clients;
    return clients.filter((record) =>
      normalizeSearchText(`${record.nombre || ""} ${record.telefono || ""} ${record.correo || ""}`).includes(query),
    );
  }, [clientSearch, clients]);

  function openForm(appointment) {
    setEditing(appointment || null);
    setClientId(appointment?.id_cliente || "");
    setClientSearch("");
    setServiceIds((appointment?.servicios || []).map((service) => service.id_servicio));
    setServiceSearch("");
    setDate(appointment?.fecha || localDateString());
    setStartTime(appointment?.hora_inicio || "");
    setStatus(appointment?.estado || "pendiente");
    setNotes(appointment?.observaciones || "");
    setFormError("");
    setFormOpen(true);
  }

  async function submitAppointment(event) {
    event.preventDefault();
    if (!client || !selectedServices.length) {
      setFormError("Selecciona un cliente y al menos un servicio.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await saveAppointment(editing?.id, {
        id_cliente: client.id,
        nombre_cliente: client.nombre,
        nombre_responsable:
          accountProfile?.nombre_completo || profile?.nombre || user?.displayName || user?.email?.split("@")[0] || "Yassira",
        servicios: selectedServices.map((service) => ({
          id_servicio: service.id,
          nombre: service.nombre,
          duracion_minutos: Number(service.duracion_minutos),
          precio: Number(service.precio),
        })),
        fecha: date,
        hora_inicio: startTime,
        hora_fin: endTime,
        duracion_total: duration,
        precio_total: price,
        estado: status,
        observaciones: notes.trim(),
      });
      setFormOpen(false);
      await reload();
    } catch (saveError) {
      setFormError(saveError instanceof Error ? saveError.message : "No se pudo guardar la cita.");
    } finally {
      setSaving(false);
    }
  }

  async function changeAppointment(appointment, action) {
    if (action === "cancel" && !window.confirm(`¿Cancelar la cita de ${appointment.nombre_cliente || "este cliente"}?`)) return;
    setUpdatingId(appointment.id);
    setError("");
    try {
      if (action === "cancel") await cancelAppointment(appointment.id);
      else await completeAppointment(appointment.id);
      await reload();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "No se pudo actualizar la cita.");
    } finally {
      setUpdatingId("");
    }
  }

  async function removeAppointment(appointment) {
    const clientName = appointment.nombre_cliente || "este cliente";
    if (!window.confirm(`¿Borrar permanentemente la cita de ${clientName}? Esta acción no se puede deshacer.`)) return;
    setUpdatingId(appointment.id);
    setError("");
    try {
      await deleteAppointment(appointment.id);
      await reload();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "No se pudo borrar la cita.");
    } finally {
      setUpdatingId("");
    }
  }

  const activeServices = useMemo(
    () => services.filter((service) => service.activo !== false || serviceIds.includes(service.id)),
    [serviceIds, services],
  );
  const filteredServices = useMemo(() => {
    const query = normalizeSearchText(serviceSearch.trim());
    return activeServices.filter((service) => !query || normalizeSearchText(
      `${service.nombre || ""} ${service.categoria || ""} ${service.duracion_minutos || ""} ${service.precio || ""}`,
    ).includes(query));
  }, [activeServices, serviceSearch]);

  return (
    <>
      <PageHeader
        eyebrow="YASSIRA STUDIO · AGENDA"
        title="Citas"
        description="Administra las citas del estudio."
        action={<button className="btn btn-primary" onClick={() => openForm(null)}>＋ Nueva cita</button>}
      />
      <ErrorAlert>{error}</ErrorAlert>
      <div className="card agenda-date-card">
        <span className="form-label mb-1">Agenda del día</span>
        <div className="d-flex flex-wrap align-items-center gap-3">
          <button
            id="agenda-date"
            className="agenda-date-trigger"
            type="button"
            aria-label="Seleccionar fecha de la agenda"
            aria-expanded={calendarOpen}
            onClick={() => setCalendarOpen((open) => !open)}>
            {formatLongDate(dateFilter)} <span aria-hidden="true">⌄</span>
          </button>
          <span className="text-secondary">{appointmentsForDate.length} {appointmentsForDate.length === 1 ? "cita" : "citas"}</span>
        </div>
        {calendarOpen ? (
          <AppointmentCalendar
            value={dateFilter}
            markedDates={markedDates}
            onSelect={(nextDate) => {
              setDateFilter(nextDate);
              setCalendarOpen(false);
            }}
          />
        ) : null}
      </div>
      {loading ? (
        <div className="text-center py-5"><div className="spinner-border text-rose" role="status" /></div>
      ) : appointmentsForDate.length ? (
        <div className="appointment-list">
          {appointmentsForDate.map((appointment) => {
            const cancelled = appointment.estado === "cancelada";
            const completed = appointment.estado === "completada";
            return (
              <article className={`card appointment-card${cancelled ? " appointment-cancelled" : ""}`} key={appointment.id}>
                <div className="appointment-card-main" role="button" tabIndex={0} onClick={() => openForm(appointment)} onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") openForm(appointment);
                }}>
                  <div className="d-flex align-items-center flex-wrap gap-2 mb-2">
                    <strong>{appointment.hora_inicio}–{appointment.hora_fin}</strong>
                    <span className={`badge status-${appointment.estado || "pendiente"}`}>{STATUS_LABELS[appointment.estado] || "Pendiente"}</span>
                  </div>
                  <h2>{appointment.nombre_cliente || "Cliente"}</h2>
                  <p>{(appointment.servicios || []).map((item) => item.nombre).join(", ")}</p>
                  <small>{appointment.nombre_responsable || appointment.nombre_empleado || "Yassira"} · {appointment.duracion_total || 0} min · C${Number(appointment.precio_total || 0).toFixed(2)}</small>
                  {appointment.observaciones ? <p className="appointment-notes">{appointment.observaciones}</p> : null}
                </div>
                <div className="appointment-actions">
                  {!cancelled && !completed ? <button className="btn btn-sm btn-outline-success" disabled={updatingId === appointment.id} onClick={() => changeAppointment(appointment, "complete")}>{updatingId === appointment.id ? "Actualizando…" : "Marcar atendida"}</button> : null}
                  {!cancelled ? <button className="btn btn-sm btn-outline-danger" disabled={updatingId === appointment.id} onClick={() => changeAppointment(appointment, "cancel")}>Cancelar</button> : null}
                  <button className="btn btn-sm btn-danger" disabled={updatingId === appointment.id} onClick={() => removeAppointment(appointment)}>
                    {updatingId === appointment.id ? "Procesando…" : "Borrar registro"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-panel">
          <h2>{appointments.length ? "No hay citas para este día" : "Aún no hay citas"}</h2>
          <p>Selecciona otra fecha o registra la primera cita.</p>
        </div>
      )}
      {formOpen ? (
        <Modal title={editing ? "Editar cita" : "Nueva cita"} onClose={() => setFormOpen(false)} wide>
          <form className="appointment-modal-form" onSubmit={submitAppointment}>
            <div className="modal-body">
              {!clients.length || !services.length ? (
                <div className="alert alert-warning">
                  { !clients.length ? <>Registra primero un <Link to="/clientes">cliente</Link>. </> : null}
                  { !services.length ? <>Agrega al menos un <Link to="/servicios">servicio</Link>.</> : null}
                </div>
              ) : null}
              <div className="row g-3">
                <div className="col-12 col-md-6">
                  <label className="form-label" htmlFor="appointment-client-search">Cliente *</label>
                  <input
                    id="appointment-client-search"
                    className="form-control mb-2"
                    type="search"
                    autoComplete="off"
                    aria-label="Buscar clientes"
                    placeholder="Buscar por nombre, teléfono o correo…"
                    value={clientSearch}
                    onChange={(event) => setClientSearch(event.target.value)}
                  />
                  <div className="appointment-option-list" role="radiogroup" aria-label="Clientes disponibles" aria-required="true">
                    {filteredClients.map((item) => (
                      <label className={`appointment-option${clientId === item.id ? " appointment-option-selected" : ""}`} key={item.id}>
                        <input
                          className="form-check-input appointment-option-control"
                          type="radio"
                          name="appointment-client"
                          value={item.id}
                          checked={clientId === item.id}
                          onChange={() => setClientId(item.id)}
                        />
                        <span className="appointment-option-copy">
                          <strong>{item.nombre || "Cliente sin nombre"}</strong>
                          {item.telefono || item.correo ? <small>{[item.telefono, item.correo].filter(Boolean).join(" · ")}</small> : null}
                        </span>
                      </label>
                    ))}
                    {!filteredClients.length ? <p className="appointment-option-empty">No se encontraron clientes.</p> : null}
                  </div>
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label" htmlFor="appointment-date">Fecha *</label>
                  <input id="appointment-date" className="form-control" type="date" required value={date} onChange={(event) => setDate(event.target.value)} />
                </div>
                <div className="col-12">
                  <label className="form-label" htmlFor="appointment-services">Servicios * <span className="text-secondary fw-normal">(puedes seleccionar varios)</span></label>
                  <input
                    id="appointment-services"
                    className="form-control"
                    type="search"
                    autoComplete="off"
                    aria-label="Buscar servicios"
                    placeholder="Buscar servicio o categoría…"
                    value={serviceSearch}
                    onChange={(event) => setServiceSearch(event.target.value)}
                  />
                  <div className="appointment-option-toolbar">
                    <span>{serviceIds.length} {serviceIds.length === 1 ? "seleccionado" : "seleccionados"}</span>
                    {serviceIds.length ? (
                      <button className="btn btn-sm btn-link" type="button" onClick={() => setServiceIds([])}>Limpiar</button>
                    ) : null}
                  </div>
                  <div className="appointment-option-list" role="group" aria-label="Servicios disponibles" aria-required="true">
                    {filteredServices.map((service) => {
                      const selected = serviceIds.includes(service.id);
                      return (
                        <label className={`appointment-option${selected ? " appointment-option-selected" : ""}`} key={service.id}>
                          <input
                            className="form-check-input appointment-option-control"
                            type="checkbox"
                            name="appointment-services"
                            value={service.id}
                            checked={selected}
                            onChange={() => setServiceIds((current) =>
                              current.includes(service.id)
                                ? current.filter((id) => id !== service.id)
                                : [...current, service.id],
                            )}
                          />
                          <span className="appointment-option-copy">
                            <strong>{service.nombre || "Servicio sin nombre"}</strong>
                            <small>
                              {service.categoria ? `${service.categoria} · ` : ""}
                              {service.duracion_minutos || 0} min · C${Number(service.precio || 0).toFixed(2)}
                            </small>
                          </span>
                        </label>
                      );
                    })}
                    {!filteredServices.length ? <p className="appointment-option-empty">No se encontraron servicios.</p> : null}
                  </div>
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label" htmlFor="appointment-time">Hora de inicio *</label>
                  <input id="appointment-time" className="form-control" type="time" required value={startTime} onChange={(event) => setStartTime(event.target.value)} />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label" htmlFor="appointment-status">Estado</label>
                  <select id="appointment-status" className="form-select" value={status} onChange={(event) => setStatus(event.target.value)}>
                    {["pendiente", "confirmada", "en_proceso", "completada", ...(editing ? ["cancelada"] : [])].map((item) => <option value={item} key={item}>{STATUS_LABELS[item]}</option>)}
                  </select>
                </div>
                <div className="col-12">
                  <div className="appointment-total">Duración: {duration ? `${duration} minutos` : "—"} <span>Total: C${price.toFixed(2)}</span></div>
                </div>
                <div className="col-12">
                  <label className="form-label" htmlFor="appointment-notes">Observaciones</label>
                  <textarea id="appointment-notes" className="form-control" rows="3" value={notes} onChange={(event) => setNotes(event.target.value)} />
                </div>
              </div>
              <ErrorAlert>{formError}</ErrorAlert>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={() => setFormOpen(false)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Guardando…" : "Guardar cita"}</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </>
  );
}

export function ProfilePage() {
  const { user, profile, accountProfile, accountProfileError } = useAuth();
  const [name, setName] = useState(null);
  const [phone, setPhone] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const profileName = accountProfile?.nombre_completo || profile?.nombre || user?.displayName || "";
  const profilePhone = accountProfile?.numero_telefono || profile?.telefono || "";

  const nameValue = name ?? profileName;
  const phoneValue = phone ?? profilePhone;

  async function saveProfile(event) {
    event.preventDefault();
    const cleanName = sanitizeLetters(nameValue).trim();
    const cleanPhone = sanitizeDigits(phoneValue, 15);
    if (!isValidPersonName(cleanName)) {
      setError("Ingresa un nombre válido usando solo letras, espacios o guiones.");
      return;
    }
    if (cleanPhone && (cleanPhone.length < 7 || cleanPhone.length > 15)) {
      setError("Ingresa un teléfono válido (de 7 a 15 dígitos).");
      return;
    }
    if (!db || !user || !accountProfile) {
      setError("No hay un documento de perfil vinculado al UID de esta sesión.");
      return;
    }
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      await updateDoc(doc(db, "perfil", accountProfile.id), {
        nombre_completo: cleanName,
        numero_telefono: cleanPhone,
      });
      setSaved(true);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el perfil.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader eyebrow="YASSIRA STUDIO · CONFIGURACIÓN" title="Perfil" description="Actualiza tu nombre y teléfono de contacto." />
      <div className="card profile-card">
        {accountProfileError ? <div className="alert alert-warning">{accountProfileError} Verifica que el UID del perfil coincida con el UID autenticado.</div> : null}
        <form onSubmit={saveProfile}>
          <div className="mb-3">
            <label className="form-label" htmlFor="profile-name">Nombre completo *</label>
            <input id="profile-name" className="form-control" value={nameValue} onChange={(event) => setName(sanitizeLetters(event.target.value))} required />
          </div>
          <div className="mb-3">
            <label className="form-label" htmlFor="profile-phone">Número de teléfono</label>
            <input id="profile-phone" className="form-control" type="tel" maxLength="15" value={phoneValue} onChange={(event) => setPhone(sanitizeDigits(event.target.value, 15))} />
          </div>
          <div className="readonly-field mb-3"><span>Correo electrónico</span><strong>{accountProfile?.correo || user?.email || "No disponible"}</strong></div>
          <div className="readonly-field mb-4"><span>Rol</span><strong>{accountProfile?.rol || (profile?.rol === "administradora" ? "Administradora" : "No configurado")}</strong></div>
          {error ? <ErrorAlert>{error}</ErrorAlert> : null}
          {saved ? <div className="alert alert-success">Perfil actualizado correctamente.</div> : null}
          <button className="btn btn-primary" disabled={saving || !accountProfile}>{saving ? "Guardando…" : "Guardar cambios"}</button>
        </form>
      </div>
    </>
  );
}

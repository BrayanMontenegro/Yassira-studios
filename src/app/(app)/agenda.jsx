import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View, ActivityIndicator, Modal } from "react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, usePathname } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import CalendarPicker from "@/components/calendar-picker";
import SelectionModal from "@/components/selection-modal";
import { useAuth } from "@/context/auth-context";
import {
  cancelAppointment,
  completeAppointment,
  listAppointments,
  saveAppointment,
} from "@/services/firebase/appointments";
import { listRecords } from "@/services/firebase/records";
import { formatTimeInput } from "@/utils/form-validation";

const COLORS = {
  background: "#FFF9F5",
  white: "#FFFFFF",
  rose: "#E8B9C5",
  roseDark: "#B96F88",
  beige: "#E9DED4",
  gold: "#C6A46A",
  text: "#393238",
  muted: "#81777C",
  error: "#A33A55",
  pale: "#FBF0F3",
};

const STATUS_LABELS = {
  pendiente: "Pendiente",
  confirmada: "Confirmada",
  en_proceso: "En proceso",
  completada: "Atendida",
  cancelada: "Cancelada",
};
const EDITABLE_STATUSES = ["pendiente", "confirmada", "en_proceso", "completada"];
const HOUR_OPTIONS = Array.from({ length: 24 }, (_, hour) =>
  String(hour).padStart(2, "0"),
);
const MINUTE_OPTIONS = Array.from({ length: 12 }, (_, minute) =>
  String(minute * 5).padStart(2, "0"),
);

function localDateString() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatDateLabel(value) {
  const formatted = new Date(`${value}T00:00:00`).toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function addMinutesToTime(time, duration) {
  const [hours, minutes] = time.split(":").map(Number);
  const total = hours * 60 + minutes + duration;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = "default",
  inputType,
  multiline,
}) {
  function handleChange(text) {
    onChangeText(inputType === "time" ? formatTimeInput(text) : text);
  }

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={handleChange}
        placeholder={placeholder}
        placeholderTextColor="#A89A96"
        keyboardType={inputType === "time" ? "number-pad" : keyboardType}
        maxLength={inputType === "time" ? 5 : undefined}
        multiline={multiline}
        style={[styles.input, multiline && styles.textArea]}
      />
    </View>
  );
}

function SelectableOption({ label, selected, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.option, selected && styles.optionSelected]}>
      <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

function PickerButton({ value, detail, placeholder, onPress, disabled = false }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pickerButton,
        disabled && styles.pickerButtonDisabled,
        pressed && !disabled && styles.pressed,
      ]}>
      <View style={styles.pickerButtonCopy}>
        <Text style={[styles.pickerButtonText, !value && styles.pickerPlaceholder]}>
          {value || placeholder}
        </Text>
        {detail ? (
          <Text numberOfLines={2} style={styles.pickerButtonDetail}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Text style={styles.pickerChevron}>⌄</Text>
    </Pressable>
  );
}

export default function AgendaScreen() {
  const { profile, user, accountProfile } = useAuth();
  const pathname = usePathname();
  const [appointments, setAppointments] = useState([]);
  const [clients, setClients] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingAppointmentId, setUpdatingAppointmentId] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [formVisible, setFormVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [activePicker, setActivePicker] = useState(null);
  const [calendarTarget, setCalendarTarget] = useState(null);
  const [pickerReturnToForm, setPickerReturnToForm] = useState(false);
  const [clientId, setClientId] = useState("");
  const [serviceIds, setServiceIds] = useState([]);
  const [date, setDate] = useState(localDateString());
  const [agendaDate, setAgendaDate] = useState(localDateString());
  const [startTime, setStartTime] = useState("");
  const [selectedHour, setSelectedHour] = useState("");
  const [selectedMinute, setSelectedMinute] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("pendiente");

  const fetchAgendaData = useCallback(
    () =>
      Promise.all([
        listAppointments(),
        listRecords("clientes"),
        listRecords("servicios"),
      ]),
    [],
  );
  const reload = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [nextAppointments, nextClients, nextServices] = await fetchAgendaData();
      setAppointments(nextAppointments);
      setClients(nextClients);
      setServices(nextServices);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "No se pudo cargar la agenda.",
      );
    } finally {
      setLoading(false);
    }
  }, [fetchAgendaData]);

  useEffect(() => {
    if (pathname !== "/agenda") return undefined;
    let active = true;
    fetchAgendaData()
      .then(([nextAppointments, nextClients, nextServices]) => {
        if (!active) return;
        setAppointments(nextAppointments);
        setClients(nextClients);
        setServices(nextServices);
      })
      .catch((error) => {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : "No se pudo cargar la agenda.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchAgendaData, pathname]);

  const selectedServices = useMemo(
    () => services.filter((service) => serviceIds.includes(service.id)),
    [serviceIds, services],
  );
  const duration = selectedServices.reduce(
    (total, service) => total + Number(service.duracion_minutos || 0),
    0,
  );
  const price = selectedServices.reduce(
    (total, service) => total + Number(service.precio || 0),
    0,
  );
  const endTime = startTime && duration ? addMinutesToTime(startTime, duration) : "";
  const appointmentsForDate = useMemo(
    () => appointments.filter((appointment) => appointment.fecha === agendaDate),
    [agendaDate, appointments],
  );
  const markedDates = useMemo(
    () =>
      new Set(
        appointments
          .filter((appointment) => appointment.estado !== "cancelada")
          .map((appointment) => appointment.fecha),
      ),
    [appointments],
  );

  function openCreateForm() {
    setActivePicker(null);
    setCalendarTarget(null);
    setPickerReturnToForm(false);
    setEditing(null);
    setClientId("");
    setServiceIds([]);
    setDate(localDateString());
    setStartTime("");
    setNotes("");
    setStatus("pendiente");
    setFormError("");
    setFormVisible(true);
  }

  function openEditForm(appointment) {
    setActivePicker(null);
    setCalendarTarget(null);
    setPickerReturnToForm(false);
    setEditing(appointment);
    setClientId(appointment.id_cliente || "");
    setServiceIds((appointment.servicios || []).map((service) => service.id_servicio));
    setDate(appointment.fecha || localDateString());
    setStartTime(formatTimeInput(appointment.hora_inicio || ""));
    setNotes(appointment.observaciones || "");
    setStatus(appointment.estado || "pendiente");
    setFormError("");
    setFormVisible(true);
  }

  function toggleService(serviceId) {
    setServiceIds((current) =>
      current.includes(serviceId)
        ? current.filter((value) => value !== serviceId)
        : [...current, serviceId],
    );
  }

  function closePicker() {
    const returnToForm = pickerReturnToForm;
    setActivePicker(null);
    setCalendarTarget(null);
    setPickerReturnToForm(false);
    if (returnToForm) setFormVisible(true);
  }

  function openPicker(type) {
    setPickerReturnToForm(true);
    setActivePicker(type);
  }

  function openTimePicker() {
    const timeParts = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(startTime);
    setSelectedHour(timeParts?.[1] || "");
    setSelectedMinute(timeParts?.[2] || "");
    openPicker("time");
  }

  function openCalendar(target) {
    setPickerReturnToForm(target === "appointment");
    setCalendarTarget(target);
    setActivePicker("calendar");
  }

  function selectRecord(record) {
    if (activePicker === "clients") setClientId(record.id);
    closePicker();
  }

  async function submitAppointment() {
    if (!clientId || serviceIds.length === 0) {
      setFormError("Selecciona una clienta y al menos un servicio.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormError("Ingresa la fecha con formato AAAA-MM-DD.");
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
      setFormError("Ingresa la hora de inicio en formato HH:MM.");
      return;
    }

    const client = clients.find((record) => record.id === clientId);
    if (!client) {
      setFormError("No se encontró la clienta seleccionada. Actualiza la lista.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      await saveAppointment(
        editing?.id,
        {
          id_cliente: client.id,
          nombre_cliente: client.nombre,
          nombre_responsable:
            accountProfile?.nombre_completo ||
            profile?.nombre ||
            user?.displayName ||
            user?.email?.split("@")[0] ||
            "Yassira",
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
        },
      );
      setFormVisible(false);
      await reload();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "No se pudo guardar la cita.");
    } finally {
      setSaving(false);
    }
  }

  function confirmCancel(appointment) {
    Alert.alert(
      "Cancelar cita",
      `¿Deseas cancelar la cita de ${appointment.nombre_cliente || "este cliente"}?`,
      [
        { text: "Volver", style: "cancel" },
        {
          text: "Cancelar cita",
          style: "destructive",
          onPress: async () => {
            try {
              await cancelAppointment(appointment.id);
              await reload();
            } catch (error) {
              setLoadError(
                error instanceof Error ? error.message : "No se pudo cancelar la cita.",
              );
            }
          },
        },
      ],
    );
  }

  async function markAsAttended(appointment) {
    setUpdatingAppointmentId(appointment.id);
    setLoadError("");
    try {
      await completeAppointment(appointment.id);
      await reload();
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "No se pudo actualizar el estado de la cita.",
      );
    } finally {
      setUpdatingAppointmentId(null);
    }
  }

  const serviceOptions = services.filter(
    (service) =>
      service.activo !== false || serviceIds.includes(service.id),
  );
  const selectedClient = clients.find((client) => client.id === clientId);
  const selectedServiceNames = selectedServices
    .map((service) => service.nombre)
    .join(", ");

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>YASSIRA STUDIO · AGENDA</Text>
          <Text style={styles.title}>Citas</Text>
          <Text style={styles.description}>
            Administra las citas de Yassira y del estudio.
          </Text>
        </View>

        <View style={styles.dateFilter}>
          <Text style={styles.fieldLabel}>Agenda del día</Text>
          <PickerButton
            value={formatDateLabel(agendaDate)}
            detail={`${appointmentsForDate.length} ${
              appointmentsForDate.length === 1 ? "cita" : "citas"
            }`}
            placeholder="Seleccionar fecha"
            onPress={() => openCalendar("agenda")}
          />
        </View>

        <Pressable
          onPress={openCreateForm}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
          <Text style={styles.primaryButtonText}>＋  Nueva cita</Text>
        </Pressable>

        {loadError ? <Text style={styles.errorText}>{loadError}</Text> : null}
        {loading ? (
          <ActivityIndicator color={COLORS.roseDark} style={styles.loader} />
        ) : appointments.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Aún no hay citas</Text>
            <Text style={styles.emptyDescription}>
              Crea la primera cita. La duración y hora final se calcularán
              automáticamente desde los servicios.
            </Text>
          </View>
        ) : appointmentsForDate.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No hay citas para este día</Text>
            <Text style={styles.emptyDescription}>
              Selecciona otra fecha o registra una cita para este día.
            </Text>
          </View>
        ) : (
          <View style={styles.appointmentList}>
            {appointmentsForDate.map((appointment) => {
              const cancelled = appointment.estado === "cancelada";
              const completed = appointment.estado === "completada";
              const updating = updatingAppointmentId === appointment.id;
              return (
                <View key={appointment.id} style={styles.appointmentCard}>
                  <Pressable
                    disabled={cancelled}
                    onPress={() => openEditForm(appointment)}
                    style={({ pressed }) => [styles.appointmentBody, pressed && styles.pressed]}>
                    <View style={styles.appointmentTop}>
                      <Text style={styles.appointmentTime}>
                        {appointment.fecha} · {appointment.hora_inicio}–{appointment.hora_fin}
                      </Text>
                      <Text
                        style={[
                          styles.status,
                          styles[`status_${appointment.estado || "pendiente"}`],
                        ]}>
                        {STATUS_LABELS[appointment.estado] || "Pendiente"}
                      </Text>
                    </View>
                    <Text style={styles.clientName}>
                      {appointment.nombre_cliente || "Cliente"}
                    </Text>
                    <Text style={styles.appointmentDetail}>
                      {(appointment.servicios || []).map((item) => item.nombre).join(", ")}
                    </Text>
                    <Text style={styles.appointmentDetail}>
                      {appointment.nombre_responsable ||
                        appointment.nombre_empleado ||
                        "Yassira"}{" "}
                      ·{" "}
                      {appointment.duracion_total || 0} min · $
                      {Number(appointment.precio_total || 0).toFixed(2)}
                    </Text>
                  </Pressable>
                  {!cancelled ? (
                    <View style={styles.appointmentActions}>
                      {!completed ? (
                        <Pressable
                          accessibilityRole="button"
                          disabled={updating}
                          onPress={() => markAsAttended(appointment)}
                          style={({ pressed }) => [
                            styles.attendButton,
                            (pressed || updating) && styles.pressed,
                          ]}>
                          {updating ? (
                            <ActivityIndicator color="#3D7046" size="small" />
                          ) : (
                            <Text style={styles.attendButtonText}>
                              Marcar atendida
                            </Text>
                          )}
                        </Pressable>
                      ) : null}
                      <Pressable
                        disabled={updating}
                        onPress={() => confirmCancel(appointment)}
                        style={styles.cancelLink}>
                        <Text style={styles.cancelLinkText}>Cancelar cita</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal
        animationType="slide"
        onRequestClose={() => {
          if (activePicker) closePicker();
          else setFormVisible(false);
        }}
        transparent
        visible={formVisible || Boolean(activePicker)}>
        {activePicker === "time" ? (
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, styles.timePickerCard]}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderCopy}>
                  <Text style={styles.modalTitle}>Elegir hora de inicio</Text>
                  <Text style={styles.modalSubtitle}>
                    Selecciona la hora y los minutos.
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel="Cerrar selector de hora"
                  onPress={closePicker}
                  style={styles.closeButton}>
                  <Text style={styles.closeText}>×</Text>
                </Pressable>
              </View>
              <ScrollView
                contentContainerStyle={styles.timePickerContent}
                keyboardShouldPersistTaps="handled">
                <View style={styles.timePreview}>
                  <Text style={styles.timePreviewLabel}>Hora seleccionada</Text>
                  <Text style={styles.timePreviewValue}>
                    {selectedHour && selectedMinute
                      ? `${selectedHour}:${selectedMinute}`
                      : "--:--"}
                  </Text>
                </View>
                <View style={styles.timeOptionSection}>
                  <Text style={styles.fieldLabel}>Hora</Text>
                  <View style={styles.timeOptionGrid}>
                    {HOUR_OPTIONS.map((hour) => (
                      <Pressable
                        key={hour}
                        accessibilityRole="button"
                        accessibilityLabel={`Hora ${hour}`}
                        accessibilityState={{ selected: selectedHour === hour }}
                        onPress={() => setSelectedHour(hour)}
                        style={[
                          styles.timeOption,
                          selectedHour === hour && styles.timeOptionSelected,
                        ]}>
                        <Text
                          style={[
                            styles.timeOptionText,
                            selectedHour === hour && styles.timeOptionTextSelected,
                          ]}>
                          {hour}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
                <View style={styles.timeOptionSection}>
                  <Text style={styles.fieldLabel}>Minutos</Text>
                  <View style={styles.timeOptionGrid}>
                    {MINUTE_OPTIONS.map((minute) => (
                      <Pressable
                        key={minute}
                        accessibilityRole="button"
                        accessibilityLabel={`Minuto ${minute}`}
                        accessibilityState={{ selected: selectedMinute === minute }}
                        onPress={() => setSelectedMinute(minute)}
                        style={[
                          styles.timeOption,
                          selectedMinute === minute && styles.timeOptionSelected,
                        ]}>
                        <Text
                          style={[
                            styles.timeOptionText,
                            selectedMinute === minute && styles.timeOptionTextSelected,
                          ]}>
                          {minute}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </ScrollView>
              <View style={styles.timePickerActions}>
                <Pressable onPress={closePicker} style={styles.secondaryButton}>
                  <Text style={styles.secondaryText}>Volver</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={!selectedHour || !selectedMinute}
                  onPress={() => {
                    setStartTime(`${selectedHour}:${selectedMinute}`);
                    closePicker();
                  }}
                  style={[
                    styles.primaryButton,
                    styles.timeConfirmButton,
                    (!selectedHour || !selectedMinute) && styles.disabledButton,
                  ]}>
                  <Text style={styles.primaryButtonText}>Usar esta hora</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : activePicker === "calendar" ? (
          <CalendarPicker
            value={calendarTarget === "appointment" ? date : agendaDate}
            markedDates={markedDates}
            onClose={closePicker}
            onSelect={(selectedDate) => {
              if (calendarTarget === "appointment") setDate(selectedDate);
              else setAgendaDate(selectedDate);
              closePicker();
            }}
          />
        ) : activePicker ? (
          <SelectionModal
            title={
              activePicker === "clients" ? "Seleccionar clienta" : "Seleccionar servicios"
            }
            subtitle={
              activePicker === "services"
                ? "Busca por nombre o filtra por categoría."
                : "Busca por nombre, teléfono o correo."
            }
            options={
              activePicker === "clients" ? clients : serviceOptions
            }
            selectedIds={
              activePicker === "clients" ? (clientId ? [clientId] : []) : serviceIds
            }
            multiSelect={activePicker === "services"}
            showCategories={activePicker === "services"}
            getLabel={(record) => record.nombre || "Sin nombre"}
            getDetail={(record) => {
              if (activePicker === "clients") {
                return record.telefono || record.correo || "";
              }
              return `${record.activo === false ? "Inactivo · " : ""}${record.categoria || "Sin categoría"} · ${record.duracion_minutos} min · $${Number(record.precio || 0).toFixed(2)}`;
            }}
            isDisabled={(record) =>
              activePicker === "services" && record.activo === false
            }
            onSelect={selectRecord}
            onToggle={toggleService}
            onClose={closePicker}
            onDone={closePicker}
          />
        ) : (
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderCopy}>
                <Text style={styles.modalTitle}>
                  {editing ? "Editar cita" : "Nueva cita"}
                </Text>
                <Text style={styles.modalSubtitle}>
                  Duración y hora final calculadas automáticamente.
                </Text>
              </View>
              <Pressable
                accessibilityLabel="Cerrar formulario"
                onPress={() => setFormVisible(false)}
                style={styles.closeButton}>
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.formFields}
              keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>Cliente *</Text>
              <PickerButton
                value={selectedClient?.nombre}
                detail={selectedClient?.telefono || selectedClient?.correo}
                placeholder={
                  clients.length
                    ? "Seleccionar clienta"
                    : "Primero registra una clienta"
                }
                disabled={!clients.length}
                onPress={() => openPicker("clients")}
              />
              <Link href="/(app)/clientes" asChild>
                <Pressable
                  onPress={() => setFormVisible(false)}
                  style={styles.inlineLink}>
                  <Text style={styles.inlineLinkText}>
                    {clients.length ? "＋ Registrar otro cliente" : "＋ Registrar un cliente"}
                  </Text>
                </Pressable>
              </Link>

              <Text style={styles.fieldLabel}>Servicios *</Text>
              {serviceOptions.length ? (
                <PickerButton
                  value={
                    serviceIds.length
                      ? `${serviceIds.length} ${serviceIds.length === 1 ? "servicio seleccionado" : "servicios seleccionados"}`
                      : ""
                  }
                  detail={selectedServiceNames}
                  placeholder="Seleccionar servicios"
                  onPress={() => openPicker("services")}
                />
              ) : (
                <Link href="/(app)/servicios" asChild>
                  <Pressable
                    onPress={() => setFormVisible(false)}
                    style={styles.inlineLink}>
                    <Text style={styles.inlineLinkText}>Primero registra un servicio</Text>
                  </Pressable>
                </Link>
              )}

              <Text style={styles.fieldLabel}>Responsable</Text>
              <View style={styles.responsibleNotice}>
                <Text style={styles.responsibleName}>
                  {profile?.nombre || user?.displayName || "Yassira"}
                </Text>
                <Text style={styles.responsibleDetail}>
                  La cita se asignará automáticamente a Yassira.
                </Text>
              </View>

              <Text style={styles.fieldLabel}>Fecha *</Text>
              <PickerButton
                value={formatDateLabel(date)}
                placeholder="Seleccionar fecha"
                onPress={() => openCalendar("appointment")}
              />
              <View style={styles.timeFieldRow}>
                <View style={styles.timeInputControl}>
                  <Field
                    label="Hora de inicio *"
                    value={startTime}
                    onChangeText={setStartTime}
                    placeholder="HH:MM"
                    inputType="time"
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Elegir hora en el reloj"
                  onPress={openTimePicker}
                  style={({ pressed }) => [
                    styles.timePickerButton,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.timePickerIcon}>◷</Text>
                  <Text style={styles.timePickerButtonText}>Elegir</Text>
                </Pressable>
              </View>
              <Text style={styles.timeFieldHint}>
                Escribe la hora o tócala para seleccionarla.
              </Text>

              <View style={styles.summary}>
                <Text style={styles.summaryText}>
                  Duración: {duration ? `${duration} minutos` : "Selecciona servicios"}
                </Text>
                <Text style={styles.summaryText}>
                  Hora final: {endTime || "—"} · Total: ${price.toFixed(2)}
                </Text>
              </View>

              {editing ? (
                <View>
                  <Text style={styles.fieldLabel}>Estado</Text>
                  <View style={styles.optionList}>
                    {EDITABLE_STATUSES.map((value) => (
                      <SelectableOption
                        key={value}
                        label={STATUS_LABELS[value]}
                        selected={status === value}
                        onPress={() => setStatus(value)}
                      />
                    ))}
                  </View>
                </View>
              ) : null}

              <Field
                label="Observaciones"
                value={notes}
                onChangeText={setNotes}
                placeholder="Indicaciones para la cita"
                multiline
              />

              {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
              <View style={styles.formActions}>
                <Pressable
                  disabled={saving}
                  onPress={() => setFormVisible(false)}
                  style={styles.secondaryButton}>
                  <Text style={styles.secondaryText}>Cancelar</Text>
                </Pressable>
                <Pressable
                  disabled={saving}
                  onPress={submitAppointment}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    styles.saveButton,
                    (pressed || saving) && styles.pressed,
                  ]}>
                  {saving ? (
                    <ActivityIndicator color={COLORS.white} />
                  ) : (
                    <Text style={styles.primaryButtonText}>Guardar cita</Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
          </View>
        )}
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: COLORS.background, flex: 1 },
  content: {
    alignSelf: "center",
    gap: 18,
    maxWidth: 900,
    paddingBottom: 30,
    paddingHorizontal: 20,
    paddingTop: 26,
    width: "100%",
  },
  header: { gap: 5 },
  eyebrow: { color: COLORS.gold, fontSize: 10, fontWeight: "700", letterSpacing: 1.5 },
  title: { color: COLORS.text, fontSize: 26, fontWeight: "700" },
  description: { color: COLORS.muted, fontSize: 14, lineHeight: 21 },
  dateFilter: { gap: 7 },
  responsibleNotice: {
    backgroundColor: COLORS.pale,
    borderRadius: 11,
    gap: 3,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  responsibleName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  responsibleDetail: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  primaryButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: COLORS.roseDark,
    borderRadius: 12,
    justifyContent: "center",
    minHeight: 46,
    paddingHorizontal: 17,
  },
  primaryButtonText: { color: COLORS.white, fontSize: 14, fontWeight: "700" },
  loader: { marginTop: 30 },
  errorText: { color: COLORS.error, fontSize: 13, lineHeight: 19 },
  emptyCard: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
  },
  emptyTitle: { color: COLORS.text, fontSize: 17, fontWeight: "700", textAlign: "center" },
  emptyDescription: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 7,
    maxWidth: 440,
    textAlign: "center",
  },
  appointmentList: { gap: 11 },
  appointmentCard: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 15,
    borderWidth: 1,
    overflow: "hidden",
  },
  appointmentBody: { gap: 6, padding: 15 },
  appointmentTop: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "space-between",
  },
  appointmentTime: { color: COLORS.roseDark, fontSize: 12, fontWeight: "700" },
  status: { borderRadius: 8, fontSize: 10, fontWeight: "700", overflow: "hidden", paddingHorizontal: 8, paddingVertical: 4 },
  status_pendiente: { backgroundColor: "#FFF3CD", color: "#775B00" },
  status_confirmada: { backgroundColor: "#E8F4EA", color: "#3D7046" },
  status_en_proceso: { backgroundColor: "#E8F0FB", color: "#42628C" },
  status_completada: { backgroundColor: "#EFE8F6", color: "#72538A" },
  status_cancelada: { backgroundColor: "#FBEAEC", color: COLORS.error },
  clientName: { color: COLORS.text, fontSize: 16, fontWeight: "700" },
  appointmentDetail: { color: COLORS.muted, fontSize: 12, lineHeight: 18 },
  cancelLink: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingVertical: 9,
  },
  cancelLinkText: { color: COLORS.error, fontSize: 12, fontWeight: "600" },
  appointmentActions: {
    alignItems: "center",
    borderTopColor: COLORS.beige,
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  attendButton: {
    alignItems: "center",
    backgroundColor: "#E8F4EA",
    borderRadius: 9,
    justifyContent: "center",
    minHeight: 36,
    paddingHorizontal: 12,
  },
  attendButtonText: { color: "#3D7046", fontSize: 12, fontWeight: "700" },
  pressed: { opacity: 0.76 },
  modalBackdrop: {
    alignItems: "center",
    backgroundColor: "rgba(57, 50, 56, 0.4)",
    flex: 1,
    justifyContent: "center",
    padding: 12,
  },
  modalCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    maxHeight: "95%",
    maxWidth: 560,
    overflow: "hidden",
    width: "100%",
  },
  modalHeader: {
    alignItems: "flex-start",
    borderBottomColor: COLORS.beige,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 10,
    justifyContent: "space-between",
    padding: 16,
  },
  modalHeaderCopy: { flex: 1, gap: 4 },
  modalTitle: { color: COLORS.text, fontSize: 19, fontWeight: "700" },
  modalSubtitle: { color: COLORS.muted, fontSize: 11, lineHeight: 16 },
  closeButton: {
    alignItems: "center",
    backgroundColor: COLORS.pale,
    borderRadius: 17,
    height: 34,
    justifyContent: "center",
    width: 34,
  },
  closeText: { color: COLORS.roseDark, fontSize: 25, lineHeight: 27 },
  formFields: { gap: 13, padding: 16 },
  field: { gap: 6 },
  fieldLabel: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  input: {
    borderColor: COLORS.beige,
    borderRadius: 10,
    borderWidth: 1,
    color: COLORS.text,
    minHeight: 45,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pickerButton: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    minHeight: 50,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  pickerButtonDisabled: {
    opacity: 0.6,
  },
  pickerButtonCopy: {
    flex: 1,
    gap: 3,
  },
  pickerButtonText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
  },
  pickerPlaceholder: {
    color: COLORS.muted,
    fontWeight: "400",
  },
  pickerButtonDetail: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  pickerChevron: {
    color: COLORS.roseDark,
    fontSize: 20,
    fontWeight: "700",
  },
  textArea: { minHeight: 80, textAlignVertical: "top" },
  timeFieldRow: { alignItems: "flex-end", flexDirection: "row", gap: 9 },
  timeInputControl: { flex: 1 },
  timePickerButton: {
    alignItems: "center",
    borderColor: COLORS.beige,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    minHeight: 45,
    paddingHorizontal: 12,
  },
  timePickerIcon: { color: COLORS.roseDark, fontSize: 18 },
  timePickerButtonText: { color: COLORS.roseDark, fontSize: 13, fontWeight: "700" },
  timeFieldHint: { color: COLORS.muted, fontSize: 11, marginTop: -7 },
  timePickerCard: { maxHeight: "90%" },
  timePickerContent: { gap: 18, padding: 16 },
  timePreview: {
    alignItems: "center",
    backgroundColor: COLORS.pale,
    borderRadius: 13,
    gap: 3,
    padding: 12,
  },
  timePreviewLabel: { color: COLORS.muted, fontSize: 11 },
  timePreviewValue: { color: COLORS.roseDark, fontSize: 30, fontWeight: "700" },
  timeOptionSection: { gap: 9 },
  timeOptionGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  timeOption: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 9,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 42,
    width: 48,
  },
  timeOptionSelected: { backgroundColor: COLORS.roseDark, borderColor: COLORS.roseDark },
  timeOptionText: { color: COLORS.text, fontSize: 13, fontWeight: "600" },
  timeOptionTextSelected: { color: COLORS.white },
  timePickerActions: {
    borderTopColor: COLORS.beige,
    borderTopWidth: 1,
    flexDirection: "row",
    gap: 9,
    justifyContent: "flex-end",
    padding: 14,
  },
  timeConfirmButton: { alignSelf: "auto" },
  disabledButton: { opacity: 0.5 },
  optionList: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  option: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  optionSelected: { backgroundColor: COLORS.pale, borderColor: COLORS.roseDark },
  optionText: { color: COLORS.muted, fontSize: 11, fontWeight: "600" },
  optionTextSelected: { color: COLORS.roseDark },
  inlineLink: { paddingVertical: 6 },
  inlineLinkText: { color: COLORS.roseDark, fontSize: 12, fontWeight: "700" },
  summary: {
    backgroundColor: COLORS.pale,
    borderRadius: 11,
    gap: 5,
    padding: 12,
  },
  summaryText: { color: COLORS.text, fontSize: 12, fontWeight: "600" },
  formActions: { alignItems: "center", flexDirection: "row", gap: 9, justifyContent: "flex-end" },
  secondaryButton: {
    alignItems: "center",
    borderColor: COLORS.beige,
    borderRadius: 11,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 45,
    paddingHorizontal: 14,
  },
  secondaryText: { color: COLORS.muted, fontSize: 13, fontWeight: "600" },
  saveButton: { alignSelf: "auto", minWidth: 130 },
});

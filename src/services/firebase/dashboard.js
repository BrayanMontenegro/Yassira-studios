import { listAppointments } from "./appointments";

function localDateString(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export async function getDashboardSummary() {
  const appointments = await listAppointments();
  const now = new Date();
  const today = localDateString(now);
  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes(),
  ).padStart(2, "0")}`;
  const todaysAppointments = appointments.filter(
    (appointment) =>
      appointment.fecha === today && appointment.estado !== "cancelada",
  );
  const completed = todaysAppointments.filter(
    (appointment) => appointment.estado === "completada",
  );
  const upcoming = appointments
    .filter(
      (appointment) =>
        (appointment.fecha > today ||
          (appointment.fecha === today &&
            appointment.hora_inicio >= currentTime)) &&
        appointment.estado !== "cancelada" &&
        appointment.estado !== "completada",
    )
    .slice(0, 3);

  return {
    appointmentsToday: todaysAppointments.length,
    pending: todaysAppointments.filter(
      (appointment) => appointment.estado === "pendiente",
    ).length,
    completed: completed.length,
    revenue: completed.reduce(
      (total, appointment) => total + Number(appointment.precio_total || 0),
      0,
    ),
    upcoming,
  };
}

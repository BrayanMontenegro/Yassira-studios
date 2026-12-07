import {
  collection,
  doc,
  getDocs,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import { auth } from "./config";
import { db } from "./firestore";

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function requireDatabase() {
  if (!db || !auth?.currentUser) {
    throw new Error("Debes iniciar sesión y configurar Firebase para continuar.");
  }
  return db;
}

function timeToMinutes(value) {
  if (!TIME_PATTERN.test(value || "")) return null;
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function overlaps(startA, endA, startB, endB) {
  return startA < endB && startB < endA;
}

function validateDateAndTime(date, startTime, duration) {
  if (!DAY_PATTERN.test(date)) {
    throw new Error("Ingresa la fecha con el formato AAAA-MM-DD.");
  }

  const [year, month, day] = date.split("-").map(Number);
  const parsedDate = new Date(year, month - 1, day);
  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.getFullYear() !== year ||
    parsedDate.getMonth() !== month - 1 ||
    parsedDate.getDate() !== day
  ) {
    throw new Error("La fecha ingresada no es válida.");
  }

  const start = timeToMinutes(startTime);
  if (start === null) {
    throw new Error("Ingresa la hora de inicio en formato HH:MM.");
  }

  if (!Number.isInteger(duration) || duration <= 0) {
    throw new Error("La duración de los servicios no es válida.");
  }

  const end = start + duration;
  if (end >= 24 * 60) {
    throw new Error("La cita debe terminar antes de la medianoche.");
  }

  return {
    start,
    end,
    endTime: `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`,
  };
}

function reservationsFor(snapshot) {
  return snapshot.exists() ? snapshot.data().reservas || {} : {};
}

function assertNoReservationConflict(reservations, start, end, ignoredId) {
  const conflict = Object.entries(reservations).some(([id, reservation]) => {
    if (id === ignoredId) return false;
    const currentStart = timeToMinutes(reservation.hora_inicio);
    const currentEnd = timeToMinutes(reservation.hora_fin);
    return (
      currentStart !== null &&
      currentEnd !== null &&
      overlaps(start, end, currentStart, currentEnd)
    );
  });

  if (conflict) {
    throw new Error("Ese horario ya está ocupado.");
  }
}

function lockDocumentId(date) {
  return date;
}

function toSortedAppointments(snapshot) {
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .sort((left, right) =>
      `${left.fecha || ""} ${left.hora_inicio || ""}`.localeCompare(
        `${right.fecha || ""} ${right.hora_inicio || ""}`,
      ),
    );
}

export async function listAppointments() {
  const database = requireDatabase();
  const result = await getDocs(collection(database, "citas"));
  return toSortedAppointments(result);
}

async function assertNoLegacyAppointmentConflict(database, date, start, end, ignoredId) {
  const result = await getDocs(collection(database, "citas"));
  const conflict = result.docs.some((snapshot) => {
    if (snapshot.id === ignoredId) return false;
    const appointment = snapshot.data();
    if (appointment.fecha !== date || appointment.estado === "cancelada") {
      return false;
    }

    const currentStart = timeToMinutes(appointment.hora_inicio);
    const currentEnd = timeToMinutes(appointment.hora_fin);
    return (
      currentStart !== null &&
      currentEnd !== null &&
      overlaps(start, end, currentStart, currentEnd)
    );
  });

  if (conflict) {
    throw new Error("Ese horario se cruza con otra cita.");
  }
}

export async function saveAppointment(appointmentId, values) {
  const database = requireDatabase();
  const proposedSchedule = validateDateAndTime(
    values.fecha,
    values.hora_inicio,
    values.duracion_total,
  );
  if (!["pendiente", "confirmada", "en_proceso", "completada", "cancelada"].includes(values.estado)) {
    throw new Error("El estado de la cita no es válido.");
  }
  const serviceIds = (values.servicios || []).map((service) => service.id_servicio);
  if (!values.id_cliente || serviceIds.length === 0) {
    throw new Error("Selecciona una clienta y al menos un servicio.");
  }
  if (new Set(serviceIds).size !== serviceIds.length) {
    throw new Error("No puedes seleccionar dos veces el mismo servicio.");
  }
  await assertNoLegacyAppointmentConflict(
    database,
    values.fecha,
    proposedSchedule.start,
    proposedSchedule.end,
    appointmentId,
  );

  const appointmentRef = appointmentId
    ? doc(database, "citas", appointmentId)
    : doc(collection(database, "citas"));
  const actorId = auth.currentUser.uid;
  const clientRef = doc(database, "clientes", values.id_cliente);
  const serviceRefs = serviceIds.map((id) => doc(database, "servicios", id));

  await runTransaction(database, async (transaction) => {
    const currentSnapshot = appointmentId
      ? await transaction.get(appointmentRef)
      : null;
    if (appointmentId && !currentSnapshot.exists()) {
      throw new Error("La cita ya no existe. Actualiza la agenda e inténtalo otra vez.");
    }

    const previous = currentSnapshot ? currentSnapshot.data() : null;
    const clientSnapshot = await transaction.get(clientRef);
    if (!clientSnapshot.exists()) {
      throw new Error("El cliente seleccionado ya no existe. Actualiza la agenda.");
    }
    const responsibleName = String(
      values.nombre_responsable ||
        auth.currentUser.displayName ||
        auth.currentUser.email?.split("@")[0] ||
        "Yassira",
    ).trim();
    const client = clientSnapshot.data();

    const currentServices = [];
    for (let index = 0; index < serviceRefs.length; index += 1) {
      const serviceSnapshot = await transaction.get(serviceRefs[index]);
      if (!serviceSnapshot.exists() || serviceSnapshot.data().activo === false) {
        throw new Error("Un servicio seleccionado ya no está disponible. Actualiza la agenda.");
      }
      const service = serviceSnapshot.data();
      const duration = Number(service.duracion_minutos);
      const price = Number(service.precio);
      if (
        !Number.isInteger(duration) ||
        duration <= 0 ||
        !Number.isFinite(price) ||
        price < 0
      ) {
        throw new Error("Configura una duración y un precio válidos en los servicios.");
      }
      currentServices.push({
        id_servicio: serviceSnapshot.id,
        nombre: service.nombre,
        categoria: String(service.categoria || "").trim() || "Sin categoría",
        duracion_minutos: duration,
        precio: price,
      });
    }
    const currentDuration = currentServices.reduce(
      (total, service) => total + service.duracion_minutos,
      0,
    );
    const currentPrice = currentServices.reduce(
      (total, service) => total + service.precio,
      0,
    );
    if (
      Number(values.duracion_total) !== currentDuration ||
      Math.abs(Number(values.precio_total) - currentPrice) > 0.001
    ) {
      throw new Error("Los servicios cambiaron. Actualiza la agenda antes de guardar.");
    }

    const { start, end, endTime } = validateDateAndTime(
      values.fecha,
      values.hora_inicio,
      currentDuration,
    );
    if (values.hora_fin !== endTime) {
      throw new Error("La hora final no coincide con la duración de los servicios.");
    }
    const currentValues = {
      ...values,
      nombre_cliente: client.nombre,
      id_responsable: actorId,
      nombre_responsable: responsibleName,
      servicios: currentServices,
      duracion_total: currentDuration,
      precio_total: currentPrice,
    };
    const lockRef = doc(
      database,
      "agenda_diaria",
      lockDocumentId(values.fecha),
    );
    const previousLockRef =
      previous &&
      doc(
        database,
        "agenda_diaria",
        lockDocumentId(previous.fecha),
      );
    const sameLock = previousLockRef?.path === lockRef.path;
    const previousLockSnapshot =
      previousLockRef && !sameLock
        ? await transaction.get(previousLockRef)
        : null;
    const lockSnapshot = await transaction.get(lockRef);

    const targetReservations = reservationsFor(lockSnapshot);
    if (values.estado !== "cancelada") {
      assertNoReservationConflict(
        targetReservations,
        start,
        end,
        appointmentId,
      );
    }

    const reservation = {
      hora_inicio: values.hora_inicio,
      hora_fin: values.hora_fin,
    };

    if (previousLockRef && previousLockRef.path !== lockRef.path) {
      const oldReservations = reservationsFor(previousLockSnapshot);
      delete oldReservations[appointmentId];
      if (Object.keys(oldReservations).length) {
        transaction.set(previousLockRef, {
          fecha: previous.fecha,
          reservas: oldReservations,
          fecha_actualizacion: serverTimestamp(),
        });
      } else {
        transaction.delete(previousLockRef);
      }
    }

    if (values.estado === "cancelada") {
      delete targetReservations[appointmentRef.id];
    } else {
      targetReservations[appointmentRef.id] = reservation;
    }

    transaction.set(lockRef, {
      id_responsable: actorId,
      fecha: values.fecha,
      reservas: targetReservations,
      fecha_actualizacion: serverTimestamp(),
    });

    const historyEntry = {
      accion: appointmentId ? "actualizada" : "creada",
      usuario_id: actorId,
      fecha: new Date().toISOString(),
    };
    const history = previous?.historial || [];
    const appointmentData = {
      ...currentValues,
      historial: [...history, historyEntry],
      fecha_actualizacion: serverTimestamp(),
    };

    if (!appointmentId) {
      appointmentData.creado_por = actorId;
      appointmentData.fecha_creacion = serverTimestamp();
    } else {
      if (previous.creado_por !== undefined) {
        appointmentData.creado_por = previous.creado_por;
      }
      if (previous.fecha_creacion !== undefined) {
        appointmentData.fecha_creacion = previous.fecha_creacion;
      }
    }

    transaction.set(appointmentRef, appointmentData);
  });

  return appointmentRef.id;
}

export async function completeAppointment(appointmentId) {
  const database = requireDatabase();
  const actorId = auth.currentUser.uid;
  const appointmentRef = doc(database, "citas", appointmentId);

  await runTransaction(database, async (transaction) => {
    const appointmentSnapshot = await transaction.get(appointmentRef);
    if (!appointmentSnapshot.exists()) {
      throw new Error("La cita ya no existe.");
    }

    const appointment = appointmentSnapshot.data();
    if (appointment.estado === "cancelada") {
      throw new Error("No se puede marcar como atendida una cita cancelada.");
    }
    if (appointment.estado === "completada") return;

    transaction.update(appointmentRef, {
      estado: "completada",
      historial: [
        ...(appointment.historial || []),
        {
          accion: "marcada_como_atendida",
          usuario_id: actorId,
          fecha: new Date().toISOString(),
        },
      ],
      fecha_actualizacion: serverTimestamp(),
    });
  });
}

export async function cancelAppointment(appointmentId) {
  const database = requireDatabase();
  const appointmentRef = doc(database, "citas", appointmentId);

  await runTransaction(database, async (transaction) => {
    const currentAppointment = await transaction.get(appointmentRef);
    if (!currentAppointment.exists()) {
      throw new Error("La cita ya no existe.");
    }

    const current = currentAppointment.data();
    const lockRef = doc(
      database,
      "agenda_diaria",
      lockDocumentId(current.fecha),
    );
    const lockSnapshot = await transaction.get(lockRef);
    const reservations = reservationsFor(lockSnapshot);
    delete reservations[appointmentId];

    if (lockSnapshot.exists() && Object.keys(reservations).length) {
      transaction.set(lockRef, {
        id_responsable: current.id_responsable || auth.currentUser.uid,
        fecha: current.fecha,
        reservas: reservations,
        fecha_actualizacion: serverTimestamp(),
      });
    } else if (lockSnapshot.exists()) {
      transaction.delete(lockRef);
    }
    transaction.update(appointmentRef, {
      estado: "cancelada",
      historial: [
        ...(current.historial || []),
        {
          accion: "cancelada",
          usuario_id: auth.currentUser.uid,
          fecha: new Date().toISOString(),
        },
      ],
      fecha_actualizacion: serverTimestamp(),
    });
  });
}

export async function deleteAppointment(appointmentId) {
  const database = requireDatabase();
  if (!appointmentId) {
    throw new Error("No se encontró la cita que deseas eliminar.");
  }

  const appointmentRef = doc(database, "citas", appointmentId);
  await runTransaction(database, async (transaction) => {
    const appointmentSnapshot = await transaction.get(appointmentRef);
    if (!appointmentSnapshot.exists()) {
      throw new Error("La cita ya no existe.");
    }

    const appointment = appointmentSnapshot.data();
    const lockRef = doc(
      database,
      "agenda_diaria",
      lockDocumentId(appointment.fecha),
    );
    const lockSnapshot = await transaction.get(lockRef);
    if (lockSnapshot.exists()) {
      const reservations = reservationsFor(lockSnapshot);
      delete reservations[appointmentId];
      if (Object.keys(reservations).length) {
        transaction.set(lockRef, {
          id_responsable: auth.currentUser.uid,
          fecha: appointment.fecha,
          reservas: reservations,
          fecha_actualizacion: serverTimestamp(),
        });
      } else {
        transaction.delete(lockRef);
      }
    }
    transaction.delete(appointmentRef);
  });
}

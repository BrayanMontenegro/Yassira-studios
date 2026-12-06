import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";

import { auth } from "./config";
import { db } from "./firestore";

function requireDatabase() {
  if (!db || !auth?.currentUser) {
    throw new Error("Debes iniciar sesión y configurar Firebase para continuar.");
  }
  return db;
}

export async function listRecords(collectionName) {
  const database = requireDatabase();
  const result = await getDocs(collection(database, collectionName));

  return result.docs.map((snapshot) => ({
    ...snapshot.data(),
    id: snapshot.id,
  }));
}

export async function saveRecord(collectionName, recordId, values) {
  const database = requireDatabase();
  const actorId = auth.currentUser.uid;
  const record = {
    ...values,
    fecha_actualizacion: serverTimestamp(),
  };

  if (recordId) {
    await updateDoc(doc(database, collectionName, recordId), record);
    return recordId;
  }

  const created = await addDoc(collection(database, collectionName), {
    ...record,
    creado_por: actorId,
    fecha_creacion: serverTimestamp(),
  });

  return created.id;
}

export async function deleteRecord(collectionName, recordId) {
  const database = requireDatabase();
  if (!recordId) {
    throw new Error("No se encontró el registro que deseas eliminar.");
  }

  await deleteDoc(doc(database, collectionName, recordId));
}

import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import { auth } from "./config";
import { db } from "./firestore";

export async function signIn(email, password) {
  if (!auth || !db) {
    throw new Error("Firebase no está configurado");
  }

  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password,
  );
  const profileSnapshot = await getDoc(doc(db, "usuarios", credential.user.uid));

  if (profileSnapshot.exists() && profileSnapshot.data().activo === false) {
    await firebaseSignOut(auth);
    throw new Error("Cuenta inactiva");
  }

  return credential;
}

export function resetPassword(email) {
  if (!auth) {
    return Promise.reject(new Error("Firebase no está configurado"));
  }
  return sendPasswordResetEmail(auth, email.trim());
}

export function signOut() {
  if (!auth) {
    return Promise.resolve();
  }
  return firebaseSignOut(auth);
}

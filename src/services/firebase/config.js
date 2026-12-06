
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: import.meta.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: import.meta.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  measurementId: import.meta.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

const requiredConfig = [
  ["apiKey", firebaseConfig.apiKey],
  ["authDomain", firebaseConfig.authDomain],
  ["projectId", firebaseConfig.projectId],
  ["appId", firebaseConfig.appId],
];

const missingConfig = requiredConfig
  .filter(([, value]) => !value)
  .map(([name]) => name);

export let firebaseConfigurationError =
  missingConfig.length > 0
    ? `Faltan variables de Firebase: ${missingConfig.join(", ")}.`
    : null;

/** @type {import("firebase/app").FirebaseApp|null} */
let app = null;
/** @type {import("firebase/auth").Auth|null} */
let auth = null;
/** @type {import("firebase/firestore").Firestore|null} */
let db = null;
/** @type {import("firebase/storage").FirebaseStorage|null} */
let storage = null;

if (!firebaseConfigurationError) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    auth = getAuth(app);
    db = getFirestore(app);
    storage = getStorage(app);
  } catch {
    firebaseConfigurationError =
      "La configuración de Firebase no es válida. Revisa la API key y el proyecto.";
  }
}

export { auth, db, storage };
export default app;

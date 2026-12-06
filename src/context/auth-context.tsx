import { User, onAuthStateChanged } from "firebase/auth";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import {
  PropsWithChildren,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { auth, firebaseConfigurationError } from "@/services/firebase/config";
import { db } from "@/services/firebase/firestore";

export type UserProfile = {
  activo?: boolean;
  nombre?: string;
  telefono?: string;
  rol?: "administradora" | "empleado";
};

export type AccountProfile = {
  id: string;
  UID?: string;
  correo?: string;
  nombre_completo?: string;
  numero_telefono?: string;
  rol?: string;
};

type AuthContextValue = {
  user: User | null;
  profile: UserProfile | null;
  accountProfile: AccountProfile | null;
  accountProfileError: string | null;
  isLoading: boolean;
  configurationError: string | null;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [accountProfile, setAccountProfile] = useState<AccountProfile | null>(null);
  const [accountProfileError, setAccountProfileError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(auth));

  useEffect(() => {
      if (!auth) {
        return;
      }

      return onAuthStateChanged(auth, (nextUser) => {
        setUser(nextUser);
        setProfile(null);
        setAccountProfile(null);
        setAccountProfileError(null);
        setIsLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!user || !db) {
      return;
    }

    return onSnapshot(
      doc(db, "usuarios", user.uid),
      (snapshot) => {
        setProfile(snapshot.exists() ? (snapshot.data() as UserProfile) : null);
      },
      () => setProfile(null),
    );
  }, [user]);

  useEffect(() => {
    if (!user || !db) return undefined;

    let active = true;
    const profileQuery = query(
      collection(db, "perfil"),
      where("UID", "==", user.uid),
      limit(1),
    );

    return onSnapshot(
      profileQuery,
      (snapshot) => {
        if (!active) return;
        const matchingProfile = snapshot.docs[0];
        setAccountProfile(
          matchingProfile
            ? ({
                id: matchingProfile.id,
                ...matchingProfile.data(),
              } as AccountProfile)
            : null,
        );
        setAccountProfileError(
          matchingProfile
            ? null
            : "No encontramos un perfil con el UID de esta sesión.",
        );
      },
      (error) => {
        if (!active) return;
        console.error("No se pudo cargar el perfil del usuario.", error);
        setAccountProfile(null);
        setAccountProfileError("No se pudo leer el perfil desde Firestore.");
      },
    );
  }, [user]);

  const value = useMemo(
    () => ({
      user,
      profile,
      accountProfile,
      accountProfileError,
      isLoading,
      configurationError: firebaseConfigurationError,
    }),
    [user, profile, accountProfile, accountProfileError, isLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth debe utilizarse dentro de AuthProvider");
  }
  return value;
}

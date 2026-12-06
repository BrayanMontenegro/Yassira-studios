import {
  doc,
  updateDoc,
} from "firebase/firestore";
import { Link } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/context/auth-context";
import { db } from "@/services/firebase/firestore";
import {
  isValidPersonName,
  sanitizeDigits,
  sanitizeLetters,
} from "@/utils/form-validation";

const COLORS = {
  background: "#FFF9F5",
  white: "#FFFFFF",
  roseDark: "#B96F88",
  beige: "#E9DED4",
  gold: "#C6A46A",
  text: "#393238",
  muted: "#81777C",
  error: "#A33A55",
  success: "#527A5A",
  pale: "#FBF0F3",
};

export default function SettingsScreen() {
  const { user, profile, accountProfile, accountProfileError } = useAuth();
  const [name, setName] = useState(null);
  const [phone, setPhone] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const nameValue = sanitizeLetters(
    name ??
      accountProfile?.nombre_completo ??
      profile?.nombre ??
      user?.displayName ??
      "",
  );
  const phoneValue = sanitizeDigits(
    phone ?? accountProfile?.numero_telefono ?? profile?.telefono ?? "",
    15,
  );

  async function saveProfile() {
    const cleanName = nameValue.trim();
    if (!isValidPersonName(cleanName)) {
      setError("Ingresa un nombre válido usando solo letras, espacios o guiones.");
      return;
    }
    const phoneDigits = sanitizeDigits(phoneValue, 15);
    if (phoneDigits && (phoneDigits.length < 7 || phoneDigits.length > 15)) {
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
        numero_telefono: phoneDigits,
      });
      setSaved(true);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "No se pudo guardar el perfil.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Link href="/(app)" asChild>
          <Pressable style={styles.backButton}>
            <Text style={styles.backText}>‹  Volver al panel</Text>
          </Pressable>
        </Link>

        <View style={styles.header}>
          <Text style={styles.eyebrow}>YASSIRA STUDIO · CONFIGURACIÓN</Text>
          <Text style={styles.title}>Perfil</Text>
          <Text style={styles.description}>
            Actualiza tu nombre y teléfono de contacto.
          </Text>
        </View>

        <View style={styles.formCard}>
          <View style={styles.field}>
            <Text style={styles.label}>Nombre completo *</Text>
            <TextInput
              value={nameValue}
              onChangeText={(value) => setName(sanitizeLetters(value))}
              autoCapitalize="words"
              placeholder="Tu nombre"
              placeholderTextColor="#A89A96"
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Número de teléfono</Text>
            <TextInput
              value={phoneValue}
              onChangeText={(value) => setPhone(sanitizeDigits(value, 15))}
              keyboardType="phone-pad"
              maxLength={15}
              placeholder="Tu número de contacto"
              placeholderTextColor="#A89A96"
              style={styles.input}
            />
          </View>

          <View style={styles.readOnlyField}>
            <Text style={styles.label}>Correo electrónico</Text>
            <Text style={styles.readOnlyValue}>
              {accountProfile?.correo || user?.email || "No disponible"}
            </Text>
          </View>

          <View style={styles.readOnlyField}>
            <Text style={styles.label}>Rol</Text>
            <Text style={styles.readOnlyValue}>
              {accountProfile?.rol ||
                (profile?.rol === "administradora"
                  ? "Administradora"
                  : "No configurado")}
            </Text>
          </View>

          {accountProfileError ? (
            <Text style={styles.notice}>
              {accountProfileError} Verifica que el campo UID de la colección
              perfil coincida exactamente con el UID autenticado.
            </Text>
          ) : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {saved ? <Text style={styles.success}>Perfil actualizado correctamente.</Text> : null}

          <Pressable
            disabled={saving || !accountProfile}
            onPress={saveProfile}
            style={({ pressed }) => [
              styles.saveButton,
              (saving || !accountProfile) && styles.disabledButton,
              pressed && !saving && styles.pressed,
            ]}>
            {saving ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.saveText}>Guardar cambios</Text>
            )}
          </Pressable>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: COLORS.background,
    flex: 1,
  },
  content: {
    alignSelf: "center",
    gap: 20,
    maxWidth: 760,
    padding: 20,
    paddingBottom: 36,
    width: "100%",
  },
  backButton: {
    alignSelf: "flex-start",
    paddingRight: 12,
    paddingVertical: 6,
  },
  backText: {
    color: COLORS.roseDark,
    fontSize: 15,
    fontWeight: "600",
  },
  header: {
    gap: 6,
  },
  eyebrow: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  title: {
    color: COLORS.text,
    fontSize: 27,
    fontWeight: "700",
  },
  description: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  formCard: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 18,
    borderWidth: 1,
    gap: 17,
    padding: 20,
  },
  field: {
    gap: 7,
  },
  label: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
  },
  input: {
    borderColor: COLORS.beige,
    borderRadius: 11,
    borderWidth: 1,
    color: COLORS.text,
    height: 48,
    paddingHorizontal: 13,
  },
  readOnlyField: {
    backgroundColor: COLORS.pale,
    borderRadius: 11,
    gap: 5,
    padding: 12,
  },
  readOnlyValue: {
    color: COLORS.muted,
    fontSize: 14,
  },
  notice: {
    backgroundColor: "#FFF3CD",
    borderRadius: 10,
    color: "#664D03",
    fontSize: 12,
    lineHeight: 18,
    padding: 12,
  },
  error: {
    color: COLORS.error,
    fontSize: 13,
  },
  success: {
    color: COLORS.success,
    fontSize: 13,
    fontWeight: "600",
  },
  saveButton: {
    alignItems: "center",
    backgroundColor: COLORS.roseDark,
    borderRadius: 11,
    height: 48,
    justifyContent: "center",
    marginTop: 2,
  },
  disabledButton: {
    opacity: 0.5,
  },
  saveText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.76,
  },
});

import { Link } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { resetPassword } from "@/services/firebase/auth";
import { isValidEmail, normalizeEmail } from "@/utils/form-validation";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleReset() {
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      setMessage("Ingresa tu correo electrónico.");
      return;
    }

    setSubmitting(true);
    setMessage("");
    try {
      await resetPassword(cleanEmail);
      setMessage("Revisa tu correo para restablecer la contraseña.");
    } catch {
      setMessage("No fue posible enviar el correo. Revisa el dato ingresado.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.title}>Recuperar contraseña</Text>
        <Text style={styles.label}>Correo electrónico</Text>
        <TextInput
          value={email}
          onChangeText={(value) => setEmail(normalizeEmail(value))}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="correo@ejemplo.com"
          style={styles.input}
        />
        {message ? <Text style={styles.message}>{message}</Text> : null}
        <Pressable
          disabled={submitting}
          onPress={handleReset}
          style={({ pressed }) => [
            styles.button,
            (pressed || submitting) && styles.buttonPressed,
          ]}>
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Enviar enlace</Text>
          )}
        </Pressable>
        <Link href="/sign-in" asChild>
          <Pressable style={styles.linkButton}>
            <Text style={styles.linkText}>Volver a iniciar sesión</Text>
          </Pressable>
        </Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: "#FFF9F5" },
  card: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    padding: 24,
  },
  title: { color: "#393238", fontSize: 26, fontWeight: "700", marginBottom: 24, textAlign: "center" },
  label: { color: "#393238", fontWeight: "600", marginBottom: 8 },
  input: { borderWidth: 1, borderColor: "#E9DED4", borderRadius: 12, height: 52, marginBottom: 16, paddingHorizontal: 14 },
  message: { color: "#393238", marginBottom: 12 },
  button: { alignItems: "center", backgroundColor: "#B96F88", borderRadius: 12, height: 52, justifyContent: "center" },
  buttonPressed: { opacity: 0.78 },
  buttonText: { color: "#FFFFFF", fontWeight: "700" },
  linkButton: { alignItems: "center", marginTop: 16, padding: 8 },
  linkText: { color: "#B96F88", fontWeight: "600" },
});

import { Link } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { signIn } from "@/services/firebase/auth";
import { useAuth } from "@/context/auth-context";
import { isValidEmail, normalizeEmail } from "@/utils/form-validation";

export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { configurationError } = useAuth();

  async function handleSignIn() {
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
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.screen}>
      <View style={styles.card}>
        <Image
          accessibilityLabel="Logotipo de Yassira Beauty Studio"
          source={require("@/assets/images/Yassi.png")}
          resizeMode="contain"
          style={styles.brandLogo}
        />
        <Text style={styles.title}>Iniciar sesión</Text>

        {configurationError ? (
          <Text style={styles.error}>{configurationError}</Text>
        ) : null}

        <Text style={styles.label}>Correo electrónico</Text>
        <TextInput
          value={email}
          onChangeText={(value) => setEmail(normalizeEmail(value))}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="correo@ejemplo.com"
          placeholderTextColor="#A89A96"
          style={styles.input}
        />

        <Text style={styles.label}>Contraseña</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Tu contraseña"
          placeholderTextColor="#A89A96"
          style={styles.input}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          disabled={submitting}
          onPress={handleSignIn}
          style={({ pressed }) => [
            styles.button,
            (pressed || submitting) && styles.buttonPressed,
          ]}>
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>Entrar</Text>
          )}
        </Pressable>

        <Link href="/forgot-password" asChild>
          <Pressable style={styles.linkButton}>
            <Text style={styles.linkText}>¿Olvidaste tu contraseña?</Text>
          </Pressable>
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#FFF9F5",
  },
  card: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    borderRadius: 24,
    backgroundColor: "#FFFFFF",
    padding: 24,
  },
  brandLogo: {
    alignSelf: "center",
    height: 136,
    marginBottom: 8,
    width: 170,
  },
  title: {
    color: "#393238",
    fontSize: 28,
    fontWeight: "700",
    marginTop: 8,
    marginBottom: 24,
    textAlign: "center",
  },
  label: {
    color: "#393238",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E9DED4",
    borderRadius: 12,
    color: "#393238",
    marginBottom: 16,
    paddingHorizontal: 14,
    height: 52,
  },
  error: {
    color: "#A33A55",
    marginBottom: 12,
  },
  button: {
    alignItems: "center",
    backgroundColor: "#B96F88",
    borderRadius: 12,
    height: 52,
    justifyContent: "center",
  },
  buttonPressed: { opacity: 0.78 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  linkButton: { alignItems: "center", marginTop: 16, padding: 8 },
  linkText: { color: "#B96F88", fontWeight: "600" },
});

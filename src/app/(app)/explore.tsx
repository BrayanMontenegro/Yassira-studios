import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/context/auth-context";
import { signOut } from "@/services/firebase/auth";

export default function AccountScreen() {
  const { user, profile } = useAuth();

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>Mi cuenta</Text>
      <View style={styles.card}>
        <Text style={styles.label}>Nombre</Text>
        <Text style={styles.value}>{profile?.nombre ?? "Sin configurar"}</Text>
        <Text style={styles.label}>Correo</Text>
        <Text style={styles.value}>{user?.email}</Text>
        <Text style={styles.label}>Rol</Text>
        <Text style={styles.value}>{profile?.rol ?? "Sin configurar"}</Text>
      </View>
      <Pressable onPress={signOut} style={styles.button}>
        <Text style={styles.buttonText}>Cerrar sesión</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFF9F5", padding: 24, gap: 16 },
  title: { color: "#393238", fontSize: 28, fontWeight: "700" },
  card: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 20, gap: 4 },
  label: { color: "#A28F87", fontSize: 12, fontWeight: "700", marginTop: 8 },
  value: { color: "#393238", fontSize: 16 },
  button: {
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#B96F88",
    borderRadius: 12,
    marginTop: "auto",
    paddingVertical: 14,
  },
  buttonText: { color: "#B96F88", fontWeight: "700" },
});

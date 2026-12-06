import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ManagementSection({
  title,
  description,
  emptyTitle,
  emptyDescription,
}) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.content}>
        <Link href="/(app)" asChild>
          <Pressable style={styles.backButton}>
            <Text style={styles.backText}>‹  Volver al panel</Text>
          </Pressable>
        </Link>

        <View style={styles.header}>
          <Text style={styles.eyebrow}>YASIRA STUDIO  /  ADMINISTRACIÓN</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.emptyIcon}>
            <Text style={styles.emptyIconText}>—</Text>
          </View>
          <Text style={styles.emptyTitle}>{emptyTitle}</Text>
          <Text style={styles.emptyDescription}>{emptyDescription}</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: "#FFF9F5",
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
    color: "#B96F88",
    fontSize: 15,
    fontWeight: "600",
  },
  header: {
    gap: 6,
  },
  eyebrow: {
    color: "#B96F88",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  title: {
    color: "#393238",
    fontSize: 28,
    fontWeight: "700",
  },
  description: {
    color: "#81777C",
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderColor: "#E9DED4",
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  emptyIcon: {
    alignItems: "center",
    backgroundColor: "#FBF0F3",
    borderRadius: 24,
    height: 48,
    justifyContent: "center",
    marginBottom: 16,
    width: 48,
  },
  emptyIconText: {
    color: "#B96F88",
    fontSize: 24,
    fontWeight: "700",
  },
  emptyTitle: {
    color: "#393238",
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyDescription: {
    color: "#81777C",
    lineHeight: 22,
    marginTop: 8,
    maxWidth: 420,
    textAlign: "center",
  },
});

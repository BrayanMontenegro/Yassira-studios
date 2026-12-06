import { Link } from "expo-router";
import { SymbolView } from "expo-symbols";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/context/auth-context";
import { signOut } from "@/services/firebase/auth";

const COLORS = {
  background: "#FFF9F5",
  white: "#FFFFFF",
  roseDark: "#B96F88",
  beige: "#E9DED4",
  gold: "#C6A46A",
  text: "#393238",
  muted: "#81777C",
  roseTint: "#FBF0F3",
};

const menuItems = [
  {
    href: "/(management)/inventario",
    title: "Inventario",
    description: "Productos y existencias",
    icon: { ios: "shippingbox", android: "inventory_2", web: "inventory_2" },
  },
  {
    title: "Finanzas",
    description: "Ingresos y movimientos",
    icon: { ios: "chart.bar", android: "monitoring", web: "monitoring" },
    comingSoon: true,
  },
  {
    href: "/(management)/configuracion",
    title: "Configuración",
    description: "Tu perfil y datos de contacto",
    icon: { ios: "gearshape", android: "settings", web: "settings" },
  },
  {
    title: "Reportes",
    description: "Resumen de operaciones",
    icon: { ios: "doc.text", android: "description", web: "description" },
    comingSoon: true,
  },
];

export default function MoreScreen() {
  const { user, profile, accountProfile } = useAuth();
  const displayName =
    accountProfile?.nombre_completo ||
    profile?.nombre ||
    user?.displayName ||
    "Yassira";

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>YASSIRA STUDIO</Text>
          <Text style={styles.title}>Más opciones</Text>
          <Text style={styles.subtitle}>Accesos y configuración de tu espacio.</Text>
        </View>

        <View style={styles.accountCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {displayName.slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={styles.accountCopy}>
            <Text style={styles.accountName}>
              {displayName}
            </Text>
            <Text style={styles.accountEmail}>
              {accountProfile?.correo || user?.email}
            </Text>
          </View>
        </View>

        <View style={styles.notificationCard}>
          <View style={styles.iconBadge}>
            <SymbolView
              name={{ ios: "bell", android: "notifications_none", web: "notifications_none" }}
              tintColor={COLORS.roseDark}
              size={20}
            />
          </View>
          <View style={styles.itemCopy}>
            <Text style={styles.itemTitle}>Notificaciones</Text>
            <Text style={styles.itemDescription}>
              Se habilitarán al integrar Expo Notifications.
            </Text>
          </View>
          <View style={styles.comingBadge}>
            <Text style={styles.comingText}>PRONTO</Text>
          </View>
        </View>

        <View style={styles.menu}>
          {menuItems.map((item) => {
            const content = (
              <>
                <View style={styles.iconBadge}>
                  <SymbolView name={item.icon} tintColor={COLORS.roseDark} size={20} />
                </View>
                <View style={styles.itemCopy}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text style={styles.itemDescription}>{item.description}</Text>
                </View>
                {item.comingSoon ? (
                  <View style={styles.comingBadge}>
                    <Text style={styles.comingText}>PRONTO</Text>
                  </View>
                ) : (
                  <Text style={styles.chevron}>›</Text>
                )}
              </>
            );

            if (item.href) {
              return (
                <Link key={item.title} href={item.href} asChild>
                  <Pressable
                    style={({ pressed }) => [
                      styles.menuItem,
                      pressed && styles.pressed,
                    ]}>
                    {content}
                  </Pressable>
                </Link>
              );
            }

            return (
              <View
                key={item.title}
                accessibilityLabel={`${item.title}, próximamente`}
                style={[styles.menuItem, styles.comingSoonItem]}>
                {content}
              </View>
            );
          })}
        </View>

        <Pressable
          onPress={signOut}
          style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}>
          <Text style={styles.signOutText}>Cerrar sesión</Text>
        </Pressable>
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
    gap: 18,
    maxWidth: 900,
    paddingBottom: 30,
    paddingHorizontal: 20,
    paddingTop: 26,
    width: "100%",
  },
  heading: {
    gap: 5,
    marginBottom: 4,
  },
  eyebrow: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.6,
  },
  title: {
    color: COLORS.text,
    fontSize: 26,
    fontWeight: "700",
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  accountCard: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 13,
    padding: 16,
  },
  avatar: {
    alignItems: "center",
    backgroundColor: COLORS.roseDark,
    borderRadius: 23,
    height: 46,
    justifyContent: "center",
    width: 46,
  },
  avatarText: {
    color: COLORS.white,
    fontWeight: "700",
  },
  accountCopy: {
    flex: 1,
    gap: 3,
  },
  accountName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
  },
  accountEmail: {
    color: COLORS.muted,
    fontSize: 12,
  },
  notificationCard: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    padding: 15,
  },
  menu: {
    gap: 10,
  },
  menuItem: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 76,
    padding: 14,
  },
  comingSoonItem: {
    opacity: 0.78,
  },
  iconBadge: {
    alignItems: "center",
    backgroundColor: COLORS.roseTint,
    borderRadius: 12,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  itemCopy: {
    flex: 1,
    gap: 3,
  },
  itemTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },
  itemDescription: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  comingBadge: {
    backgroundColor: COLORS.roseTint,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  comingText: {
    color: COLORS.roseDark,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  chevron: {
    color: COLORS.roseDark,
    fontSize: 25,
    lineHeight: 28,
  },
  signOut: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.roseDark,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 5,
    paddingVertical: 13,
  },
  signOutText: {
    color: COLORS.roseDark,
    fontSize: 14,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.75,
  },
});

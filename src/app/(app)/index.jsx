import { Link, usePathname } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/context/auth-context";
import { getDashboardSummary } from "@/services/firebase/dashboard";
import {
  EmptyState,
  MetricCard,
  QuickActionCard,
  SectionHeading,
} from "@/components/dashboard-widgets";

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

const actions = [
  {
    href: "/(app)/agenda",
    title: "Nueva cita",
    description: "Ir a la agenda",
    icon: { ios: "plus", android: "add", web: "add" },
  },
  {
    href: "/(app)/clientes",
    title: "Registrar cliente",
    description: "Abrir clientes",
    icon: { ios: "person.crop.circle.badge.plus", android: "person_add", web: "person_add" },
  },
  {
    href: "/(app)/servicios",
    title: "Consultar servicios",
    description: "Ver el catálogo",
    icon: { ios: "sparkles", android: "auto_awesome", web: "auto_awesome" },
  },
  {
    href: "/(app)/agenda",
    title: "Ver calendario",
    description: "Consultar la agenda",
    icon: { ios: "calendar", android: "calendar_month", web: "calendar_month" },
  },
];

const APPOINTMENT_STATUS = {
  pendiente: { label: "Pendiente", background: "#FFF3CD", color: "#775B00" },
  confirmada: { label: "Confirmada", background: "#E8F3FF", color: "#245B8F" },
  en_proceso: { label: "En proceso", background: "#F1EAFE", color: "#6341A5" },
  completada: { label: "Completada", background: "#E8F5EC", color: "#28613B" },
};

function getGreeting(hour) {
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

function formatToday(date) {
  const formatted = date.toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function getInitials(name) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "YS"
  );
}

function formatAppointmentDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
  });
}

export default function HomeScreen() {
  const { user, profile, accountProfile, accountProfileError } = useAuth();
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState("");
  const [summaryLoading, setSummaryLoading] = useState(true);
  const now = new Date();
  const displayName =
    accountProfile?.nombre_completo ||
    profile?.nombre ||
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "Yassira";
  const wideLayout = width >= 760;
  const fetchSummary = useCallback(() => getDashboardSummary(), []);
  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    setSummaryError("");
    try {
      setSummary(await fetchSummary());
    } catch (error) {
      setSummary(null);
      setSummaryError(
        error instanceof Error ? error.message : "No se pudieron cargar las citas.",
      );
    } finally {
      setSummaryLoading(false);
    }
  }, [fetchSummary]);

  useEffect(() => {
    if (pathname !== "/") return undefined;
    let active = true;
    fetchSummary()
      .then((result) => {
        if (active) setSummary(result);
      })
      .catch((error) => {
        if (!active) return;
        setSummary(null);
        setSummaryError(
          error instanceof Error ? error.message : "No se pudieron cargar las citas.",
        );
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchSummary, pathname]);

  const metrics = [
    {
      title: "Citas de hoy",
      note: summaryError ? "No disponible" : "Citas no canceladas",
      icon: { ios: "calendar", android: "calendar_month", web: "calendar_month" },
      value: summary ? String(summary.appointmentsToday) : "—",
    },
    {
      title: "Pendientes",
      note: summaryError ? "No disponible" : "Por atender hoy",
      icon: { ios: "clock", android: "schedule", web: "schedule" },
      value: summary ? String(summary.pending) : "—",
    },
    {
      title: "Completadas",
      note: summaryError ? "No disponible" : "Finalizadas hoy",
      icon: { ios: "checkmark.circle", android: "task_alt", web: "task_alt" },
      value: summary ? String(summary.completed) : "—",
    },
    {
      title: "Ingresos del día",
      note: summaryError ? "No disponible" : "De citas completadas",
      icon: { ios: "dollarsign.circle", android: "payments", web: "payments" },
      value: summary ? `C$${summary.revenue.toFixed(2)}` : "—",
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={summaryLoading}
            onRefresh={loadSummary}
            tintColor={COLORS.roseDark}
          />
        }
        showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <View style={styles.logoMark}>
              <Text style={styles.logoLetter}>Y</Text>
              <View style={styles.logoSparkle}>
                <SymbolView
                  name={{ ios: "sparkle", android: "auto_awesome", web: "auto_awesome" }}
                  tintColor={COLORS.gold}
                  size={12}
                />
              </View>
            </View>
            <View>
              <Text style={styles.brandName}>Yassira Studio</Text>
              <Text style={styles.brandCaption}>BEAUTY & CARE</Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Link href="/(app)/mas" asChild>
              <Pressable
                accessibilityLabel="Abrir notificaciones"
                style={({ pressed }) => [
                  styles.notificationButton,
                  pressed && styles.pressed,
                ]}>
                <SymbolView
                  name={{
                    ios: "bell",
                    android: "notifications_none",
                    web: "notifications_none",
                  }}
                  tintColor={COLORS.text}
                  size={20}
                />
              </Pressable>
            </Link>
            <Link href="/(app)/mas" asChild>
              <Pressable
                accessibilityLabel={`Abrir opciones de ${displayName}`}
                style={({ pressed }) => [
                  styles.avatar,
                  pressed && styles.pressed,
                ]}>
                <Text style={styles.avatarText}>{getInitials(displayName)}</Text>
              </Pressable>
            </Link>
          </View>
        </View>

        <View style={styles.greeting}>
          <Text style={styles.greetingText}>
            ¡{getGreeting(now.getHours())}, {displayName}!
          </Text>
          <Text style={styles.dateText}>{formatToday(now)}</Text>
          {accountProfileError ? (
            <Text style={styles.loadError}>{accountProfileError}</Text>
          ) : null}
        </View>

        <View style={styles.section}>
          <SectionHeading
            title="Resumen del día"
            subtitle="Un vistazo rápido a la actividad del estudio."
          />
          <View style={styles.metricsGrid}>
            {metrics.map((metric) => (
              <MetricCard
                key={metric.title}
                title={metric.title}
                note={
                  summaryError
                    ? metric.note
                    : summary
                      ? metric.note
                      : "Cargando desde Firestore…"
                }
                icon={metric.icon}
                value={metric.value}
                style={{ width: wideLayout ? "23.5%" : "48%" }}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeading
            title="Próximas citas"
            subtitle="Tu agenda más cercana, en un solo lugar."
            action="Ver agenda"
            href="/(app)/agenda"
          />
          {summaryError ? (
            <Text style={styles.loadError}>{summaryError}</Text>
          ) : summary ? (
            summary.upcoming.length ? (
              <View style={styles.upcomingList}>
                {summary.upcoming.map((appointment) => {
                  const status =
                    APPOINTMENT_STATUS[appointment.estado] ||
                    APPOINTMENT_STATUS.pendiente;
                  return (
                    <View key={appointment.id} style={styles.upcomingCard}>
                      <View style={styles.upcomingTime}>
                        <Text style={styles.upcomingTimeText}>
                          {appointment.hora_inicio}
                        </Text>
                        <Text style={styles.upcomingDateText}>
                          {formatAppointmentDate(appointment.fecha)}
                        </Text>
                      </View>
                      <View style={styles.upcomingCopy}>
                        <Text style={styles.upcomingClient}>
                          {appointment.nombre_cliente || "Cliente"}
                        </Text>
                        <Text style={styles.upcomingDetail}>
                          {(appointment.servicios || [])
                            .map((item) => item.nombre)
                            .join(", ")}
                        </Text>
                        <Text style={styles.upcomingDetail}>
                          {appointment.nombre_responsable ||
                            appointment.nombre_empleado ||
                            "Yassira"}{" "}
                          ·{" "}
                          {appointment.duracion_total || 0} min
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.upcomingStatus,
                          { backgroundColor: status.background },
                        ]}>
                        <Text
                          style={[
                            styles.upcomingStatusText,
                            { color: status.color },
                          ]}>
                          {status.label}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <EmptyState
                icon={{ ios: "calendar", android: "calendar_month", web: "calendar_month" }}
                title="No hay próximas citas"
                description="Cuando registres una cita aparecerá aquí."
                action="Registrar cita"
                href="/(app)/agenda"
              />
            )
          ) : (
            <ActivityIndicator color={COLORS.roseDark} style={styles.loader} />
          )}
        </View>

        <View style={styles.section}>
          <SectionHeading
            title="Acciones rápidas"
            subtitle="Accede directamente a las tareas más comunes."
          />
          <View style={styles.actionsGrid}>
            {actions.map((action) => (
              <QuickActionCard
                key={action.title}
                {...action}
                style={{ width: wideLayout ? "23.5%" : "48%" }}
              />
            ))}
          </View>
        </View>

        <Text style={styles.footer}>Un espacio para cuidar cada detalle.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    alignSelf: "center",
    gap: 25,
    maxWidth: 1040,
    paddingBottom: 30,
    paddingHorizontal: 20,
    paddingTop: 16,
    width: "100%",
  },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  brand: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },
  logoMark: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 14,
    borderWidth: 1,
    height: 46,
    justifyContent: "center",
    position: "relative",
    width: 46,
  },
  logoLetter: {
    color: COLORS.roseDark,
    fontFamily: "serif",
    fontSize: 25,
    fontWeight: "600",
  },
  logoSparkle: {
    bottom: 4,
    position: "absolute",
    right: 3,
  },
  brandName: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "700",
  },
  brandCaption: {
    color: COLORS.gold,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.6,
    marginTop: 2,
  },
  headerActions: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },
  notificationButton: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 22,
    borderWidth: 1,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  avatar: {
    alignItems: "center",
    backgroundColor: COLORS.roseDark,
    borderColor: COLORS.white,
    borderRadius: 22,
    borderWidth: 2,
    height: 42,
    justifyContent: "center",
    overflow: "hidden",
    width: 42,
  },
  avatarText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
  greeting: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 19,
  },
  greetingText: {
    color: COLORS.text,
    fontSize: 23,
    fontWeight: "700",
    lineHeight: 31,
  },
  dateText: {
    color: COLORS.muted,
    fontSize: 14,
    marginTop: 5,
    textTransform: "capitalize",
  },
  section: {
    gap: 13,
  },
  loadError: {
    backgroundColor: "#FFF3CD",
    borderRadius: 12,
    color: "#664D03",
    lineHeight: 20,
    padding: 14,
  },
  loader: {
    marginVertical: 28,
  },
  upcomingList: {
    gap: 10,
  },
  upcomingCard: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    padding: 13,
  },
  upcomingTime: {
    alignItems: "center",
    backgroundColor: COLORS.roseTint,
    borderRadius: 11,
    minWidth: 60,
    paddingHorizontal: 7,
    paddingVertical: 9,
  },
  upcomingTimeText: {
    color: COLORS.roseDark,
    fontSize: 13,
    fontWeight: "700",
  },
  upcomingDateText: {
    color: COLORS.muted,
    fontSize: 9,
    marginTop: 3,
    textTransform: "capitalize",
  },
  upcomingCopy: {
    flex: 1,
    gap: 3,
  },
  upcomingClient: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },
  upcomingDetail: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  upcomingStatus: {
    backgroundColor: "#FFF3CD",
    borderRadius: 7,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  upcomingStatusText: {
    color: "#775B00",
    fontSize: 9,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  actionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  footer: {
    color: COLORS.gold,
    fontSize: 12,
    fontStyle: "italic",
    paddingBottom: 6,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.76,
  },
});

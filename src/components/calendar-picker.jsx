import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

const COLORS = {
  white: "#FFFFFF",
  roseDark: "#B96F88",
  beige: "#E9DED4",
  text: "#393238",
  muted: "#81777C",
  pale: "#FBF0F3",
};

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

function localDateString(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function dateFromString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return new Date();
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return new Date();
  }
  return date;
}

export default function CalendarPicker({
  value,
  markedDates,
  onSelect,
  onClose,
}) {
  const selectedDate = dateFromString(value);
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  );
  const today = localDateString(new Date());
  const monthLabel = visibleMonth.toLocaleDateString("es-MX", {
    month: "long",
    year: "numeric",
  });
  const days = useMemo(() => {
    const first = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth(),
      1,
    );
    const offset = (first.getDay() + 6) % 7;
    const count = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + 1,
      0,
    ).getDate();
    const cells = [
      ...Array(offset).fill(null),
      ...Array.from({ length: count }, (_, index) => index + 1),
    ];
    while (cells.length % 7) cells.push(null);
    return cells;
  }, [visibleMonth]);

  function changeMonth(amount) {
    setVisibleMonth(
      (current) =>
        new Date(current.getFullYear(), current.getMonth() + amount, 1),
    );
  }

  function selectToday() {
    const now = new Date();
    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    onSelect(localDateString(now));
  }

  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Seleccionar fecha</Text>
            <Text style={styles.subtitle}>Toca un día para continuar.</Text>
          </View>
          <Pressable
            accessibilityLabel="Cerrar calendario"
            onPress={onClose}
            style={styles.closeButton}>
            <Text style={styles.closeText}>×</Text>
          </Pressable>
        </View>

        <View style={styles.monthControls}>
          <Pressable
            accessibilityLabel="Mes anterior"
            onPress={() => changeMonth(-1)}
            style={styles.monthArrow}>
            <Text style={styles.monthArrowText}>‹</Text>
          </Pressable>
          <Text style={styles.monthTitle}>
            {monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1)}
          </Text>
          <Pressable
            accessibilityLabel="Mes siguiente"
            onPress={() => changeMonth(1)}
            style={styles.monthArrow}>
            <Text style={styles.monthArrowText}>›</Text>
          </Pressable>
        </View>

        <View style={styles.calendarGrid}>
          {WEEKDAYS.map((weekday) => (
            <Text key={weekday} style={styles.weekday}>
              {weekday}
            </Text>
          ))}
          {days.map((day, index) => {
            if (day === null) {
              return <View key={`empty-${index}`} style={styles.dayCell} />;
            }
            const date = new Date(
              visibleMonth.getFullYear(),
              visibleMonth.getMonth(),
              day,
            );
            const dateValue = localDateString(date);
            const selected = dateValue === value;
            const isToday = dateValue === today;
            const marked = markedDates?.has(dateValue);
            return (
              <Pressable
                accessibilityLabel={date.toLocaleDateString("es-MX", {
                  dateStyle: "full",
                })}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                key={dateValue}
                onPress={() => onSelect(dateValue)}
                style={[
                  styles.dayCell,
                  selected && styles.selectedDay,
                  !selected && isToday && styles.todayDay,
                ]}>
                <Text
                  style={[
                    styles.dayNumber,
                    selected && styles.selectedDayNumber,
                    !selected && isToday && styles.todayDayNumber,
                  ]}>
                  {day}
                </Text>
                {marked ? (
                  <View
                    style={[
                      styles.appointmentDot,
                      selected && styles.selectedAppointmentDot,
                    ]}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerHint}>• Días con citas</Text>
          <View style={styles.footerActions}>
            <Pressable onPress={onClose} style={styles.cancelButton}>
              <Text style={styles.cancelText}>Volver</Text>
            </Pressable>
            <Pressable onPress={selectToday} style={styles.todayButton}>
              <Text style={styles.todayText}>Hoy</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    alignItems: "center",
    backgroundColor: "rgba(57, 50, 56, 0.4)",
    flex: 1,
    justifyContent: "center",
    padding: 12,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    maxWidth: 430,
    padding: 17,
    width: "100%",
  },
  header: {
    alignItems: "flex-start",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  title: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "700",
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 4,
  },
  closeButton: {
    alignItems: "center",
    backgroundColor: COLORS.pale,
    borderRadius: 17,
    height: 34,
    justifyContent: "center",
    width: 34,
  },
  closeText: {
    color: COLORS.roseDark,
    fontSize: 25,
    lineHeight: 27,
  },
  monthControls: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
  },
  monthArrow: {
    alignItems: "center",
    backgroundColor: COLORS.pale,
    borderRadius: 10,
    height: 38,
    justifyContent: "center",
    width: 40,
  },
  monthArrowText: {
    color: COLORS.roseDark,
    fontSize: 27,
    lineHeight: 31,
  },
  monthTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
  },
  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 13,
  },
  weekday: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "700",
    paddingBottom: 8,
    textAlign: "center",
    width: "14.2857%",
  },
  dayCell: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: 12,
    borderWidth: 1,
    height: 43,
    justifyContent: "center",
    marginBottom: 3,
    position: "relative",
    width: "14.2857%",
  },
  selectedDay: {
    backgroundColor: COLORS.roseDark,
  },
  todayDay: {
    borderColor: COLORS.roseDark,
  },
  dayNumber: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "500",
  },
  selectedDayNumber: {
    color: COLORS.white,
    fontWeight: "700",
  },
  todayDayNumber: {
    color: COLORS.roseDark,
    fontWeight: "700",
  },
  appointmentDot: {
    backgroundColor: COLORS.roseDark,
    borderRadius: 2,
    bottom: 4,
    height: 4,
    position: "absolute",
    width: 4,
  },
  selectedAppointmentDot: {
    backgroundColor: COLORS.white,
  },
  footer: {
    alignItems: "center",
    borderTopColor: COLORS.beige,
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 9,
    paddingTop: 13,
  },
  footerHint: {
    color: COLORS.muted,
    fontSize: 11,
  },
  footerActions: {
    flexDirection: "row",
    gap: 8,
  },
  cancelButton: {
    borderColor: COLORS.beige,
    borderRadius: 9,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 38,
    paddingHorizontal: 13,
  },
  cancelText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  todayButton: {
    backgroundColor: COLORS.roseDark,
    borderRadius: 9,
    justifyContent: "center",
    minHeight: 38,
    paddingHorizontal: 16,
  },
  todayText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
});

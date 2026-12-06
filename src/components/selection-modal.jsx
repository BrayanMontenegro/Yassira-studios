import { useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const COLORS = {
  white: "#FFFFFF",
  roseDark: "#B96F88",
  beige: "#E9DED4",
  text: "#393238",
  muted: "#81777C",
  pale: "#FBF0F3",
};

function defaultCategory(option) {
  return String(option.categoria || "").trim() || "Sin categoría";
}

export default function SelectionModal({
  title,
  subtitle,
  options,
  selectedIds,
  multiSelect = false,
  showCategories = false,
  getLabel,
  getDetail,
  getCategory = defaultCategory,
  isDisabled,
  onSelect,
  onToggle,
  onClose,
  onDone,
}) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(null);
  const categories = useMemo(() => {
    const uniqueCategories = new Map();
    options.forEach((option) => {
      const category = getCategory(option);
      const categoryKey = category.toLocaleLowerCase();
      if (!uniqueCategories.has(categoryKey)) {
        uniqueCategories.set(categoryKey, category);
      }
    });
    return Array.from(uniqueCategories.values()).sort((left, right) =>
      left.localeCompare(right, "es"),
    );
  }, [getCategory, options]);
  const filteredOptions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return options.filter((option) => {
      const matchesCategory =
        selectedCategory === null ||
        getCategory(option).toLocaleLowerCase() ===
          selectedCategory.toLocaleLowerCase();
      const searchableText = `${getLabel(option)} ${getDetail?.(option) || ""}`
        .toLocaleLowerCase();
      return matchesCategory && (!query || searchableText.includes(query));
    });
  }, [getCategory, getDetail, getLabel, options, search, selectedCategory]);

  function chooseOption(option) {
    if (multiSelect) {
      onToggle(option.id);
      return;
    }

    onSelect(option);
  }

  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.heading}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
          <Pressable
            accessibilityLabel="Volver al formulario"
            onPress={onClose}
            style={styles.closeButton}>
            <Text style={styles.closeText}>×</Text>
          </Pressable>
        </View>

        <TextInput
          autoCapitalize="none"
          onChangeText={setSearch}
          placeholder="Buscar..."
          placeholderTextColor="#A89A96"
          returnKeyType="search"
          style={styles.search}
          value={search}
        />

        {showCategories && categories.length > 0 ? (
          <ScrollView
            contentContainerStyle={styles.categoryList}
            horizontal
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}>
            {[null, ...categories].map((category) => {
              const selected = category === selectedCategory;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={category || "all-categories"}
                  onPress={() => setSelectedCategory(category)}
                  style={[
                    styles.categoryChip,
                    selected && styles.categoryChipSelected,
                  ]}>
                  <Text
                    style={[
                      styles.categoryText,
                      selected && styles.categoryTextSelected,
                    ]}>
                    {category || "Todas"}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <FlatList
          data={filteredOptions}
          keyExtractor={(option) => option.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.options}
          style={styles.optionList}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No se encontraron opciones.</Text>
          }
          renderItem={({ item }) => {
            const selected = selectedIds.includes(item.id);
            const disabled = isDisabled?.(item) && !selected;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled, selected }}
                disabled={disabled}
                onPress={() => chooseOption(item)}
                style={[
                  styles.option,
                  selected && styles.optionSelected,
                  disabled && styles.optionDisabled,
                ]}>
                <View style={styles.optionCopy}>
                  <Text style={styles.optionTitle}>{getLabel(item)}</Text>
                  {getDetail?.(item) ? (
                    <Text style={styles.optionDetail}>
                      {getDetail(item)}
                    </Text>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.selectionMark,
                    selected && styles.selectionMarkSelected,
                  ]}>
                  {selected ? <Text style={styles.checkmark}>✓</Text> : null}
                </View>
              </Pressable>
            );
          }}
        />

        {multiSelect ? (
          <View style={styles.footer}>
            <Text style={styles.selectionCount}>
              {selectedIds.length} seleccionados
            </Text>
            <Pressable onPress={onDone} style={styles.doneButton}>
              <Text style={styles.doneText}>Listo</Text>
            </Pressable>
          </View>
        ) : null}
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
    maxHeight: "92%",
    maxWidth: 560,
    overflow: "hidden",
    width: "100%",
  },
  header: {
    alignItems: "flex-start",
    borderBottomColor: COLORS.beige,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    padding: 17,
  },
  heading: {
    flex: 1,
    gap: 4,
  },
  title: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "700",
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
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
  search: {
    borderColor: COLORS.beige,
    borderRadius: 11,
    borderWidth: 1,
    color: COLORS.text,
    marginHorizontal: 16,
    marginTop: 13,
    minHeight: 44,
    paddingHorizontal: 13,
  },
  categoryList: {
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  categoryChip: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  categoryChipSelected: {
    backgroundColor: COLORS.pale,
    borderColor: COLORS.roseDark,
  },
  categoryText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "600",
  },
  categoryTextSelected: {
    color: COLORS.roseDark,
  },
  options: {
    gap: 8,
    padding: 16,
    paddingTop: 12,
  },
  optionList: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 100,
  },
  option: {
    alignItems: "center",
    borderColor: COLORS.beige,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 58,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  optionSelected: {
    backgroundColor: COLORS.pale,
    borderColor: COLORS.roseDark,
  },
  optionDisabled: {
    opacity: 0.5,
  },
  optionCopy: {
    flex: 1,
    gap: 3,
  },
  optionTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
  },
  optionDetail: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 15,
  },
  selectionMark: {
    alignItems: "center",
    borderColor: COLORS.beige,
    borderRadius: 11,
    borderWidth: 1,
    height: 22,
    justifyContent: "center",
    width: 22,
  },
  selectionMarkSelected: {
    backgroundColor: COLORS.roseDark,
    borderColor: COLORS.roseDark,
  },
  checkmark: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  emptyText: {
    color: COLORS.muted,
    fontSize: 13,
    paddingVertical: 24,
    textAlign: "center",
  },
  footer: {
    alignItems: "center",
    borderTopColor: COLORS.beige,
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 14,
  },
  selectionCount: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  doneButton: {
    backgroundColor: COLORS.roseDark,
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  doneText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
});

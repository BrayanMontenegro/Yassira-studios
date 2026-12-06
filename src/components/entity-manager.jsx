import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { deleteRecord, listRecords, saveRecord } from "@/services/firebase/records";
import {
  formatTimeInput,
  isValidEmail,
  isValidPersonName,
  normalizeEmail,
  sanitizeDateList,
  sanitizeDecimal,
  sanitizeDigits,
  sanitizeLetters,
} from "@/utils/form-validation";

const COLORS = {
  background: "#FFF9F5",
  white: "#FFFFFF",
  rose: "#E8B9C5",
  roseDark: "#B96F88",
  beige: "#E9DED4",
  text: "#393238",
  muted: "#81777C",
  error: "#A33A55",
  pale: "#FBF0F3",
};

function emptyForm(fields) {
  return fields.reduce((result, field) => {
    if (field.type === "boolean") {
      result[field.name] = field.defaultValue ?? true;
    } else if (field.type === "days") {
      result[field.name] = field.defaultValue ?? [];
    } else if (field.type === "date-list") {
      result[field.name] = field.defaultValue ?? "";
    } else {
      result[field.name] = field.defaultValue === undefined
        ? ""
        : String(field.defaultValue);
    }
    return result;
  }, {});
}

function valuesForEdit(fields, record) {
  const values = emptyForm(fields);
  for (const field of fields) {
    const value = record[field.name];
    if (field.type === "date-list") {
      values[field.name] = Array.isArray(value) ? value.join(", ") : "";
    } else if (field.type === "days") {
      values[field.name] = Array.isArray(value) ? value : [];
    } else if (field.type === "boolean") {
      values[field.name] = value !== false;
    } else if (value !== undefined && value !== null) {
      values[field.name] = filterFieldInput(field, String(value));
    }
  }
  return values;
}

function serializeForm(fields, values) {
  const result = {};
  for (const field of fields) {
    const value = values[field.name];

    if (field.required && field.type !== "boolean" && field.type !== "days" && !String(value ?? "").trim()) {
      throw new Error(`Completa el campo ${field.label.toLowerCase()}.`);
    }

    if (field.type === "boolean") {
      result[field.name] = Boolean(value);
    } else if (field.type === "days") {
      if (field.required && value.length === 0) {
        throw new Error(`Selecciona al menos un día para ${field.label.toLowerCase()}.`);
      }
      result[field.name] = value;
    } else if (field.type === "date-list") {
      const dates = String(value || "")
        .split(",")
        .map((date) => date.trim())
        .filter(Boolean);
      if (dates.some((date) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return true;
        const [year, month, day] = date.split("-").map(Number);
        const parsed = new Date(year, month - 1, day);
        return (
          Number.isNaN(parsed.getTime()) ||
          parsed.getFullYear() !== year ||
          parsed.getMonth() !== month - 1 ||
          parsed.getDate() !== day
        );
      })) {
        throw new Error(`Usa fechas AAAA-MM-DD en ${field.label.toLowerCase()}, separadas por coma.`);
      }
      result[field.name] = dates;
    } else if (field.type === "time") {
      const time = String(value || "").trim();
      if (!time && !field.required) {
        result[field.name] = null;
      } else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        throw new Error(`Ingresa ${field.label.toLowerCase()} en formato HH:MM.`);
      } else {
        result[field.name] = time;
      }
    } else if (field.type === "phone") {
      const phone = sanitizeDigits(value);
      if (phone && (phone.length < 7 || phone.length > 15)) {
        throw new Error(`Ingresa un teléfono válido para ${field.label.toLowerCase()}.`);
      }
      result[field.name] = phone;
    } else if (field.type === "email") {
      const email = normalizeEmail(value);
      if (email && !isValidEmail(email)) {
        throw new Error(`Ingresa un correo válido para ${field.label.toLowerCase()}.`);
      }
      result[field.name] = email;
    } else if (field.type === "number") {
      if (!String(value ?? "").trim() && !field.required) {
        result[field.name] = null;
        continue;
      }
      const number = Number(value);
      if (
        !Number.isFinite(number) ||
        (field.min !== undefined && number < field.min) ||
        (field.integer && !Number.isInteger(number))
      ) {
        throw new Error(`Revisa el valor de ${field.label.toLowerCase()}.`);
      }
      result[field.name] = number;
    } else {
      const text = String(value || "").trim();
      if (
        field.inputFilter === "letters" &&
        text &&
        !isValidPersonName(text)
      ) {
        throw new Error(`Usa solo letras en ${field.label.toLowerCase()}.`);
      }
      result[field.name] = text;
    }
  }
  return result;
}

function filterFieldInput(field, value) {
  if (field.type === "number") {
    return field.integer ? sanitizeDigits(value) : sanitizeDecimal(value);
  }
  if (field.type === "time") return formatTimeInput(value);
  if (field.type === "phone") return sanitizeDigits(value, 15);
  if (field.type === "email") return String(value || "").toUpperCase();
  if (field.type === "date-list") return sanitizeDateList(value);
  if (field.inputFilter === "letters") return sanitizeLetters(value);
  return value;
}

export default function EntityManager({
  collectionName,
  title,
  description,
  singular,
  primaryField = "nombre",
  secondaryText,
  emptyTitle,
  emptyDescription,
  fields,
  validate,
  filterField,
  searchPlaceholder = "Buscar...",
}) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [formVisible, setFormVisible] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState(() => emptyForm(fields));
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState(null);
  const [categoryRecords, setCategoryRecords] = useState([]);
  const [categoryPickerField, setCategoryPickerField] = useState(null);
  const [categorySearch, setCategorySearch] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [categorySaving, setCategorySaving] = useState(false);
  const [categoryError, setCategoryError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      setRecords(await listRecords(collectionName));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "No se pudieron cargar los datos.");
    } finally {
      setLoading(false);
    }
  }, [collectionName]);

  useEffect(() => {
    let active = true;
    listRecords(collectionName)
      .then((nextRecords) => {
        if (active) setRecords(nextRecords);
      })
      .catch((error) => {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "No se pudieron cargar los datos.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [collectionName]);

  const filterOptions = useMemo(() => {
    if (!filterField) return [];
    const categories = new Map();
    records.forEach((record) => {
      const value = String(record[filterField] || "").trim() || "Sin categoría";
      const key = value.toLocaleLowerCase();
      if (!categories.has(key)) categories.set(key, value);
    });
    return Array.from(categories.values()).sort((left, right) =>
      left.localeCompare(right, "es"),
    );
  }, [filterField, records]);
  const filteredRecords = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return records.filter((record) => {
      const category = String(record[filterField] || "").trim() || "Sin categoría";
      const matchesCategory =
        activeFilter === null ||
        category.toLocaleLowerCase() === activeFilter.toLocaleLowerCase();
      const searchableText =
        `${record[primaryField] || ""} ${secondaryText?.(record) || ""}`
          .toLocaleLowerCase();
      return matchesCategory && (!query || searchableText.includes(query));
    });
  }, [activeFilter, filterField, primaryField, records, search, secondaryText]);
  const categoryOptions = useMemo(() => {
    const categories = new Map();
    categoryRecords
      .filter((category) => category.activo !== false)
      .forEach((category) => {
        const name = String(category.nombre || "").trim();
        if (name) categories.set(name.toLocaleLowerCase(), { id: category.id, nombre: name });
      });
    records.forEach((record) => {
      const name = String(record.categoria || "").trim();
      const key = name.toLocaleLowerCase();
      if (name && !categories.has(key)) {
        categories.set(key, { id: `legacy:${key}`, nombre: name });
      }
    });
    return Array.from(categories.values()).sort((left, right) =>
      left.nombre.localeCompare(right.nombre, "es"),
    );
  }, [categoryRecords, records]);
  const filteredCategoryOptions = useMemo(() => {
    const searchTerm = categorySearch.trim().toLocaleLowerCase();
    return categoryOptions.filter((category) =>
      category.nombre.toLocaleLowerCase().includes(searchTerm),
    );
  }, [categoryOptions, categorySearch]);

  function openCreateForm() {
    setEditing(null);
    setForm(emptyForm(fields));
    setFormError("");
    setCategoryPickerField(null);
    setFormVisible(true);
  }

  function openEditForm(record) {
    setEditing(record);
    setForm(valuesForEdit(fields, record));
    setFormError("");
    setCategoryPickerField(null);
    setFormVisible(true);
  }

  async function openCategoryPicker(fieldName) {
    setCategoryPickerField(fieldName);
    setCategorySearch("");
    setCategoryError("");
    setCategoryLoading(true);
    try {
      setCategoryRecords(await listRecords("categorias_servicios"));
    } catch (error) {
      setCategoryError(
        error instanceof Error
          ? error.message
          : "No se pudieron cargar las categorías.",
      );
    } finally {
      setCategoryLoading(false);
    }
  }

  function chooseCategory(categoryName) {
    setForm((current) => ({ ...current, [categoryPickerField]: categoryName }));
    setFormError("");
    setCategoryPickerField(null);
  }

  async function createCategory() {
    const categoryName = newCategory.trim().replace(/\s+/g, " ");
    if (!categoryName) {
      setCategoryError("Escribe el nombre de la categoría.");
      return;
    }

    const existingCategory = categoryOptions.find(
      (category) =>
        category.nombre.toLocaleLowerCase() === categoryName.toLocaleLowerCase(),
    );
    if (existingCategory) {
      chooseCategory(existingCategory.nombre);
      setNewCategory("");
      return;
    }

    setCategorySaving(true);
    setCategoryError("");
    try {
      const id = await saveRecord("categorias_servicios", undefined, {
        nombre: categoryName,
        activo: true,
      });
      setCategoryRecords((current) => [
        ...current,
        { id, nombre: categoryName, activo: true },
      ]);
      setNewCategory("");
      chooseCategory(categoryName);
    } catch (error) {
      setCategoryError(
        error instanceof Error
          ? error.message
          : "No se pudo guardar la categoría.",
      );
    } finally {
      setCategorySaving(false);
    }
  }

  async function submitForm() {
    setSaving(true);
    setFormError("");
    try {
      const values = serializeForm(fields, form);
      validate?.(values);
      await saveRecord(collectionName, editing?.id, values);
      setFormVisible(false);
      await reload();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "No se pudo guardar el registro.");
    } finally {
      setSaving(false);
    }
  }

  function requestDelete(record) {
    setDeleteTarget(record);
    setDeleteError("");
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    setDeleting(true);
    setDeleteError("");
    try {
      await deleteRecord(collectionName, deleteTarget.id);
      setDeleteTarget(null);
      await reload();
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "No se pudo eliminar el registro.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>YASSIRA STUDIO · ADMINISTRACIÓN</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>

        <Pressable
          onPress={openCreateForm}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
          <Text style={styles.primaryButtonText}>＋  Agregar {singular.toLowerCase()}</Text>
        </Pressable>

        {filterField ? (
          <View style={styles.catalogControls}>
            <TextInput
              autoCapitalize="none"
              onChangeText={setSearch}
              placeholder={searchPlaceholder}
              placeholderTextColor="#A89A96"
              style={styles.catalogSearch}
              value={search}
            />
            <ScrollView
              contentContainerStyle={styles.catalogFilters}
              horizontal
              showsHorizontalScrollIndicator={false}>
              {[null, ...filterOptions].map((category) => {
                const selected = category === activeFilter;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={category || "all-categories"}
                    onPress={() =>
                      setActiveFilter(category ? category : null)
                    }
                    style={[
                      styles.catalogChip,
                      selected && styles.catalogChipSelected,
                    ]}>
                    <Text
                      style={[
                        styles.catalogChipText,
                        selected && styles.catalogChipTextSelected,
                      ]}>
                      {category || "Todas"}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {loadError ? <Text style={styles.errorText}>{loadError}</Text> : null}
        {loading ? (
          <ActivityIndicator color={COLORS.roseDark} style={styles.loader} />
        ) : records.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>{emptyTitle}</Text>
            <Text style={styles.emptyDescription}>{emptyDescription}</Text>
          </View>
        ) : filteredRecords.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No hay resultados</Text>
            <Text style={styles.emptyDescription}>
              Prueba con otro nombre o categoría.
            </Text>
            <Pressable
              onPress={() => {
                setSearch("");
                setActiveFilter(null);
              }}
              style={styles.clearFiltersButton}>
              <Text style={styles.clearFiltersText}>Limpiar filtros</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.recordList}>
            {filteredRecords.map((record) => (
              <View key={record.id} style={styles.recordRow}>
                <Pressable
                  onPress={() => openEditForm(record)}
                  style={({ pressed }) => [
                    styles.recordCard,
                    styles.recordCardInRow,
                    pressed && styles.pressed,
                  ]}>
                  <View style={styles.recordCopy}>
                    <Text style={styles.recordTitle}>
                      {record[primaryField] || singular}
                    </Text>
                    {secondaryText ? (
                      <Text style={styles.recordSubtitle}>
                        {secondaryText(record)}
                      </Text>
                    ) : null}
                    {record.activo === false ? (
                      <Text style={styles.inactiveLabel}>Inactivo</Text>
                    ) : null}
                  </View>
                  <Text style={styles.editLabel}>Editar</Text>
                </Pressable>
                <Pressable
                  accessibilityLabel={`Eliminar ${record[primaryField] || singular}`}
                  accessibilityRole="button"
                  onPress={() => requestDelete(record)}
                  style={({ pressed }) => [
                    styles.deleteButton,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.deleteButtonText}>Eliminar</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <Modal
        animationType="slide"
        onRequestClose={() => {
          if (deleteTarget) {
            if (!deleting) setDeleteTarget(null);
          } else if (categoryPickerField) setCategoryPickerField(null);
          else setFormVisible(false);
        }}
        transparent
        visible={formVisible || Boolean(deleteTarget)}>
        <View
          style={[
            styles.modalBackdrop,
            deleteTarget && styles.deleteModalBackdrop,
          ]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.modalPositioner}>
            {deleteTarget ? (
              <View style={[styles.modalCard, styles.deleteModalCard]}>
                <View style={styles.modalHeader}>
                  <View style={styles.modalHeading}>
                    <Text style={styles.modalTitle}>Eliminar {singular.toLowerCase()}</Text>
                    <Text style={styles.modalSubtitle}>
                      Revisa la advertencia antes de continuar.
                    </Text>
                  </View>
                  <Pressable
                    accessibilityLabel="Cerrar advertencia de eliminación"
                    disabled={deleting}
                    onPress={() => setDeleteTarget(null)}
                    style={[styles.closeButton, deleting && styles.disabledButton]}>
                    <Text style={styles.closeText}>×</Text>
                  </Pressable>
                </View>
                <View style={styles.deleteWarning}>
                  <Text style={styles.deleteRecordName}>
                    {deleteTarget[primaryField] || singular}
                  </Text>
                  <Text style={styles.deleteWarningText}>
                    Esta acción eliminará el registro permanentemente y no se puede deshacer.
                  </Text>
                </View>
                {deleteError ? <Text style={styles.errorText}>{deleteError}</Text> : null}
                <View style={styles.deleteActions}>
                  <Pressable
                    disabled={deleting}
                    onPress={() => setDeleteTarget(null)}
                    style={[styles.cancelButton, deleting && styles.disabledButton]}>
                    <Text style={styles.cancelText}>Conservar</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={deleting}
                    onPress={confirmDelete}
                    style={[
                      styles.deleteConfirmButton,
                      deleting && styles.disabledButton,
                    ]}>
                    {deleting ? (
                      <ActivityIndicator color={COLORS.white} size="small" />
                    ) : (
                      <Text style={styles.deleteConfirmText}>Sí, eliminar</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : categoryPickerField ? (
              <View style={[styles.modalCard, styles.categoryModalCard]}>
                <View style={styles.modalHeader}>
                  <View style={styles.modalHeading}>
                    <Text style={styles.modalTitle}>Categorías de servicios</Text>
                    <Text style={styles.modalSubtitle}>
                      Selecciona una categoría o crea una nueva.
                    </Text>
                  </View>
                  <Pressable
                    accessibilityLabel="Volver al servicio"
                    onPress={() => setCategoryPickerField(null)}
                    style={styles.closeButton}>
                    <Text style={styles.closeText}>×</Text>
                  </Pressable>
                </View>

                <TextInput
                  autoCapitalize="none"
                  onChangeText={setCategorySearch}
                  placeholder="Buscar categoría..."
                  placeholderTextColor="#A89A96"
                  style={styles.categorySearch}
                  value={categorySearch}
                />

                {categoryLoading ? (
                  <ActivityIndicator color={COLORS.roseDark} style={styles.categoryLoader} />
                ) : (
                  <ScrollView
                    style={styles.categoryScroll}
                    contentContainerStyle={styles.categoryOptions}
                    keyboardShouldPersistTaps="handled">
                    {filteredCategoryOptions.map((category) => {
                      const selected = form[categoryPickerField] === category.nombre;
                      return (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          key={category.id}
                          onPress={() => chooseCategory(category.nombre)}
                          style={[
                            styles.categoryOption,
                            selected && styles.categoryOptionSelected,
                          ]}>
                          <Text style={styles.categoryOptionName}>
                            {category.nombre}
                          </Text>
                          <View
                            style={[
                              styles.categoryCheck,
                              selected && styles.categoryCheckSelected,
                            ]}>
                            {selected ? (
                              <Text style={styles.categoryCheckText}>✓</Text>
                            ) : null}
                          </View>
                        </Pressable>
                      );
                    })}
                    {!filteredCategoryOptions.length ? (
                      <Text style={styles.categoryEmpty}>
                        No hay categorías guardadas con ese nombre.
                      </Text>
                    ) : null}
                  </ScrollView>
                )}

                <View style={styles.createCategory}>
                  <TextInput
                    autoCapitalize="words"
                    maxLength={40}
                    onChangeText={setNewCategory}
                    onSubmitEditing={createCategory}
                    placeholder="Nueva categoría"
                    placeholderTextColor="#A89A96"
                    returnKeyType="done"
                    style={[styles.input, styles.newCategoryInput]}
                    value={newCategory}
                  />
                  <Pressable
                    accessibilityRole="button"
                    disabled={categorySaving}
                    onPress={createCategory}
                    style={[
                      styles.addCategoryButton,
                      categorySaving && styles.disabledButton,
                    ]}>
                    {categorySaving ? (
                      <ActivityIndicator color={COLORS.white} size="small" />
                    ) : (
                      <Text style={styles.addCategoryText}>＋</Text>
                    )}
                  </Pressable>
                </View>
                {categoryError ? (
                  <Text style={styles.errorText}>{categoryError}</Text>
                ) : null}
              </View>
            ) : (
              <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeading}>
                  <Text style={styles.modalTitle}>
                    {editing ? `Editar ${singular.toLowerCase()}` : `Nuevo ${singular.toLowerCase()}`}
                  </Text>
                  <Text style={styles.modalSubtitle}>Los cambios se guardarán en Firestore.</Text>
                </View>
                <Pressable
                  accessibilityLabel="Cerrar formulario"
                  onPress={() => setFormVisible(false)}
                  style={styles.closeButton}>
                  <Text style={styles.closeText}>×</Text>
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={styles.formFields}
                keyboardShouldPersistTaps="handled">
                {fields.map((field) => (
                  <View key={field.name} style={styles.field}>
                    <Text style={styles.fieldLabel}>
                      {field.label}{field.required ? " *" : ""}
                    </Text>
                    {field.type === "boolean" ? (
                      <View style={styles.switchRow}>
                        <Text style={styles.switchLabel}>
                          {form[field.name] ? "Activo" : "Inactivo"}
                        </Text>
                        <Switch
                          value={Boolean(form[field.name])}
                          onValueChange={(value) =>
                            setForm((current) => ({ ...current, [field.name]: value }))
                          }
                          trackColor={{ false: COLORS.beige, true: COLORS.rose }}
                          thumbColor={form[field.name] ? COLORS.roseDark : COLORS.white}
                        />
                      </View>
                    ) : field.type === "days" ? (
                      <View style={styles.optionsWrap}>
                        {field.options.map((option) => {
                          const selected = form[field.name].includes(option.value);
                          return (
                            <Pressable
                              key={option.value}
                              onPress={() =>
                                setForm((current) => ({
                                  ...current,
                                  [field.name]: selected
                                    ? current[field.name].filter((value) => value !== option.value)
                                    : [...current[field.name], option.value],
                                }))
                              }
                              style={[styles.option, selected && styles.optionSelected]}>
                              <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                                {option.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : field.type === "category" ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => openCategoryPicker(field.name)}
                        style={styles.categoryPickerButton}>
                        <Text
                          style={[
                            styles.categoryPickerText,
                            !form[field.name] && styles.categoryPickerPlaceholder,
                          ]}>
                          {form[field.name] || "Seleccionar categoría"}
                        </Text>
                        <Text style={styles.categoryPickerChevron}>⌄</Text>
                      </Pressable>
                    ) : (
                      <TextInput
                        value={form[field.name]}
                        onChangeText={(value) =>
                          setForm((current) => ({
                            ...current,
                            [field.name]: filterFieldInput(field, value),
                          }))
                        }
                        autoCapitalize={
                          field.type === "email"
                            ? "characters"
                            : field.autoCapitalize || "sentences"
                        }
                        keyboardType={
                          field.keyboardType ||
                          (field.type === "number"
                            ? field.integer
                              ? "number-pad"
                              : "decimal-pad"
                            : field.type === "time"
                              ? "number-pad"
                              : field.type === "phone"
                                ? "phone-pad"
                                : field.type === "email"
                                  ? "email-address"
                              : "default")
                        }
                        multiline={field.type === "textarea"}
                        placeholder={field.placeholder || field.label}
                        placeholderTextColor="#A89A96"
                        style={[
                          styles.input,
                          field.type === "textarea" && styles.textArea,
                        ]}
                      />
                    )}
                    {field.hint ? <Text style={styles.fieldHint}>{field.hint}</Text> : null}
                  </View>
                ))}
                {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
                <View style={styles.formActions}>
                  <Pressable
                    disabled={saving}
                    onPress={() => setFormVisible(false)}
                    style={styles.cancelButton}>
                    <Text style={styles.cancelText}>Cancelar</Text>
                  </Pressable>
                  <Pressable
                    disabled={saving}
                    onPress={submitForm}
                    style={({ pressed }) => [
                      styles.saveButton,
                      (pressed || saving) && styles.pressed,
                    ]}>
                    {saving ? (
                      <ActivityIndicator color={COLORS.white} />
                    ) : (
                      <Text style={styles.saveText}>Guardar</Text>
                    )}
                  </Pressable>
                </View>
              </ScrollView>
            </View>
            )}
          </KeyboardAvoidingView>
        </View>
      </Modal>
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
  header: {
    gap: 5,
  },
  eyebrow: {
    color: COLORS.gold,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  title: {
    color: COLORS.text,
    fontSize: 26,
    fontWeight: "700",
  },
  description: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 21,
  },
  primaryButton: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: COLORS.roseDark,
    borderRadius: 12,
    minHeight: 46,
    justifyContent: "center",
    paddingHorizontal: 17,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  loader: {
    marginTop: 30,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 13,
    lineHeight: 19,
  },
  emptyCard: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyDescription: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 7,
    maxWidth: 440,
    textAlign: "center",
  },
  recordList: {
    gap: 10,
  },
  recordRow: {
    alignItems: "stretch",
    flexDirection: "row",
    gap: 8,
  },
  catalogControls: {
    gap: 10,
  },
  catalogSearch: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 12,
    borderWidth: 1,
    color: COLORS.text,
    minHeight: 46,
    paddingHorizontal: 13,
  },
  catalogFilters: {
    gap: 8,
    paddingRight: 12,
  },
  catalogChip: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  catalogChipSelected: {
    backgroundColor: COLORS.pale,
    borderColor: COLORS.roseDark,
  },
  catalogChipText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "600",
  },
  catalogChipTextSelected: {
    color: COLORS.roseDark,
  },
  clearFiltersButton: {
    alignSelf: "center",
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  clearFiltersText: {
    color: COLORS.roseDark,
    fontSize: 13,
    fontWeight: "700",
  },
  recordCard: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    minHeight: 72,
    padding: 15,
  },
  recordCardInRow: {
    flex: 1,
  },
  deleteButton: {
    alignItems: "center",
    alignSelf: "stretch",
    backgroundColor: "#FBEAEC",
    borderColor: "#F1D2D8",
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: "center",
    minWidth: 78,
    paddingHorizontal: 10,
  },
  deleteButtonText: {
    color: COLORS.error,
    fontSize: 12,
    fontWeight: "700",
  },
  recordCopy: {
    flex: 1,
    gap: 3,
  },
  recordTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
  },
  recordSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  inactiveLabel: {
    color: COLORS.error,
    fontSize: 11,
    fontWeight: "600",
  },
  editLabel: {
    color: COLORS.roseDark,
    fontSize: 13,
    fontWeight: "700",
  },
  modalBackdrop: {
    alignItems: "center",
    backgroundColor: "rgba(57, 50, 56, 0.38)",
    flex: 1,
    justifyContent: "center",
    padding: 14,
  },
  modalPositioner: {
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
  },
  modalCard: {
    backgroundColor: COLORS.white,
    borderRadius: 20,
    maxHeight: "92%",
    maxWidth: 520,
    overflow: "hidden",
    width: "100%",
  },
  deleteModalCard: {
    maxWidth: 560,
    minHeight: 290,
    paddingBottom: 20,
  },
  deleteModalBackdrop: {
    padding: 8,
  },
  deleteWarning: {
    backgroundColor: "#FBEAEC",
    borderColor: "#F1D2D8",
    borderRadius: 12,
    borderWidth: 1,
    gap: 7,
    margin: 20,
    padding: 18,
  },
  deleteRecordName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
  },
  deleteWarningText: {
    color: COLORS.error,
    fontSize: 13,
    lineHeight: 19,
  },
  deleteActions: {
    flexDirection: "row",
    gap: 10,
    justifyContent: "flex-end",
    paddingHorizontal: 20,
  },
  deleteConfirmButton: {
    alignItems: "center",
    backgroundColor: COLORS.error,
    borderRadius: 11,
    justifyContent: "center",
    minHeight: 45,
    minWidth: 112,
    paddingHorizontal: 15,
  },
  deleteConfirmText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
  categoryModalCard: {
    maxHeight: "95%",
    maxWidth: 720,
    minHeight: 470,
  },
  modalHeader: {
    alignItems: "flex-start",
    borderBottomColor: COLORS.beige,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    padding: 18,
  },
  modalHeading: {
    flex: 1,
    gap: 4,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "700",
  },
  modalSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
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
  formFields: {
    gap: 14,
    padding: 18,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
  },
  input: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 11,
    borderWidth: 1,
    color: COLORS.text,
    minHeight: 46,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  categoryPickerButton: {
    alignItems: "center",
    borderColor: COLORS.beige,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 46,
    paddingHorizontal: 13,
  },
  categoryPickerText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
  },
  categoryPickerPlaceholder: {
    color: COLORS.muted,
    fontWeight: "400",
  },
  categoryPickerChevron: {
    color: COLORS.roseDark,
    fontSize: 20,
    fontWeight: "700",
  },
  categorySearch: {
    borderColor: COLORS.beige,
    borderRadius: 11,
    borderWidth: 1,
    color: COLORS.text,
    marginHorizontal: 16,
    marginTop: 13,
    minHeight: 44,
    paddingHorizontal: 13,
  },
  categoryLoader: {
    flex: 1,
    marginVertical: 28,
  },
  categoryScroll: {
    flex: 1,
    minHeight: 180,
  },
  categoryOptions: {
    gap: 8,
    padding: 16,
  },
  categoryOption: {
    alignItems: "center",
    borderColor: COLORS.beige,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 48,
    paddingHorizontal: 13,
  },
  categoryOptionSelected: {
    backgroundColor: COLORS.pale,
    borderColor: COLORS.roseDark,
  },
  categoryOptionName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "600",
  },
  categoryCheck: {
    alignItems: "center",
    borderColor: COLORS.beige,
    borderRadius: 10,
    borderWidth: 1,
    height: 22,
    justifyContent: "center",
    width: 22,
  },
  categoryCheckSelected: {
    backgroundColor: COLORS.roseDark,
    borderColor: COLORS.roseDark,
  },
  categoryCheckText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "700",
  },
  categoryEmpty: {
    color: COLORS.muted,
    fontSize: 12,
    paddingVertical: 16,
    textAlign: "center",
  },
  createCategory: {
    alignItems: "center",
    borderTopColor: COLORS.beige,
    borderTopWidth: 1,
    flexDirection: "row",
    gap: 9,
    padding: 14,
  },
  newCategoryInput: {
    flex: 1,
  },
  addCategoryButton: {
    alignItems: "center",
    backgroundColor: COLORS.roseDark,
    borderRadius: 11,
    height: 46,
    justifyContent: "center",
    width: 48,
  },
  addCategoryText: {
    color: COLORS.white,
    fontSize: 24,
    lineHeight: 28,
  },
  textArea: {
    minHeight: 88,
    textAlignVertical: "top",
  },
  fieldHint: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
  },
  optionsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  option: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.beige,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  optionSelected: {
    backgroundColor: COLORS.pale,
    borderColor: COLORS.roseDark,
  },
  optionText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "600",
  },
  optionTextSelected: {
    color: COLORS.roseDark,
  },
  switchRow: {
    alignItems: "center",
    borderColor: COLORS.beige,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 46,
    paddingHorizontal: 13,
  },
  switchLabel: {
    color: COLORS.text,
    fontSize: 13,
  },
  formActions: {
    flexDirection: "row",
    gap: 10,
    justifyContent: "flex-end",
    marginTop: 3,
  },
  cancelButton: {
    alignItems: "center",
    borderColor: COLORS.beige,
    borderRadius: 11,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 45,
    paddingHorizontal: 15,
  },
  cancelText: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: "600",
  },
  saveButton: {
    alignItems: "center",
    backgroundColor: COLORS.roseDark,
    borderRadius: 11,
    justifyContent: "center",
    minHeight: 45,
    minWidth: 110,
    paddingHorizontal: 17,
  },
  saveText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.76,
  },
});

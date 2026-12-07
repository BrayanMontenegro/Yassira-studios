import EntityManager from "@/components/entity-manager";

const fields = [
  { name: "nombre", label: "Nombre del servicio", required: true },
  {
    name: "categoria",
    label: "Categoría",
    type: "category",
    hint: "Selecciona o crea una categoría desde el selector.",
    required: true,
  },
  { name: "descripcion", label: "Descripción", type: "textarea" },
  {
    name: "duracion_minutos",
    label: "Duración (minutos)",
    type: "number",
    min: 1,
    integer: true,
    required: true,
    defaultValue: 30,
  },
  {
    name: "precio",
    label: "Precio",
    type: "number",
    min: 0,
    required: true,
    defaultValue: 0,
  },
  {
    name: "activo",
    label: "Estado",
    type: "boolean",
    defaultValue: true,
  },
];

export default function ServicesScreen() {
  return (
    <EntityManager
      collectionName="servicios"
      title="Servicios"
      description="Mantén actualizado el catálogo y los valores que usa la agenda."
      singular="Servicio"
      emptyTitle="Aún no hay servicios"
      emptyDescription="Crea servicios para poder seleccionarlos al registrar una cita."
      fields={fields}
      filterField="categoria"
      searchPlaceholder="Buscar servicios por nombre o categoría..."
      secondaryText={(record) =>
        `${record.categoria || "Sin categoría"} · ${record.duracion_minutos || 0} min · C$${Number(record.precio || 0).toFixed(2)}`
      }
    />
  );
}

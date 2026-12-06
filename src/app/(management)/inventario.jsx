import EntityManager from "@/components/entity-manager";

const fields = [
  { name: "nombre", label: "Nombre del producto", required: true },
  { name: "unidad", label: "Unidad (piezas, ml, etc.)", required: true },
  {
    name: "cantidad",
    label: "Existencias",
    type: "number",
    min: 0,
    required: true,
    defaultValue: 0,
  },
  {
    name: "stock_minimo",
    label: "Avisar al llegar a",
    type: "number",
    min: 0,
    required: true,
    defaultValue: 0,
  },
  { name: "observaciones", label: "Observaciones", type: "textarea" },
];

export default function InventoryScreen() {
  return (
    <EntityManager
      collectionName="inventario"
      title="Inventario"
      description="Registra productos y monitorea las existencias del estudio."
      singular="Producto"
      emptyTitle="Aún no hay productos"
      emptyDescription="Agrega productos para mantener el inventario actualizado."
      fields={fields}
      secondaryText={(record) =>
        `${record.cantidad ?? 0} ${record.unidad || ""} · mínimo ${record.stock_minimo ?? 0}`
      }
    />
  );
}

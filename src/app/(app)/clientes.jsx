import EntityManager from "@/components/entity-manager";

const fields = [
  {
    name: "nombre",
    label: "Nombre completo",
    inputFilter: "letters",
    required: true,
  },
  {
    name: "telefono",
    label: "Teléfono",
    type: "phone",
    required: true,
    keyboardType: "phone-pad",
  },
  {
    name: "correo",
    label: "Correo electrónico",
    type: "email",
    keyboardType: "email-address",
    autoCapitalize: "none",
  },
  { name: "notas", label: "Notas", type: "textarea" },
];

export default function ClientsScreen() {
  return (
    <EntityManager
      collectionName="clientes"
      title="Clientes"
      description="Guarda y actualiza la información de tus clientes."
      singular="Cliente"
      emptyTitle="Aún no hay clientes"
      emptyDescription="Agrega el primer registro para tener su información a mano."
      fields={fields}
      secondaryText={(record) => record.telefono || record.correo || ""}
    />
  );
}

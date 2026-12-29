import { useConfig } from "vike-react/useConfig";

export async function data() {
  useConfig()({ title: "Correo" });
  return {};
}

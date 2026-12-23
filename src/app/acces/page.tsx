import type { Metadata } from "next";
import { Access } from "@/components/access";

export const metadata: Metadata = { title: "Accès" };

export default function Page() {
  return <Access />;
}

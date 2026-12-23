import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Shell } from "@/components/shell";
import { currentSpace, spaceName } from "@/lib/space-server";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = { title: "Prospecteur", description: "Trouver, appeler et suivre les commerces pour Klubbi", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const space = await currentSpace();
  const name = space && ((await spaceName(space)) || space);
  return (
    <html lang="fr" className={inter.variable}>
      <body className="min-h-dvh">
        <Shell space={name}>{children}</Shell>
      </body>
    </html>
  );
}

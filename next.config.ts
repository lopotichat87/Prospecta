import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Modules natifs : chargés tels quels par Node, pas empaquetés
  serverExternalPackages: ["@duckdb/node-api", "@duckdb/node-bindings", "firebase-admin"],
};

export default nextConfig;

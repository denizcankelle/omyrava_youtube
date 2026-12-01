import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Istatistik dosyasi (zip/csv) sunucu eylemiyle yuklenir
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};

export default nextConfig;

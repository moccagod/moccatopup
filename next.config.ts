import type { NextConfig } from "next";
import { resolve } from "node:path";
const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: resolve(process.cwd()),
  async redirects() {
    return [{ source: "/favicon.ico", destination: "/logo-transparan.png", permanent: false }];
  },
};
export default nextConfig;

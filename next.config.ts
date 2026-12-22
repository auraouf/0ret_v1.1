import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Phone testing: Next blocks other devices on your network by default, so the page
  // shows but nothing is clickable. Add your PC's IP in .env.local (DEV_ORIGIN=192.168.1.15).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", ...(process.env.DEV_ORIGIN?.split(",") ?? [])],
};
export default nextConfig;

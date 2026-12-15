import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactCompiler: true,
  // Its badge covers the bottom of the sidebar
  devIndicators: false,
};

export default nextConfig;

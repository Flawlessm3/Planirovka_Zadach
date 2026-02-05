/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    // Allow production builds to complete even with ESLint warnings
    ignoreDuringBuilds: true,
  },
  typescript: {
    // Allow production builds to complete even with type errors
    // (remove this once all type issues are resolved)
    ignoreBuildErrors: true,
  },
};

export default nextConfig;

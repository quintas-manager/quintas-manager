import { createRequire } from 'module';

const require = createRequire(import.meta.url);

const withPWA = require('next-pwa')({
  dest: 'public',
  register: true,
  skipWaiting: true,
  cacheStartUrl: false,
  disable: process.env.NODE_ENV === 'development',
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Los errores de TIPOS frenan el build (antes estaban silenciados).
  // El lint no bloquea el deploy: hay variables sin usar pendientes de limpiar.
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default withPWA(nextConfig);

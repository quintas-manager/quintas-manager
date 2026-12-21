import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: [
    // Quedan fuera del login: auth, health check (cron de Vercel) y archivos de la PWA
    "/((?!api/auth|api/health|_next/static|_next/image|favicon.ico|manifest.json|sw.js|workbox-.*|icons/|apple-touch-icon.png|logo-original.png).*)",
  ],
};

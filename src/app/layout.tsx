import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "DeudZero — Controla tus Deudas y Gastos",
  description:
    "Toma el control de tus finanzas personales y liquida tus deudas con claridad y control de flujo de caja.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "DeudZero",
  },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F5F7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const accentInitScript = `
(function(){
  try {
    var a = localStorage.getItem('deudzero-accent');
    var valid = ['emerald','titanium','teal','indigo','amber'];
    document.documentElement.dataset.accent = valid.indexOf(a) !== -1 ? a : 'emerald';
  } catch (e) {
    document.documentElement.dataset.accent = 'emerald';
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${inter.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: accentInitScript }} />
      </head>
      <body className="min-h-full bg-background text-foreground font-sans antialiased">
        <Providers>
          {children}
          <Toaster position="top-center" richColors closeButton />
        </Providers>
      </body>
    </html>
  );
}

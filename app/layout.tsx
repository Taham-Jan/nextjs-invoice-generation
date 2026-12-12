import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Instrument_Serif, Manrope } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { getSessionPayloadFromCookies } from "@/lib/auth/session-payload";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
  display: "swap",
});

const appName = process.env.NEXT_PUBLIC_APP_NAME || "Invoice Studio";

export const metadata: Metadata = {
  title: {
    default: appName,
    template: `%s · ${appName}`,
  },
  description: "Secure multi-tenant invoicing for modern finance teams.",
  applicationName: appName,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0f1c2e",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialSession = await getSessionPayloadFromCookies();
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${manrope.variable} ${instrumentSerif.variable} font-sans antialiased`}>
        <a href="#main-content" className="skip-to-main">
          Skip to main content
        </a>
        <Providers initialSession={initialSession} nonce={nonce}>
          {children}
        </Providers>
      </body>
    </html>
  );
}

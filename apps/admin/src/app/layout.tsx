import "@pulse/shared/styles.css";
import type { Metadata, Viewport } from "next";
import { Manrope, Noto_Serif, Unbounded } from "next/font/google";
import type { ReactNode } from "react";
import Providers from "@/components/Providers";

const body = Manrope({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-manrope", display: "swap" });
const display = Unbounded({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-unbounded", display: "swap" });
const serif = Noto_Serif({ subsets: ["latin", "cyrillic", "cyrillic-ext"], weight: ["400", "700"], variable: "--font-noto-serif", display: "swap" });

// Хөтчийн автомат орчуулга (Edge/Chrome) DOM-ыг өөрчилж React-ийг унагадаг тул хаана
export const metadata: Metadata = { title: "Pulse.mn — Админ самбар", robots: { index: false, follow: false }, other: { google: "notranslate" } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0e1220" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="mn" translate="no" className={`notranslate ${body.variable} ${display.variable} ${serif.variable}`}><body><Providers>{children}</Providers></body></html>;
}

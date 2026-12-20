import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ContextProvider } from "@/lib/store";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetBrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });

export const metadata: Metadata = { title: "Contextual Moments Layer", description: "Internal prototype · simulated data" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={`${inter.variable} ${jetBrainsMono.variable}`}><body><ContextProvider key="web-seven-scenarios-v3">{children}</ContextProvider></body></html>;
}

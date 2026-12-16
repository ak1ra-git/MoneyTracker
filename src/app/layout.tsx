import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "GearTracker — Hub de Compras & Comparador de Preços",
  description:
    "Gerencie listas de compras, compare preços em diferentes lojas e acompanhe o histórico de preços do seu setup.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full dark antialiased`}
    >
      <body className="min-h-full bg-[#09090b] text-zinc-100 flex flex-col selection:bg-[#3b82f6]/30 selection:text-blue-100">
        {children}
      </body>
    </html>
  );
}

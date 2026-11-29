import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { getSiteUrl } from "@/lib/auth-helpers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "LIVORA — Find Your People. Find Your Place.",
    template: "%s | LIVORA",
  },
  description:
    "LIVORA helps you find compatible roommates and discover available flats and rooms. Your next home starts with the right people.",
  keywords: ["roommate finder", "flat sharing", "room for rent", "flatmate", "LIVORA"],
  openGraph: {
    title: "LIVORA — Find Your People. Find Your Place.",
    description:
      "Find compatible roommates and available flats with LIVORA.",
    type: "website",
    siteName: "LIVORA",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}

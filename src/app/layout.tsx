import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { CompareBar } from "@/components/CompareBar";
import { CompareProvider } from "@/components/CompareContext";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "UtsavSpace — Book Party Halls, Convention Centres & Event Venues",
  description:
    "Discover, compare, check real-time slot availability, and book verified party halls, marriage halls, banquet halls, and convention venues.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col antialiased">
        <AuthProvider>
          <CompareProvider>
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
            <CompareBar />
          </CompareProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

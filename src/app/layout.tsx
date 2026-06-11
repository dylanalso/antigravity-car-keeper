import type { Metadata } from "next";
import "./globals.css";
import Navigation from "@/components/Navigation";
import CookieNotice from "@/components/CookieNotice";
import { AuthProvider } from "@/context/AuthContext";

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: "Car Keeper",
  description: "Maintain and share your vehicle's history.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <Navigation />
          <main className="container" style={{ marginTop: 'var(--space-8)' }}>
            {children}
          </main>
          <CookieNotice />
        </AuthProvider>
      </body>
    </html>
  );
}

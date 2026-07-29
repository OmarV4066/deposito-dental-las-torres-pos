import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Deposito Dental Las Torres POS",
  description: "Punto de venta e inventario local para Deposito Dental Las Torres",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}


import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Refueller Check",
  description: "Refuelling Checklist Management System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
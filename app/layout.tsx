import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BenchPilot",
  description: "An audiovisual tutor for hands-on work.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

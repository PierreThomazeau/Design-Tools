import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Design-Tools · continuous discovery",
  description: "Le process design de Pierre : interviews, insights, personas, journeys et opportunity solution tree.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}

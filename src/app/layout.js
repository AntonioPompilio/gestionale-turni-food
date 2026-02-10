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
//da qui potrei cambiare anche la favicon
export const metadata = {
  title: "ShiftFlow - Gestione Turni",
  description: "Piattaforma smart per la gestione dei turni di lavoro",
  icons: { icon: "/favicon.ico" },
};
//il children preso come props contiene il contenuto della pagina(cioè quella iniziale)
export default function RootLayout({ children }) {
  return (
    <html lang="it">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}

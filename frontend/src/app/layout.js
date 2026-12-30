import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { CHAStoreProvider } from "@/context/CHAStoreContext";
import { ToastContainer } from "@/components/ui/ToastContainer";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata = {
  title: "ClearPort CHA | Real-Time Container Tracking & Customs Operations",
  description:
    "Clearing & Custom House Agency (CHA) platform for active container tracking, visual shipment milestone journeys, automated carrier sync, and customs delay analytics.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#0B1D36",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <CHAStoreProvider>
          {children}
          <ToastContainer />
        </CHAStoreProvider>
      </body>
    </html>
  );
}

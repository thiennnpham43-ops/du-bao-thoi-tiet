import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/app/providers";
import "@/app/globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam-pro",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ATMOS — Thời tiết Mậu A, Yên Bái & Phân tích khí quyển",
  description:
    "Theo dõi nhiệt độ, dự báo mưa chi tiết theo buổi và nhiều ngày tại Mậu A (Văn Yên, Yên Bái), kèm khí quyển 3D, radar RainViewer, chất lượng không khí và thiên văn.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#070D17" },
    { media: "(prefers-color-scheme: light)", color: "#F1F5F9" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="vi"
      data-theme="dark"
      className={`${beVietnamPro.variable} ${jetbrainsMono.variable} dark`}
      suppressHydrationWarning
    >
      <body className="antialiased selection:bg-accent/25 selection:text-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

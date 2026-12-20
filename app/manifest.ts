import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ATMOS — Thời tiết Mậu A, Yên Bái & Khí quyển",
    short_name: "ATMOS",
    description:
      "Theo dõi nhiệt độ 6 mô hình, tổ hợp xác suất mưa ECMWF 51 thành viên, radar RainViewer và dự báo 16 ngày cho Mậu A (Văn Yên, Yên Bái).",
    start_url: "/",
    display: "standalone",
    background_color: "#070D17",
    theme_color: "#070D17",
    orientation: "portrait-primary",
    lang: "vi",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

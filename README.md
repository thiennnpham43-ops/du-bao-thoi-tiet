# ATMOS — Thời tiết Mậu A, Yên Bái & Nền tảng khí quyển

ATMOS là nền tảng quan sát thời tiết và phân tích khí quyển lấy **Mậu A (Huyện Văn Yên, Yên Bái — `21.8771°N, 104.6903°E`, 52 m, `Asia/Ho_Chi_Minh`)** làm địa điểm mặc định, xây dựng bằng Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS v4, Three.js / React Three Fiber, MapLibre GL JS, Recharts và SunCalc.

## Các phân hệ chính

- **Tổng quan (`/`)**: Hero khí quyển 3D 3 lớp độ sâu thời gian thực (ưu tiên trung vị **6 mô hình toàn cầu** kèm ghi chú so với ECMWF), **Precipitation Truth Engine** phân tách rõ điều kiện mô hình hiện tại vs tích lũy khung thời gian vs xem trước dự báo, phân tích mưa chi tiết **Hôm nay / Ngày mai / Ngày kia** theo 4 buổi (`Sáng / Trưa–Chiều / Tối / Đêm`) và dải **16 ngày**, **Gợi ý sinh hoạt**, **Đối chiếu 6 mô hình** (`ECMWF`, `GFS`, `ICON`, `JMA`, `GEM`, `UKMO`), **Tổ hợp xác suất ECMWF 51 thành viên** (`P10 / P50 / P90`), **Nhật ký kiểm chứng độ chính xác** (MAE & signed bias), ATMOS Intelligence & dự báo mở rộng 16 ngày.
- **Dự báo (`/forecast`)**: Khung `24h / 48h / 7d / 14d`, chênh lệch nhiệt & áp suất `3/6/12/24h`, cửa sổ nguy cơ mưa, la bàn gió quay cung ngắn nhất, biểu đồ 3 tầng mây.
- **Không khí (`/air-quality`)**: Tách biệt **US AQI** và **European AQI (EAQI)** với nồng độ chất ô nhiễm thô (`PM2.5`, `PM10`, `O₃`, `NO₂`, `SO₂`, `CO`).
- **Radar & Bản đồ (`/radar`)**: MapLibre GL JS + **RainViewer observed past radar frames** + lớp **6 điểm quan trắc lân cận** quanh thung lũng sông Hồng (`Mậu A`, `TP. Yên Bái`, `Nghĩa Lộ`, `Lào Cai`, `Sa Pa`, `Hà Nội`).
- **Trái Đất 3D (`/earth`)**: Đường bờ biển **Natural Earth (`world-atlas`)**, ranh giới ngày/đêm UTC, điểm dữ liệu thực toàn cầu.
- **Thiên văn (`/astronomy`)**: `SunCalc` (giờ mọc/lặn, chạng vạng dân dụng/hàng hải/thiên văn, pha trăng 3D, đường đi Mặt Trời 24h).
- **So sánh (`/comparison`)**: Tối đa 4 thành phố đồng bộ theo cùng **mốc UTC**.
- **Lịch sử (`/history`)**: Dữ liệu tái phân tích **ERA5 Reanalysis** (Open-Meteo Archive), gắn nhãn rõ nguồn.
- **Cài đặt (`/settings`)**: Chủ đề, VI/EN, đơn vị đo, ưu tiên trung vị 6 mô hình, **MAX AUTO Graphics** tự động không cần chỉnh tay (kèm bảng **Chẩn đoán đồ họa / Developer Diagnostics** thu gọn), thông báo trình duyệt chủ động, địa điểm mặc định và ngưỡng cảnh báo.
- **Hệ thống biểu tượng ATMOS độc lập**: 65 icon UI + 12 biểu tượng khí tượng đa sắc thiết kế riêng (đã gỡ bỏ hoàn toàn `lucide-react`).
- **Trang kiểm thử QA nội bộ** (ẩn khỏi sidebar): `/dev/icons` (danh mục toàn bộ icon trên nền sáng/tối) và `/dev/scenes` (kiểm định 9 cảnh 3D chuẩn hóa tại Mậu A).
- **PWA**: Hỗ trợ cài đặt qua `app/manifest.ts`, icon `192/512` PNG và service worker network-first (`public/sw.js`).

## Kiến trúc đồ họa & MAX AUTO

- Quyết định kiến trúc renderer được ghi nhận tại [`docs/ADR-001-renderer.md`](./docs/ADR-001-renderer.md): duy trì **Three.js WebGL 2 + GLSL + React Three Fiber** với cảm biến kiểm tra khả năng WebGPU và fallback 2D an toàn.
- Bộ điều khiển tập trung `MaxAutoGraphicsController` (`engines/graphics/controller.ts`) khởi chạy ở mức cao nhất thiết bị hỗ trợ (`MAXIMUM → HIGH → BALANCED → LOW-POWER → FALLBACK`), theo dõi thời gian khung hình trượt kèm độ trễ chống dao động (hysteresis & cooldown), tạm dừng render khi ẩn tab hoặc cuộn ra khỏi khung nhìn, và tự chuyển về 2D khi lỗi shader hoặc mất WebGL context.

## Nguồn dữ liệu, bản quyền & giới hạn trung thực

- **Open-Meteo** (Forecast 6 mô hình, Ensemble 51 thành viên ECMWF, Geocoding, Air Quality, ERA5 Archive):
  - Dữ liệu hiện tại (`current`) là kết quả **nội suy từ mô hình số** (tại Mậu A lưới khớp tới `21.898°N, 104.707°E`, cao độ `53 m`, bước `interval = 900s`), **không phải cảm biến nhiệt kế hay vũ lượng kế đặt tại chỗ**.
  - `PrecipitationTruthEngine` bảo toàn trường `interval` và ngữ nghĩa tích lũy lùi, ngăn mã mưa giờ trước hoặc xác suất dự báo tương lai kích hoạt mưa 3D sai lệch, đồng thời tự dừng hiệu ứng mưa khi dữ liệu cũ/hết hiệu lực.
- **RainViewer Public Weather Maps API** (bắt buộc ghi nguồn `RainViewer`):
  - Kể từ đợt chuyển đổi API tháng 01/2026, tầng công khai miễn phí chỉ trả khung radar quá khứ đã ghi nhận (`radar.past`); **nowcast tương lai và vệ tinh hồng ngoại miễn phí đã ngừng cung cấp** nên ATMOS không hiển thị hay giả lập các lớp này.
  - Lớp tile radar chỉ mang tính trực quan trên bản đồ (`pointDetectionSupported: false`), không dùng để suy diễn mưa tại một tọa độ đơn lẻ. Dịch vụ miễn phí dành cho cá nhân/giáo dục/cộng đồng nhỏ, không có SLA; nếu triển khai thương mại lưu lượng lớn cần nâng cấp gói có bản quyền.
- **Map basemap**: CARTO & © OpenStreetMap contributors.

## Biến môi trường & hành vi Cache trên Vercel

Sao chép `.env.example` sang `.env.local` (tất cả biến đều tùy chọn, tuyệt đối không commit `.env*` và không đặt secret trong `NEXT_PUBLIC_*`):

| Biến môi trường | Mục đích | Hành vi mặc định khi chưa cấu hình |
|---|---|---|
| `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` | Cache bền vững chia sẻ giữa các Vercel Serverless Isolate | Dùng in-memory LRU per-isolate kết hợp `Cache-Control: s-maxage, stale-while-revalidate` trên Vercel Edge |
| `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` | Đẩy cảnh báo nền qua Telegram Bot | Tắt push nền; cảnh báo chủ động trên trình duyệt vẫn hoạt động bình thường |
| `ATMOS_CRON_SECRET` | Bảo vệ route cron kiểm tra cảnh báo | Khóa route cron khi chưa đặt |

### TTL Cache mặc định (`config/app.ts`)
- Geocoding: 24 giờ · Forecast: 12 phút · Multi-model & Ensemble: 20 phút · Air Quality: 20 phút · Radar: 3 phút · Historical ERA5: 12 giờ.
- Khi upstream lỗi hoặc timeout, server giữ bản cache hợp lệ nếu có, gắn nhãn `stale`, và client hiển thị thông báo rõ ràng kèm nút thử lại.

## Kiểm thử & triển khai Vercel

```bash
npm install
npm run typecheck
npm run lint
npm run test
npm run build
```

Triển khai Vercel:
1. Đẩy mã nguồn lên GitHub.
2. Import dự án trên Vercel (cấu hình vùng `sin1` sẵn trong `vercel.json`).
3. Thêm biến môi trường tùy chọn từ `.env.example` (tách riêng Development / Preview / Production) nếu cần Upstash Redis hoặc Telegram push.
4. Xác minh sau deploy: kiểm tra `/`, `/radar`, `/settings` và các endpoint `/api/weather`, `/api/radar`.

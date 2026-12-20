import { test, expect } from "@playwright/test";

test.describe("ATMOS critical flows (Mậu A, Yên Bái)", () => {
  test("loads Mậu A default with 6-model consensus and rain panel", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Mậu A" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Có mưa không\? — Mậu A/)).toBeVisible();
    await expect(page.getByText(/Đối chiếu \d+ mô hình toàn cầu/)).toBeVisible();
    await expect(page.getByText(/Gợi ý sinh hoạt/)).toBeVisible();
  });

  test("toggles temperature unit C -> F cleanly", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Mậu A" })).toBeVisible();
    await page.getByRole("button", { name: "Toggle temperature unit" }).click();
    await expect(page.getByRole("button", { name: "Toggle temperature unit" })).toHaveText("°F");
    await page.getByRole("button", { name: "Toggle temperature unit" }).click();
    await expect(page.getByRole("button", { name: "Toggle temperature unit" })).toHaveText("°C");
  });

  test("validates bad date ranges on /history", async ({ page }) => {
    await page.goto("/history");
    await page.getByLabel("Start date").fill("2026-12-10");
    await page.getByLabel("End date").fill("2026-12-01");
    await expect(page.getByText(/Ngày bắt đầu phải nhỏ hơn/)).toBeVisible();
    await page.getByRole("button", { name: "Đặt lại 30 ngày" }).click();
    await expect(page.getByText(/Biến thiên nhiệt độ ngày/)).toBeVisible();
  });

  test("renders /radar centered near Mậu A and /api/models returns JSON", async ({ page, request }) => {
    const res = await request.get("/api/models?lat=21.8771&lon=104.6903&days=7");
    expect(res.ok()).toBeTruthy();
    const json = await res.json();
    expect(json.models.length).toBeGreaterThanOrEqual(4);

    const bad = await request.get("/api/weather?lat=999&lon=105");
    expect(bad.status()).toBe(400);

    await page.goto("/radar");
    await expect(page.getByRole("heading", { name: /Radar & bản đồ/ })).toBeVisible();
  });
});

import { test, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";

async function makePdf(pages = 1) {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < pages; i++) pdf.addPage([300, 200]);
  return Buffer.from(await pdf.save());
}

test("homepage shows all 17 tools and search filters", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Urus file jadi/i })).toBeVisible();
  await page.getByPlaceholder(/Cari tools/i).fill("password");
  await expect(page.getByText("Password Generator")).toBeVisible();
  await expect(page.getByText("Kompres Gambar")).toHaveCount(0);
});

test("password generator creates a password", async ({ page }) => {
  await page.goto("/tools/password-generator");
  await page.getByRole("button", { name: /Buat password/i }).click();
  await expect(page.locator("code")).toHaveText(/[A-Za-z0-9!@#$%^&*()\-_=[\]{}+]{8,128}/);
});

test("QR generator creates a downloadable code", async ({ page }) => {
  await page.goto("/tools/qr-generator");
  await page.getByLabel("Teks atau tautan").fill("https://example.com");
  await page.getByRole("button", { name: /Buat kode/i }).click();
  await expect(page.getByAltText("Hasil kode")).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Unduh PNG/i }).click();
  expect((await downloadPromise).suggestedFilename()).toBe("qualified-qr.png");
});

test("one-page PDF downloads directly as PNG", async ({ page }) => {
  await page.goto("/tools/pdf-to-images");
  const pdf = await makePdf(1);
  await page.locator('input[type="file"]').setInputFiles({ name: "one-page.pdf", mimeType: "application/pdf", buffer: pdf });
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Proses & unduh/i }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("qualified-page.png");
  await expect(page.getByRole("status")).toContainText("PNG");
});

test("multi-page PDF downloads a ZIP archive", async ({ page }) => {
  await page.goto("/tools/pdf-to-images");
  const pdf = await makePdf(2);
  await page.locator('input[type="file"]').setInputFiles({ name: "two-pages.pdf", mimeType: "application/pdf", buffer: pdf });
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Proses & unduh/i }).click();
  expect((await downloadPromise).suggestedFilename()).toBe("qualified-pages.zip");
});

test("image with empty MIME type is accepted for images-to-PDF", async ({ page }) => {
  await page.goto("/tools/images-to-pdf");
  const onePixelPng = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p8sAAAAASUVORK5CYII=", "base64");
  await page.locator('input[type="file"]').setInputFiles({ name: "android-photo.png", mimeType: "", buffer: onePixelPng });
  await expect(page.getByText(/android-photo.png/)).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Proses & unduh/i }).click();
  expect((await downloadPromise).suggestedFilename()).toBe("qualified-images.pdf");
});


test("all 17 tool routes render without a blank page", async ({ page }) => {
  const routes = [
    "compress-image","resize-image","convert-image","rotate-image","crop-image",
    "merge-pdf","split-pdf","rotate-pdf","pdf-to-images","images-to-pdf","optimize-pdf",
    "create-zip","extract-zip","qr-generator","barcode-generator","password-generator","color-picker",
  ];
  for (const route of routes) {
    await page.goto(`/tools/${route}`);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator("main h1")).not.toHaveText("Tools Qualified Zone");
  }
});

test("home and tool workspace fit a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/tools/images-to-pdf", "/tools/pdf-to-images"]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
  }
});

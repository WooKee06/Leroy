import { describe, expect, it } from "vitest";
import { compressImage } from "./compressImage";

describe("compressImage", () => {
  it("пропускает не-изображения без изменений", async () => {
    const file = new File(["hello"], "doc.pdf", {
      type: "application/pdf",
    });
    const result = await compressImage(file);
    expect(result).toBe(file);
  });

  it("не трогает gif и svg", async () => {
    const gif = new File(["gif"], "anim.gif", { type: "image/gif" });
    const svg = new File(["<svg/>"], "pic.svg", { type: "image/svg+xml" });
    await expect(compressImage(gif)).resolves.toBe(gif);
    await expect(compressImage(svg)).resolves.toBe(svg);
  });
});

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Testler aynı veritabanını paylaşır; dosyalar sırayla çalışsın.
    fileParallelism: false,
  },
});

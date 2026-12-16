import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Veritabanı testleri aynı veritabanını paylaşır; dosyalar sırayla çalışsın.
    fileParallelism: false,
  },
});

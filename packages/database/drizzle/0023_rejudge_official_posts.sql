-- İlk canlı turda bazı kullanım yazıları model çıkışı sayıldı; bulunanlar
-- düzeltilmiş kurallarla yeniden değerlendirilsin.
UPDATE "official_posts" SET "models" = NULL WHERE cardinality("models") > 0;

-- Four more designs: Grapes and Gumball Machine in Food, Candy Cane and Gingerbread Man in Holidays (TDD 7.10).
-- A seed, like V2 and V7, so it runs once: if a parent deletes or retires them they stay that way.
-- Each joins its pack and follows its on/off setting. If the family renamed or deleted that pack, it has no pack.

INSERT INTO sticker_design (name, artwork_key, category_id, status, is_fallback, created_at, updated_at) VALUES
  ('Grapes', 'grapes', (SELECT id FROM sticker_category WHERE name = 'Food'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Gumball Machine', 'gumball-machine', (SELECT id FROM sticker_category WHERE name = 'Food'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Candy Cane', 'candy-cane', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Gingerbread Man', 'gingerbread-man', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

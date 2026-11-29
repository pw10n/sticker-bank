-- Holidays pack: one more category with 12 winter-holiday designs (TDD 7.10).
-- A seed, like V2, so it runs once: stickers a parent deletes or retires stay that way.
-- If the family already has a pack called Holidays, the designs join it and its on/off setting is kept.

INSERT IGNORE INTO sticker_category (name, enabled, position)
SELECT 'Holidays', TRUE, COALESCE(MAX(position), 0) + 1 FROM sticker_category;

INSERT INTO sticker_design (name, artwork_key, category_id, status, is_fallback, created_at, updated_at) VALUES
  ('Christmas Tree', 'christmas-tree', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Santa', 'santa-claus', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Snowman', 'snowman', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Snowflake', 'snowflake', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Reindeer', 'deer', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Jingle Bell', 'bell', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Ice Skate', 'ice-skate', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Candy', 'candy', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Sled', 'sled', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Mittens', 'gloves', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Menorah', 'menorah', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3)),
  ('Fireworks', 'fireworks', (SELECT id FROM sticker_category WHERE name = 'Holidays'), 'ACTIVE', FALSE, UTC_TIMESTAMP(3), UTC_TIMESTAMP(3));

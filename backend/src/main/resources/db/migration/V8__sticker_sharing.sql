ALTER TABLE family_settings
  ADD COLUMN child_sharing_enabled BOOLEAN NOT NULL DEFAULT TRUE;   -- FR-14.12: on by default

ALTER TABLE inventory ADD COLUMN deleted_at_s INTEGER;

CREATE INDEX IF NOT EXISTS idx_inventory_active_fefo
  ON inventory(fridge_id, estimated_expiry_date ASC, check_in_timestamp_s ASC)
  WHERE deleted_at_s IS NULL;

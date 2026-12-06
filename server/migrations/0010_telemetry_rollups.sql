CREATE TABLE IF NOT EXISTS telemetry_rollups (
  fridge_id TEXT NOT NULL REFERENCES fridges(id) ON DELETE CASCADE,
  resolution_s INTEGER NOT NULL CHECK (resolution_s IN (600, 3600)),
  node_id TEXT NOT NULL,
  bucket_s INTEGER NOT NULL,
  sample_count INTEGER NOT NULL DEFAULT 0,
  ts_sum INTEGER NOT NULL DEFAULT 0,
  temp_sum REAL NOT NULL DEFAULT 0,
  temp_count INTEGER NOT NULL DEFAULT 0,
  voc_sum REAL NOT NULL DEFAULT 0,
  voc_count INTEGER NOT NULL DEFAULT 0,
  light_max INTEGER,
  PRIMARY KEY (fridge_id, resolution_s, node_id, bucket_s)
);

CREATE INDEX IF NOT EXISTS idx_telemetry_rollups_range
  ON telemetry_rollups(fridge_id, resolution_s, bucket_s ASC);

CREATE TRIGGER IF NOT EXISTS trg_telemetry_rollup_insert
AFTER INSERT ON telemetry_samples
BEGIN
  INSERT INTO telemetry_rollups (
    fridge_id, resolution_s, node_id, bucket_s,
    sample_count, ts_sum, temp_sum, temp_count, voc_sum, voc_count, light_max
  ) VALUES (
    NEW.fridge_id, 600, NEW.node_id, (NEW.timestamp_s / 600) * 600,
    1, NEW.timestamp_s,
    COALESCE(NEW.temp_celsius, 0),
    CASE WHEN NEW.temp_celsius IS NOT NULL THEN 1 ELSE 0 END,
    COALESCE(NEW.voc_index, 0),
    CASE WHEN NEW.voc_index IS NOT NULL THEN 1 ELSE 0 END,
    NEW.light_ldr
  )
  ON CONFLICT (fridge_id, resolution_s, node_id, bucket_s) DO UPDATE SET
    sample_count = telemetry_rollups.sample_count + 1,
    ts_sum = telemetry_rollups.ts_sum + excluded.ts_sum,
    temp_sum = telemetry_rollups.temp_sum + excluded.temp_sum,
    temp_count = telemetry_rollups.temp_count + excluded.temp_count,
    voc_sum = telemetry_rollups.voc_sum + excluded.voc_sum,
    voc_count = telemetry_rollups.voc_count + excluded.voc_count,
    light_max = CASE
      WHEN telemetry_rollups.light_max IS NULL THEN excluded.light_max
      WHEN excluded.light_max IS NULL THEN telemetry_rollups.light_max
      ELSE MAX(telemetry_rollups.light_max, excluded.light_max)
    END;

  INSERT INTO telemetry_rollups (
    fridge_id, resolution_s, node_id, bucket_s,
    sample_count, ts_sum, temp_sum, temp_count, voc_sum, voc_count, light_max
  ) VALUES (
    NEW.fridge_id, 3600, NEW.node_id, (NEW.timestamp_s / 3600) * 3600,
    1, NEW.timestamp_s,
    COALESCE(NEW.temp_celsius, 0),
    CASE WHEN NEW.temp_celsius IS NOT NULL THEN 1 ELSE 0 END,
    COALESCE(NEW.voc_index, 0),
    CASE WHEN NEW.voc_index IS NOT NULL THEN 1 ELSE 0 END,
    NEW.light_ldr
  )
  ON CONFLICT (fridge_id, resolution_s, node_id, bucket_s) DO UPDATE SET
    sample_count = telemetry_rollups.sample_count + 1,
    ts_sum = telemetry_rollups.ts_sum + excluded.ts_sum,
    temp_sum = telemetry_rollups.temp_sum + excluded.temp_sum,
    temp_count = telemetry_rollups.temp_count + excluded.temp_count,
    voc_sum = telemetry_rollups.voc_sum + excluded.voc_sum,
    voc_count = telemetry_rollups.voc_count + excluded.voc_count,
    light_max = CASE
      WHEN telemetry_rollups.light_max IS NULL THEN excluded.light_max
      WHEN excluded.light_max IS NULL THEN telemetry_rollups.light_max
      ELSE MAX(telemetry_rollups.light_max, excluded.light_max)
    END;
END;

INSERT OR REPLACE INTO telemetry_rollups (
  fridge_id, resolution_s, node_id, bucket_s,
  sample_count, ts_sum, temp_sum, temp_count, voc_sum, voc_count, light_max
)
SELECT
  fridge_id,
  600,
  node_id,
  (timestamp_s / 600) * 600,
  COUNT(*),
  SUM(timestamp_s),
  COALESCE(SUM(temp_celsius), 0),
  COUNT(temp_celsius),
  COALESCE(SUM(voc_index), 0),
  COUNT(voc_index),
  MAX(light_ldr)
FROM telemetry_samples
GROUP BY fridge_id, node_id, (timestamp_s / 600) * 600;

INSERT OR REPLACE INTO telemetry_rollups (
  fridge_id, resolution_s, node_id, bucket_s,
  sample_count, ts_sum, temp_sum, temp_count, voc_sum, voc_count, light_max
)
SELECT
  fridge_id,
  3600,
  node_id,
  (timestamp_s / 3600) * 3600,
  COUNT(*),
  SUM(timestamp_s),
  COALESCE(SUM(temp_celsius), 0),
  COUNT(temp_celsius),
  COALESCE(SUM(voc_index), 0),
  COUNT(voc_index),
  MAX(light_ldr)
FROM telemetry_samples
GROUP BY fridge_id, node_id, (timestamp_s / 3600) * 3600;

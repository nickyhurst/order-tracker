-- Existing installations only. Run once in each database before updating PHP.
ALTER TABLE package_trackers ADD COLUMN latest_activity JSON NULL;

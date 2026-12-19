-- Optional, additive migration for existing and new installations.
CREATE TABLE IF NOT EXISTS package_trackers (
    package_key CHAR(64) CHARACTER SET ascii PRIMARY KEY,
    order_id INT UNSIGNED NULL,
    provider_id VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin UNIQUE,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    reserved_at DATETIME NOT NULL,
    cents SMALLINT UNSIGNED NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    updated_utc DATETIME(6) NULL,
    eta DATE NULL,
    delivered_on DATE NULL,
    latest_activity JSON NULL,
    INDEX (reserved_at),
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

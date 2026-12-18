-- Run in a fresh, dedicated MySQL 8 database.
CREATE TABLE users (
  id TINYINT UNSIGNED PRIMARY KEY CHECK (id = 1),
  username VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  failed_attempts INT UNSIGNED NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  auth_version INT UNSIGNED NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE purchase_types (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE orders (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  purchase_type_id INT UNSIGNED NOT NULL,
  retailer VARCHAR(160) NOT NULL,
  order_number VARCHAR(160) NOT NULL DEFAULT '',
  order_url VARCHAR(2048) NOT NULL DEFAULT '',
  order_date DATE NOT NULL,
  status ENUM('Ordered','Processing','Partially Shipped','Shipped','Out for Delivery','Delivered','Cancelled','Returned') NOT NULL DEFAULT 'Ordered',
  estimated_delivery DATE NULL,
  actual_delivery DATE NULL,
  total DECIMAL(12,2) NULL,
  notes TEXT NOT NULL,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (purchase_type_id) REFERENCES purchase_types(id),
  INDEX ix_orders_archive_date (archived, order_date),
  INDEX ix_orders_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id INT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  quantity INT UNSIGNED NOT NULL CHECK(quantity > 0),
  unit_price DECIMAL(12,2) NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE shipments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id INT UNSIGNED NOT NULL,
  carrier VARCHAR(100) NOT NULL DEFAULT '',
  tracking_number VARCHAR(255) NOT NULL,
  tracking_url VARCHAR(2048) NOT NULL DEFAULT '',
  delivery_date DATE NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  INDEX ix_tracking_number (tracking_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

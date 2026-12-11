-- Luxury Society & Floor Layout Explorer — schema (MySQL 8, kept portable)
DROP TABLE IF EXISTS enquiries;
DROP TABLE IF EXISTS flats;
DROP TABLE IF EXISTS floors;
DROP TABLE IF EXISTS buildings;
DROP TABLE IF EXISTS societies;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin') DEFAULT 'admin',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE societies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(160) UNIQUE NOT NULL,
  city VARCHAR(80) NOT NULL,
  locality VARCHAR(120),
  description TEXT,
  latitude DECIMAL(9,6), longitude DECIMAL(9,6),
  amenities JSON,
  gallery JSON,
  cover_image VARCHAR(500),
  developer VARCHAR(150),
  rera_number VARCHAR(60),
  details JSON,               -- {specifications, nearby, paymentPlan, tagline, brochure}
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE buildings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  society_id INT NOT NULL,
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  total_floors INT NOT NULL,
  footprint_geojson JSON,
  floor_height_m DECIMAL(4,2) DEFAULT 3.0,
  model_path VARCHAR(500),             -- optional Blender-built GLB (one node per storey: L0, L1, ...)
  model_meta JSON,                     -- {frame:{width,height,metersPerUnit}, storeyHeight, levels:{level: node}}
  FOREIGN KEY (society_id) REFERENCES societies(id) ON DELETE CASCADE,
  UNIQUE (society_id, slug)
);

CREATE TABLE floors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  building_id INT NOT NULL,
  level INT NOT NULL,
  label VARCHAR(50) NOT NULL,
  svg_path VARCHAR(500),
  FOREIGN KEY (building_id) REFERENCES buildings(id) ON DELETE CASCADE,
  UNIQUE (building_id, level)
);

CREATE TABLE flats (
  id INT AUTO_INCREMENT PRIMARY KEY,
  floor_id INT NOT NULL,
  flat_number VARCHAR(20) NOT NULL,
  svg_element_id VARCHAR(60) NOT NULL,
  unit_type ENUM('Apartment','Duplex','Shop') DEFAULT 'Apartment',
  bhk TINYINT NOT NULL,                -- 0 for shops
  carpet_area_sqft INT NOT NULL,
  super_area_sqft INT,
  balcony_area_sqft INT,
  builtup_area_sqft INT,
  rooms JSON,                          -- [{name, size}]
  facing ENUM('East','West','North','South','North-East','North-West','South-East','South-West'),
  price_inr BIGINT NOT NULL,
  price_note VARCHAR(255),             -- e.g. "Indicative estimate" 
  status ENUM('Available','Booked','Sold') DEFAULT 'Available',
  photos JSON,
  source_ref VARCHAR(255),
  FOREIGN KEY (floor_id) REFERENCES floors(id) ON DELETE CASCADE,
  UNIQUE (floor_id, svg_element_id)
);

CREATE TABLE enquiries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  flat_id INT,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(15) NOT NULL,
  email VARCHAR(150) NOT NULL,
  preferred_visit_date DATE,
  message TEXT,
  status ENUM('New','Contacted','Closed') DEFAULT 'New',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (flat_id) REFERENCES flats(id) ON DELETE SET NULL
);

CREATE INDEX idx_flats_status ON flats(status);
CREATE INDEX idx_flats_bhk ON flats(bhk);
CREATE INDEX idx_societies_city ON societies(city);

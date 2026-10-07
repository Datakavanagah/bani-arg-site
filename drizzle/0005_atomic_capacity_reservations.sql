CREATE TABLE IF NOT EXISTS fukatis_capacity_reservations (
  registration_id INTEGER PRIMARY KEY REFERENCES fukatis_registrations(id) ON DELETE CASCADE,
  property_code TEXT NOT NULL REFERENCES fukatis_property_inventory(code),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_fukatis_capacity_reservations_property ON fukatis_capacity_reservations(property_code);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS fukatis_capacity_reservation_available
BEFORE INSERT ON fukatis_capacity_reservations
FOR EACH ROW
WHEN NOT EXISTS (
  SELECT 1 FROM fukatis_capacity_reservations
  WHERE registration_id = NEW.registration_id
)
AND NOT EXISTS (
  SELECT 1 FROM fukatis_property_inventory
  WHERE code = NEW.property_code AND reserved < capacity
)
BEGIN
  SELECT RAISE(ABORT, 'property_unavailable');
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS fukatis_capacity_reservation_increment
AFTER INSERT ON fukatis_capacity_reservations
FOR EACH ROW
BEGIN
  UPDATE fukatis_property_inventory
  SET reserved = reserved + 1, updated_at = CURRENT_TIMESTAMP
  WHERE code = NEW.property_code;
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS fukatis_capacity_reservation_decrement
AFTER DELETE ON fukatis_capacity_reservations
FOR EACH ROW
BEGIN
  UPDATE fukatis_property_inventory
  SET reserved = MAX(0, reserved - 1), updated_at = CURRENT_TIMESTAMP
  WHERE code = OLD.property_code;
END;

-- =============================================
-- Migration 003: Rental contract (Umowa Najmu) fields
-- =============================================

-- Add rental-specific columns to contracts table
ALTER TABLE contracts
  ADD COLUMN event_name TEXT,
  ADD COLUMN time_start TIME,
  ADD COLUMN time_end TIME,
  ADD COLUMN delivery_address TEXT,
  ADD COLUMN client_designation TEXT,
  ADD COLUMN offer_valid_until DATE,
  ADD COLUMN items JSONB DEFAULT '[]',
  ADD COLUMN equipment_value DECIMAL(10,2),
  ADD COLUMN equipment_weight DECIMAL(10,2),
  ADD COLUMN net_rental DECIMAL(10,2),
  ADD COLUMN net_sales DECIMAL(10,2),
  ADD COLUMN service_fees DECIMAL(10,2),
  ADD COLUMN net_total DECIMAL(10,2),
  ADD COLUMN tax_total DECIMAL(10,2),
  ADD COLUMN gross_total DECIMAL(10,2);

-- Backfill: copy existing product values into event_name
UPDATE contracts SET event_name = product WHERE event_name IS NULL;

-- Insert rental contract template (HTML built programmatically, this is a marker)
INSERT INTO contract_templates (name, html_content) VALUES (
  'Umowa najmu',
  '<!-- Rental contract HTML is generated programmatically by contract-generator.ts -->'
);

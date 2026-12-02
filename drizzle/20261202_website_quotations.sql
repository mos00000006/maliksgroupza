-- Phase 21: independent enquiry inbox; never creates an order.
CREATE TABLE IF NOT EXISTS website_quotations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  request_key TEXT NOT NULL UNIQUE,
  payload_hash TEXT NOT NULL,
  prepared_reference TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL CHECK(source IN ('Website','Manual')),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  requested_branch TEXT NOT NULL,
  fulfilment TEXT NOT NULL CHECK(fulfilment IN ('Collection','Delivery')),
  delivery_address TEXT NOT NULL DEFAULT '',
  required_date TEXT NOT NULL DEFAULT '',
  materials TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'New',
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS website_quotations_created_idx ON website_quotations(created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS website_quotations_prepared_idx ON website_quotations(prepared_reference);

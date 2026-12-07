-- Archive only; retain PO IDs, full record contents, and existing audit history.
ALTER TABLE purchase_order_register ADD COLUMN archived_at TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS po_register_archive_scope ON purchase_order_register(archived_at,branch);
CREATE TABLE IF NOT EXISTS purchase_order_register_archive_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES purchase_order_register(id),
  revision INTEGER NOT NULL,
  actor TEXT NOT NULL,
  changed_at TEXT NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('archive','restore'))
);
CREATE TRIGGER IF NOT EXISTS po_register_archive_event AFTER UPDATE OF archived_at ON purchase_order_register
WHEN NEW.archived_at <> OLD.archived_at
BEGIN
  INSERT INTO purchase_order_register_archive_events(order_id,revision,actor,changed_at,action)
  VALUES(NEW.id,NEW.revision,NEW.updated_by,NEW.updated_at,CASE WHEN NEW.archived_at='' THEN 'restore' ELSE 'archive' END);
END;

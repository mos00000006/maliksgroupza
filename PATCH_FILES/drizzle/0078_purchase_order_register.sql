CREATE TABLE IF NOT EXISTS purchase_order_register (
 id TEXT PRIMARY KEY, branch TEXT NOT NULL COLLATE NOCASE, po_number TEXT NOT NULL COLLATE NOCASE,
 supplier TEXT NOT NULL DEFAULT '', description TEXT NOT NULL, sent_date TEXT NOT NULL DEFAULT '',
 response_date TEXT NOT NULL DEFAULT '', response_notes TEXT NOT NULL DEFAULT '', expected_date TEXT NOT NULL DEFAULT '',
 receipt_status TEXT NOT NULL DEFAULT 'Not received' CHECK(receipt_status IN ('Not received','Partial','Complete')),
 received_date TEXT NOT NULL DEFAULT '', receipt_reference TEXT NOT NULL DEFAULT '', followup_date TEXT NOT NULL DEFAULT '',
 notes TEXT NOT NULL DEFAULT '', cancelled INTEGER NOT NULL DEFAULT 0 CHECK(cancelled IN (0,1)),
 created_by TEXT NOT NULL, updated_by TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1, UNIQUE(branch,po_number)
);
CREATE INDEX IF NOT EXISTS po_register_branch_updated ON purchase_order_register(branch,updated_at);
CREATE TABLE IF NOT EXISTS purchase_order_register_audit (
 id INTEGER PRIMARY KEY AUTOINCREMENT, order_id TEXT NOT NULL REFERENCES purchase_order_register(id),
 revision INTEGER NOT NULL, actor TEXT NOT NULL, changed_at TEXT NOT NULL, snapshot TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS po_register_audit_order ON purchase_order_register_audit(order_id,revision);
CREATE TRIGGER IF NOT EXISTS po_register_insert_audit AFTER INSERT ON purchase_order_register BEGIN
 INSERT INTO purchase_order_register_audit(order_id,revision,actor,changed_at,snapshot) VALUES (NEW.id,NEW.revision,NEW.updated_by,NEW.updated_at,json_object('branch',NEW.branch,'po_number',NEW.po_number,'supplier',NEW.supplier,'description',NEW.description,'sent_date',NEW.sent_date,'response_date',NEW.response_date,'response_notes',NEW.response_notes,'expected_date',NEW.expected_date,'receipt_status',NEW.receipt_status,'received_date',NEW.received_date,'receipt_reference',NEW.receipt_reference,'followup_date',NEW.followup_date,'notes',NEW.notes,'cancelled',NEW.cancelled));
END;
CREATE TRIGGER IF NOT EXISTS po_register_update_audit AFTER UPDATE ON purchase_order_register BEGIN
 INSERT INTO purchase_order_register_audit(order_id,revision,actor,changed_at,snapshot) VALUES (NEW.id,NEW.revision,NEW.updated_by,NEW.updated_at,json_object('branch',NEW.branch,'po_number',NEW.po_number,'supplier',NEW.supplier,'description',NEW.description,'sent_date',NEW.sent_date,'response_date',NEW.response_date,'response_notes',NEW.response_notes,'expected_date',NEW.expected_date,'receipt_status',NEW.receipt_status,'received_date',NEW.received_date,'receipt_reference',NEW.receipt_reference,'followup_date',NEW.followup_date,'notes',NEW.notes,'cancelled',NEW.cancelled));
END;

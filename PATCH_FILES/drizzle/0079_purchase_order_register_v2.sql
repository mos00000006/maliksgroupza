ALTER TABLE purchase_order_register ADD COLUMN sent_by TEXT NOT NULL DEFAULT '';
ALTER TABLE purchase_order_register ADD COLUMN ho_email TEXT NOT NULL DEFAULT '';
ALTER TABLE purchase_order_register ADD COLUMN workflow_status TEXT NOT NULL DEFAULT 'Awaiting HO response' CHECK(workflow_status IN ('Awaiting HO response','Response received','Awaiting stock','Backordered','Part received','Received in full','Rejected','Cancelled'));
ALTER TABLE purchase_order_register ADD COLUMN outstanding_items TEXT NOT NULL DEFAULT '';
DROP TRIGGER IF EXISTS po_register_insert_audit;
DROP TRIGGER IF EXISTS po_register_update_audit;
UPDATE purchase_order_register SET workflow_status=CASE WHEN cancelled=1 THEN 'Cancelled' WHEN receipt_status='Complete' THEN 'Received in full' WHEN receipt_status='Partial' THEN 'Part received' WHEN response_date<>'' THEN 'Awaiting stock' ELSE 'Awaiting HO response' END;
CREATE TRIGGER IF NOT EXISTS po_register_insert_audit AFTER INSERT ON purchase_order_register BEGIN
 INSERT INTO purchase_order_register_audit(order_id,revision,actor,changed_at,snapshot) VALUES (NEW.id,NEW.revision,NEW.updated_by,NEW.updated_at,json_object('branch',NEW.branch,'po_number',NEW.po_number,'supplier',NEW.supplier,'description',NEW.description,'sent_date',NEW.sent_date,'response_date',NEW.response_date,'response_notes',NEW.response_notes,'expected_date',NEW.expected_date,'receipt_status',NEW.receipt_status,'received_date',NEW.received_date,'receipt_reference',NEW.receipt_reference,'followup_date',NEW.followup_date,'notes',NEW.notes,'cancelled',NEW.cancelled,'sent_by',NEW.sent_by,'ho_email',NEW.ho_email,'workflow_status',NEW.workflow_status,'outstanding_items',NEW.outstanding_items));
END;
CREATE TRIGGER IF NOT EXISTS po_register_update_audit AFTER UPDATE ON purchase_order_register BEGIN
 INSERT INTO purchase_order_register_audit(order_id,revision,actor,changed_at,snapshot) VALUES (NEW.id,NEW.revision,NEW.updated_by,NEW.updated_at,json_object('branch',NEW.branch,'po_number',NEW.po_number,'supplier',NEW.supplier,'description',NEW.description,'sent_date',NEW.sent_date,'response_date',NEW.response_date,'response_notes',NEW.response_notes,'expected_date',NEW.expected_date,'receipt_status',NEW.receipt_status,'received_date',NEW.received_date,'receipt_reference',NEW.receipt_reference,'followup_date',NEW.followup_date,'notes',NEW.notes,'cancelled',NEW.cancelled,'sent_by',NEW.sent_by,'ho_email',NEW.ho_email,'workflow_status',NEW.workflow_status,'outstanding_items',NEW.outstanding_items));
END;

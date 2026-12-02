-- Approval decisions are an audit record: once written they cannot be changed or deleted.
CREATE FUNCTION approvals_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'approvals are immutable';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER approvals_no_update_delete
BEFORE UPDATE OR DELETE ON approvals
FOR EACH ROW EXECUTE FUNCTION approvals_immutable();

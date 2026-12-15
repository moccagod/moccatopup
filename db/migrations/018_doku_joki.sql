ALTER TABLE joki_requests DROP CONSTRAINT IF EXISTS joki_requests_payment_method_check;
ALTER TABLE joki_requests ADD CONSTRAINT joki_requests_payment_method_check CHECK (payment_method IN ('midtrans', 'doku', 'moccash'));

// Read-only management metrics. Totals cover the complete database, not the recent lists.
export async function adminReporting(db){
 const [accounts,finance,wallet,sms,audit]=await Promise.all([
 db.prepare("SELECT COUNT(*) total,SUM(CASE WHEN status='approved' THEN 1 ELSE 0 END) approved,SUM(CASE WHEN signed_at IS NULL THEN 1 ELSE 0 END) incomplete,SUM(CASE WHEN signed_at IS NOT NULL AND COALESCE(document_review_status,'pending')='pending' THEN 1 ELSE 0 END) pending_documents FROM fukatis_registrations WHERE archived_at IS NULL").first(),
 db.prepare("SELECT COALESCE(SUM(CASE WHEN status='paid' AND is_test=0 AND provider='zibal' THEN amount_rial ELSE 0 END),0) verified_rial,SUM(CASE WHEN status IN ('created','redirected') AND provider='zibal' THEN 1 ELSE 0 END) unresolved,SUM(CASE WHEN status='failed' AND provider='zibal' THEN 1 ELSE 0 END) failed FROM payment_transactions").first(),
 db.prepare('SELECT COALESCE(SUM(amount_rial),0) balance_rial,COUNT(DISTINCT registration_id) funded_accounts FROM wallet_entries').first(),
 db.prepare('SELECT state,COUNT(*) total FROM readiness_sms_outbox GROUP BY state').all(),
 db.prepare('SELECT id,actor_type,action,target_type,target_id,created_at FROM audit_events ORDER BY id DESC LIMIT 20').all()
 ]);
 return {accounts,finance,wallet,sms:sms.results||[],audit:audit.results||[]};
}

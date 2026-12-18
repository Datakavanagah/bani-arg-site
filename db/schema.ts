import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
};

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  titleEn: text("title_en").notNull().default(""),
  summary: text("summary").notNull(),
  category: text("category").notNull(),
  status: text("status").notNull(),
  statusLabel: text("status_label").notNull(),
  progress: integer("progress").notNull().default(0),
  tags: text("tags").notNull().default("[]"),
  featured: integer("featured").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  ...timestamps,
}, (table) => [index("idx_projects_category").on(table.category, table.sortOrder), index("idx_projects_status").on(table.status)]);

export const investmentLeads = sqliteTable("investment_leads", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  company: text("company").notNull().default(""),
  phone: text("phone").notNull(),
  interest: text("interest").notNull(),
  investmentRange: text("investment_range").notNull(),
  status: text("status").notNull().default("new"),
  notes: text("notes").notNull().default(""),
  ...timestamps,
}, (table) => [index("idx_leads_status").on(table.status, table.createdAt)]);

export const posts = sqliteTable("posts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  excerpt: text("excerpt").notNull(),
  category: text("category").notNull(),
  status: text("status").notNull().default("draft"),
  publishedAt: text("published_at"),
  ...timestamps,
}, (table) => [index("idx_posts_status").on(table.status, table.createdAt)]);

export const contactMessages = sqliteTable("contact_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  subject: text("subject").notNull().default(""),
  message: text("message").notNull(),
  status: text("status").notNull().default("new"),
  ...timestamps,
}, (table) => [index("idx_messages_status").on(table.status, table.createdAt)]);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const fukatisPropertyInventory = sqliteTable("fukatis_property_inventory", {
  code: text("code").primaryKey(),
  label: text("label").notNull(),
  areaM2: integer("area_m2").notNull(),
  depositToman: integer("deposit_toman").notNull(),
  capacity: integer("capacity").notNull().default(0),
  reserved: integer("reserved").notNull().default(0),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const fukatisRegistrations = sqliteTable("fukatis_registrations", {
  paymentHold: integer("payment_hold").notNull().default(0),
  id: integer("id").primaryKey({ autoIncrement: true }),
  trackingCode: text("tracking_code").notNull().unique(),
  fullName: text("full_name").notNull(),
  profileVersion: integer("profile_version").notNull().default(1),
  phone: text("phone").notNull().unique(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  sessionVersion: integer("session_version").notNull().default(1),
  nationalId: text("national_id").notNull().unique(),
  licenseNumber: text("license_number").notNull(),
  propertyType: text("property_type").notNull().references(() => fukatisPropertyInventory.code),
  propertyLabel: text("property_label").notNull(),
  bankLoan: integer("bank_loan").notNull().default(0),
  status: text("status").notNull().default("pending_verification"),
  documentReviewStatus: text("document_review_status").notNull().default("pending"),
  consultationRequired: integer("consultation_required").notNull().default(0),
  documentVersion: integer('document_version').notNull().default(1),
  documentRejectionReason:text('document_rejection_reason').notNull().default(''),
  termsVersion:text('terms_version'),
  termsAcceptedAt:text('terms_accepted_at'),
  archivedAt: text('archived_at'),
  archiveReason: text('archive_reason').notNull().default(''),
  archiveActor: text('archive_actor').notNull().default(''),
  registrationFlow: text('registration_flow').notNull().default('legacy'),
  identityObjectKey: text("identity_object_key").notNull().default(""),
  licenseObjectKey: text("license_object_key").notNull().default(""),
  signatureObjectKey: text("signature_object_key").notNull().default(""),
  verifiedAt: text("verified_at"),
  signedAt: text("signed_at"),
  adminNotes: text("admin_notes").notNull().default(""),
  ...timestamps,
}, (table) => [
  index("idx_fukatis_registrations_status").on(table.status, table.createdAt),
  index("idx_fukatis_registrations_document_review").on(table.documentReviewStatus, table.createdAt),
]);

export const fukatisCapacityReservations = sqliteTable("fukatis_capacity_reservations", {
  registrationId: integer("registration_id").primaryKey().references(() => fukatisRegistrations.id, { onDelete: "cascade" }),
  propertyCode: text("property_code").notNull().references(() => fukatisPropertyInventory.code),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("idx_fukatis_capacity_reservations_property").on(table.propertyCode)]);

export const paymentInvoices = sqliteTable('payment_invoices', {
  dueAt:text('due_at'),
  id: text('id').primaryKey(),
  registrationId: integer('registration_id').notNull().references(()=>fukatisRegistrations.id),
  kind: text('kind').notNull().default('installment'),
  purpose: text('purpose').notNull().default(''),
  requestKey: text('request_key').notNull().default(''),
  title: text('title').notNull(),
  amountRial: integer('amount_rial').notNull(),
  status: text('status').notNull().default('open'),
  paidTransactionId: integer('paid_transaction_id').unique(),
  requestLockToken: text('request_lock_token').notNull().default(''),
  requestLockUntil: integer('request_lock_until').notNull().default(0),
  ...timestamps,
}, table=>[
  index('idx_invoice_user').on(table.registrationId,table.createdAt),
  uniqueIndex('idx_invoice_request_key').on(table.registrationId,table.requestKey).where(sql`${table.requestKey}<>''`),
  uniqueIndex('idx_registration_prepayment').on(table.registrationId).where(sql`${table.kind}='registration_prepayment'`),
  uniqueIndex('idx_consultation_invoice').on(table.registrationId).where(sql`${table.kind}='consultation'`),
  check('invoice_kind',sql`${table.kind} IN ('installment','registration_prepayment','consultation')`),
  check('invoice_status',sql`${table.status} IN ('open','paid','cancelled')`),
  check('invoice_amount',sql`${table.amountRial}>1000`),
]);

export const paymentTransactions = sqliteTable('payment_transactions', {
  id: integer('id').primaryKey({autoIncrement:true}),
  registrationId: integer('registration_id').notNull().references(()=>fukatisRegistrations.id),
  provider: text('provider').notNull(),
  amountRial: integer('amount_rial').notNull(),
  authority: text('authority').notNull().unique(),
  status: text('status').notNull().default('created'),
  referenceId: text('reference_id').notNull().default(''),
  metadata: text('metadata').notNull().default('{}'),
  verifiedAt: text('verified_at'),
  invoiceId: text('invoice_id').references(()=>paymentInvoices.id),
  orderId: text('order_id').notNull().default(''),
  isTest: integer('is_test').notNull().default(0),
  merchantFingerprint: text('merchant_fingerprint').notNull().default(''),
  errorCode: text('error_code').notNull().default(''),
  verificationLockToken: text('verification_lock_token').notNull().default(''),
  verificationLockUntil: integer('verification_lock_until').notNull().default(0),
  ...timestamps,
}, table=>[
  index('idx_payment_registration').on(table.registrationId,table.createdAt),
  index('idx_payment_invoice').on(table.invoiceId,table.status),
  uniqueIndex('idx_payment_order').on(table.orderId).where(sql`${table.orderId}<>''`),
  check('payment_amount',sql`${table.amountRial}>0`),
  check('payment_status',sql`${table.status} IN ('created','redirected','paid','failed','cancelled')`),
]);

export const participationDeclarations=sqliteTable('participation_declarations',{
  registrationId:integer('registration_id').primaryKey().references(()=>fukatisRegistrations.id),
  version:text('version').notNull(),body:text('body').notNull(),signatureObjectKey:text('signature_object_key').notNull(),
  acceptedAt:text('accepted_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});
export const readinessSmsOutbox=sqliteTable('readiness_sms_outbox',{
 deliveryStatus:text('delivery_status').notNull().default(''),deliveryCode:integer('delivery_code'),deliveryCheckedAt:text('delivery_checked_at'),
  registrationId:integer('registration_id').primaryKey().references(()=>participationDeclarations.registrationId),
  state:text('state').notNull().default('pending'),attempts:integer('attempts').notNull().default(0),
  lockUntil:integer('lock_until').notNull().default(0),lockToken:text('lock_token').notNull().default(''),
  errorCode:text('error_code').notNull().default(''),providerReference:text('provider_reference').notNull().default(''),
  sentAt:text('sent_at'),updatedAt:text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});
export const walletLedger=sqliteTable('wallet_ledger',{
  id:integer('id').primaryKey({autoIncrement:true}),registrationId:integer('registration_id').notNull().references(()=>fukatisRegistrations.id),
  invoiceId:text('invoice_id').notNull().unique().references(()=>paymentInvoices.id),
  paymentTransactionId:integer('payment_transaction_id').notNull().unique().references(()=>paymentTransactions.id),
  amountRial:integer('amount_rial').notNull(),createdAtEpoch:integer('created_at_epoch').notNull().default(sql`(unixepoch())`),
  createdAt:text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
},table=>[index('idx_wallet_owner').on(table.registrationId,table.createdAtEpoch),check('wallet_credit_amount',sql`${table.amountRial}>0 AND ${table.amountRial}<=100000000000000`)]);

export const externalServiceSettings = sqliteTable("external_service_settings", {
  id: integer("id").primaryKey(),
  paymentName: text("payment_name").notNull().default(""),
  paymentApiUrl: text("payment_api_url").notNull().default(""),
  paymentApiKeyEncrypted: text("payment_api_key_encrypted").notNull().default(""),
  smsName: text("sms_name").notNull().default(""),
  smsApiUrl: text("sms_api_url").notNull().default(""),
  smsSender: text("sms_sender").notNull().default(""),
  smsApiKeyEncrypted: text("sms_api_key_encrypted").notNull().default(""),
  backupEmail: text("backup_email").notNull().default(""),
  backupDailyEnabled: integer("backup_daily_enabled").notNull().default(0),
  resendApiKeyEncrypted: text("resend_api_key_encrypted").notNull().default(""),
  resendFromEmail: text("resend_from_email").notNull().default(""),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const backupRuns = sqliteTable("backup_runs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  triggerType: text("trigger_type").notNull(),
  status: text("status").notNull(),
  fileSize: integer("file_size").notNull().default(0),
  emailSent: integer("email_sent").notNull().default(0),
  errorMessage: text("error_message").notNull().default(""),
  startedAt: text("started_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  finishedAt: text("finished_at"),
}, (table) => [index("idx_backup_runs_started").on(table.startedAt)]);

export const backupLocks = sqliteTable("backup_locks", {
  lockName: text("lock_name").primaryKey(),
  ownerToken: text("owner_token").notNull(),
  expiresAt: integer("expires_at").notNull(),
});

// wallet_entries view and immutable/validation triggers are maintained in migration 0015.
export const walletAdjustments=sqliteTable('wallet_adjustments',{
 id:integer('id').primaryKey({autoIncrement:true}),registrationId:integer('registration_id').notNull().references(()=>fukatisRegistrations.id),
 requestKey:text('request_key').notNull().unique(),amountRial:integer('amount_rial').notNull(),expectedBalanceRial:integer('expected_balance_rial').notNull(),
 reason:text('reason').notNull(),actor:text('actor').notNull(),createdAtEpoch:integer('created_at_epoch').notNull().default(sql`(unixepoch())`),createdAt:text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
},table=>[index('idx_adjustments_owner').on(table.registrationId,table.id),check('adjustment_debit',sql`${table.amountRial}<0 AND ${table.amountRial}>=-100000000000000`)]);
export const accountAdminEvents=sqliteTable('account_admin_events',{
 id:integer('id').primaryKey({autoIncrement:true}),registrationId:integer('registration_id').notNull().references(()=>fukatisRegistrations.id),
 action:text('action').notNull(),reason:text('reason').notNull(),actor:text('actor').notNull(),createdAt:text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Version checks and atomic notification/audit triggers live in migration 0016.
export const documentReviewEvents=sqliteTable('document_review_events',{
 id:text('id').primaryKey(),registrationId:integer('registration_id').notNull().references(()=>fukatisRegistrations.id),documentVersion:integer('document_version').notNull(),decision:text('decision').notNull(),reason:text('reason').notNull(),actor:text('actor').notNull(),createdAt:text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});
export const documentUploadRevisions=sqliteTable('document_upload_revisions',{
 id:text('id').primaryKey(),registrationId:integer('registration_id').notNull().references(()=>fukatisRegistrations.id),previousVersion:integer('previous_version').notNull(),oldIdentityKey:text('old_identity_key').notNull(),oldLicenseKey:text('old_license_key').notNull(),newIdentityKey:text('new_identity_key').notNull(),newLicenseKey:text('new_license_key').notNull(),createdAt:text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
},table=>[uniqueIndex('idx_document_upload_version').on(table.registrationId,table.previousVersion)]);

export const supportMessages=sqliteTable('support_messages',{
 id:integer('id').primaryKey({autoIncrement:true}),registrationId:integer('registration_id').notNull().references(()=>fukatisRegistrations.id),sender:text('sender').notNull(),body:text('body').notNull(),requestKey:text('request_key').notNull().unique(),createdAt:text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
},table=>[index('idx_support_owner').on(table.registrationId,table.id)]);

export const accountProfileEvents=sqliteTable('account_profile_events',{
 id:text('id').primaryKey(),registrationId:integer('registration_id').notNull().references(()=>fukatisRegistrations.id),previousVersion:integer('previous_version').notNull(),phoneVerification:text('phone_verification').notNull().default('legacy'),oldData:text('old_data').notNull(),newData:text('new_data').notNull(),reason:text('reason').notNull(),actor:text('actor').notNull(),createdAt:text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
},table=>[uniqueIndex('idx_profile_event_version').on(table.registrationId,table.previousVersion)]);

export const profilePhoneChallenges=sqliteTable('profile_phone_challenges',{
 id:integer('id').primaryKey({autoIncrement:true}),purpose:text('purpose').notNull(),subjectId:text('subject_id').notNull(),destination:text('destination').notNull(),codeHash:text('code_hash').notNull(),attempts:integer('attempts').notNull().default(0),expiresAt:integer('expires_at').notNull(),consumedAt:text('consumed_at'),createdAt:text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const documentSmsOutbox=sqliteTable('document_sms_outbox',{
 deliveryStatus:text('delivery_status').notNull().default(''),deliveryCode:integer('delivery_code'),deliveryCheckedAt:text('delivery_checked_at'),
 reviewEventId:text('review_event_id').primaryKey().references(()=>documentReviewEvents.id),registrationId:integer('registration_id').notNull().references(()=>fukatisRegistrations.id),documentVersion:integer('document_version').notNull(),decision:text('decision').notNull(),state:text('state').notNull().default('pending'),attempts:integer('attempts').notNull().default(0),lockToken:text('lock_token').notNull().default(''),lockUntil:integer('lock_until').notNull().default(0),errorCode:text('error_code').notNull().default(''),providerReference:text('provider_reference').notNull().default(''),sentAt:text('sent_at'),createdAt:text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),updatedAt:text('updated_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const securityEvents=sqliteTable('security_events',{id:integer('id').primaryKey({autoIncrement:true}),actorKind:text('actor_kind').notNull(),actorId:text('actor_id').notNull(),action:text('action').notNull(),createdAt:text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`)});
export const notificationReads=sqliteTable('notification_reads',{username:text('username').primaryKey(),notificationId:integer('notification_id').notNull().default(0),supportId:integer('support_id').notNull().default(0)});

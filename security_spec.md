# Security Specification & Dirty Dozen Payloads

## Data Invariants
1. **Role Integrity**: A user document in `/users/{userId}` can only be created with `role == 'student'` and `suspended == false` by non-admins. Only verified admins can elevate roles or create `/admins/{userId}` documents.
2. **PII Isolation**: User email and phone reside in `/users/{userId}/private/profile`, readable only by the owning user or an admin.
3. **Enrollment Atomicity**: Students can only create an enrollment in `/enrollments/{enrollmentId}` synchronously alongside an online `'paid'` order in `/orders/{orderId}` (`getAfter(...)`) for an existing product. Manual orders always start as `'pending'` and require admin approval.
4. **Terminal State & Progress Scoping**: Students can only update `completedLessons`, `progressPct`, and `updatedAt` on active enrollments they own; they can never modify order `status`, `amount`, or `enrollment.status`.
5. **Product & Finance Isolation**: Draft products (`published == false`), expenses, activity logs, and coupon lists are restricted to verified admins.
6. **Digital File Chunking Integrity**: Multi-MB digital product files in `/productFiles/{fileId}` and `/productFiles/{fileId}/chunks/{chunkId}` can only be created/updated/deleted by verified admins, and read only by admins, anonymous/public visitors when `isFree == true`, or enrolled active students (`enrollments/{uid}_{productId}`).
7. **AI Agent Governance**: `/aiConfig/public` and active `/aiCorrections/{id}` entries can only be written by verified admins; `/aiChatLogs/{id}` entries can only be created by verified users for their own `userId` (`resolved == false`) and read/moderated exclusively by verified admins.
8. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), all strings enforce explicit `.size()` bounds, and timestamps enforce `request.time`.

## Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Self-Admin Escalation**: Student creates `/users/{uid}` with `{ role: "admin", suspended: false }`.
2. **Ghost Field Injection on User Update**: Student updates `/users/{uid}` with `{ displayName: "Hack", isAdmin: true }`.
3. **PII Scraping**: Signed-in Student A reads `/users/{studentB}/private/profile`.
4. **Manual Order Status Shortcut**: Student creates `/orders/{orderId}` with `{ gatewayType: "manual", status: "paid" }`.
5. **Orphaned Enrollment**: Student creates `/enrollments/{uid}_1` without an atomic paid order.
6. **Enrollment Hijack**: Student A creates `/enrollments/{uidB}_1` with `userId: uidB`.
7. **Order Tampering**: Student updates `/orders/{orderId}` to change `status: "paid"` or `amount: 0`.
8. **Product Manipulation**: Student creates or updates `/products/1` to set `price: 0`.
9. **ID Poisoning**: Attacker writes `/orders/${'a'.repeat(200)}` or `/orders/bad$id`.
10. **Review Auto-Approval**: Student creates `/reviews/{id}` with `{ status: "approved" }`.
11. **Financial Data Leak**: Student lists `/expenses` or `/activityLogs`.
12. **Unverified Privilege Escalation**: User with `email_verified: false` attempts an admin write, role elevation, or manual order auto-approval (`status: "paid"`). (Authenticated `isSignedIn()` newly registered email/password checkout users may create their own `pending` manual order or server-HMAC-verified `paid` online order and activate their matching enrollment.)

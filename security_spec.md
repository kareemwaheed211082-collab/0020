# Security Specification — مطبعة كريم (Kareem Print)

## 1. Data Invariants
- All business records (`categories`, `products`, `customers`, `invoices`, `transactions`, `employees`, `attendance`, `advances`, `alerts`, `settings`) live strictly under `/users/{ownerId}/{collection}/{docId}`.
- Only authenticated users with verified emails (`request.auth.token.email_verified == true`) matching `{ownerId}` (or the bootstrapped admin email `kareemwaheed211082@gmail.com` with `email_verified == true`) can read, list, create, update, or delete records.
- Every document enforces `ownerId == request.auth.uid` on create and keeps `ownerId` and `createdAt` immutable on update.
- All timestamps (`createdAt`, `updatedAt`) strictly match `request.time`.
- All path IDs match `^[a-zA-Z0-9_-]+$` and length `<= 128`.
- PII (`customers.phone`, `customers.address`, `employees.phone`) is strictly restricted to the owning account (`isOwner(ownerId)`).
- Invoice line item arrays are strictly bounded (`items.size() >= 1 && items.size() <= 50`).
- Every string field enforces explicit `.size()` maximum bounds matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Read** — `GET /users/uid1/customers/c1` with `auth = null`.
2. **Cross-Tenant PII Read** — `GET /users/uid1/customers/c1` with `auth.uid = "uid2"`.
3. **Unverified Email Spoof** — `CREATE /users/uid1/products/p1` with `email = "kareemwaheed211082@gmail.com"`, `email_verified = false`.
4. **Shadow Field Injection** — `CREATE /users/uid1/categories/cat1` adding unknown key `isAdmin: true`.
5. **OwnerId Spoofing** — `CREATE /users/uid1/customers/c1` with `ownerId: "victimUid"`.
6. **Immutable Field Tampering** — `UPDATE /users/uid1/invoices/inv1` modifying `ownerId` or `createdAt`.
7. **Timestamp Forgery** — `CREATE /users/uid1/transactions/t1` with client-forged `createdAt` not equal to `request.time`.
8. **ID Poisoning** — `CREATE /users/uid1/products/invalid id with spaces!!` or 200-char ID.
9. **Array Exhaustion** — `CREATE /users/uid1/invoices/inv2` with `items.size() == 100`.
10. **Value Poisoning** — `UPDATE /users/uid1/products/p1` setting `retailPrice: "free"` (string instead of number).
11. **Negative Financial Amount** — `CREATE /users/uid1/transactions/t2` with `amount: -500`.
12. **Blanket List Without Owner** — `LIST /users/uid1/employees` by `auth.uid = "uid2"`.

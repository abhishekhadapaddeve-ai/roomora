# Roomora — Database Model Overview & API Reference

## 1. Database Model Overview (`server/src/models/`)

Roomora uses MongoDB via Mongoose 8 (connection configured by `MONGODB_URI`, default `mongodb://127.0.0.1:27017/roomora`) with 10 schema-validated, indexed collections:

1. **`User`**: Stores seekers (`student` / `professional`), room owners, and administrators (`role` constrained to `'seeker' | 'owner' | 'admin'`). Includes bcrypt `passwordHash`, privacy toggles (`showProfilePublicly`, `allowDirectContact`), `ownerVerified`, `isActive`, `deletionRequested`, and password reset tokens.
2. **`Listing`**: Stores accommodation listings (`ownerId` ObjectId ref -> `User`), rent/deposit in INR, approximate location (`city`, `locality`, `nearbyLandmarks`, `collegeArea`, `workplaceArea`, `approxLat`, `approxLng`), `roomType` (`private` | `shared` | `pg`), `furnishing`, `tenantSuitability`, `availableBeds`, `totalOccupancy`, `facilities`, `availabilityStatus` (`available` | `paused` | `unavailable`), `moderationStatus` (`pending` | `approved` | `rejected` | `hidden`), `showContactDetails`, and `viewsCount`.
3. **`ListingPhoto`**: Multiple photographs per listing (`listingId` ObjectId ref -> `Listing`), `isCover`, `sortOrder`.
4. **`Favourite`**: Unique compound index `(userId, listingId)` linking seekers to saved rooms.
5. **`Conversation`**: Private 1-to-1 enquiry threads per unique `(listingId, seekerId)` with `ownerId`, block flags (`isBlockedByOwner`, `isBlockedBySeeker`), and `lastMessageAt`.
6. **`Message`**: Messages inside a conversation (`conversationId` ref), `senderId`, `body`, `isRead`, `createdAt`.
7. **`Report`**: User-submitted moderation reports targeting either `'listing'` or `'user'`, with `reason`, `details`, `status` (`open` | `in_review` | `resolved` | `dismissed`), `resolutionNote`, and `reviewedBy`.
8. **`VerificationRequest`**: Owner verification submissions storing `documentType`, private filename in `server/private_uploads/verifications/`, `status` (`pending` | `approved` | `rejected`), and `reviewNote`.
9. **`AuditLog`**: Chronological trail of admin moderation, verification, and account-status actions (`actorId`, `action`, `targetType`, `targetId`, `reason`).
10. **`ContactSubmission`**: Public support enquiries submitted from `/contact`.

---

## 2. REST API Endpoints (`/api/*`)

### Health & Meta
- `GET /api/health` — API status and feature configuration flags.
- `GET /api/listings/meta` — Live available room count, cities, localities, colleges, and workplaces.

### Authentication & Profile (`/api/auth`)
- `POST /api/auth/register` — Register as `seeker` (student/professional) or `owner` (rate-limited).
- `POST /api/auth/login` — Authenticate and receive JWT Bearer token (rate-limited).
- `POST /api/auth/forgot-password` — Generate temporary password reset token.
- `POST /api/auth/reset-password` — Reset password using valid token.
- `GET /api/auth/me` — Fetch current authenticated user profile.
- `PATCH /api/auth/profile` — Update profile fields & privacy defaults.
- `POST /api/auth/request-deletion` / `POST /api/auth/cancel-deletion` — Manage account deletion request.

### Listings & Photos (`/api/listings`)
- `GET /api/listings` — Public search, filters (`q`, `city`, `collegeArea`, `workplaceArea`, `minRent`, `maxRent`, `roomType`, `furnishing`, `tenantSuitability`, `facilities`, `availability`, `sort`), and live `availableCount`.
- `GET /api/listings/:id` — Public listing details + similar listings (enforces privacy defaults and hides unapproved listings from public).
- `GET /api/listings/owner/mine` — Owner-only listings & aggregated view/save/enquiry statistics.
- `POST /api/listings` — Owner-only create listing.
- `PATCH /api/listings/:id` — Owner-only update own listing.
- `PATCH /api/listings/:id/status` — Owner-only toggle `available` / `paused` / `unavailable`.
- `DELETE /api/listings/:id` — Owner-only delete own listing.
- `POST /api/listings/:id/photos` — Owner-only validated multi-image upload (JPG/PNG/WebP <= 5 MB).
- `PATCH /api/listings/:id/photos/:photoId/cover` & `DELETE /api/listings/:id/photos/:photoId` — Manage photos.

### Favourites (`/api/favourites`)
- `GET /api/favourites`, `POST /api/favourites/:listingId`, `DELETE /api/favourites/:listingId` — Authenticated saved rooms CRUD.

### Enquiries & Private Messaging (`/api/enquiries`)
- `GET /api/enquiries/conversations` — Authenticated user's inbox threads with unread counts.
- `GET /api/enquiries/conversations/:id` — Participant-only thread messages (marks incoming messages read).
- `POST /api/enquiries/conversations` — Start enquiry on a listing (rate-limited).
- `POST /api/enquiries/conversations/:id/messages` — Send reply in thread (rate-limited, checks block flags).
- `PATCH /api/enquiries/conversations/:id/block` — Block/unblock conversation.

### Reports & Verification
- `POST /api/reports` — Authenticated report submission for a listing or user (rate-limited).
- `GET /api/verification/my-status` & `POST /api/verification/request` — Owner verification document upload (private storage).

### Administration (`/api/admin`, Admin role required)
- `GET /api/admin/stats` — Platform moderation & account counts.
- `GET /api/admin/listings` & `PATCH /api/admin/listings/:id/moderate` — Review, approve, reject, hide, restore listings with reason.
- `GET /api/admin/reports` & `PATCH /api/admin/reports/:id` — Triage and resolve user reports.
- `GET /api/admin/users` & `PATCH /api/admin/users/:id` — Manage user account activation/verification.
- `GET /api/admin/verifications`, `GET /api/admin/verifications/:id/document`, `PATCH /api/admin/verifications/:id` — Private document inspection & verification review.
- `GET /api/admin/audit-logs` — View moderation audit trail.

### AI Assistant & Contact
- `GET /api/ai/status` & `POST /api/ai/assist` — Database-grounded natural-language room discovery & rent split assistant.
- `POST /api/contact` — Store public support submission.

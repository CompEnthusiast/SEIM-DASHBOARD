# AI-SIEM API Documentation

## Base URL
```
Development: http://localhost:5000/api
Production: https://api.ai-siem.example.com/api
```

## Authentication

All protected endpoints require a Bearer token in the Authorization header:
```
Authorization: Bearer <access_token>
```

### Token Refresh
Access tokens expire in 1 hour (3600s). Use the refresh token to obtain a new access token.

---

## Authentication Endpoints

### POST /api/auth/login
Authenticate a user and obtain access/refresh tokens.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "remember_me": false
}
```

**Response (200):**
```json
{
  "user": {
    "id": 1,
    "email": "user@example.com",
    "full_name": "John Doe",
    "phone": "+15551234567",
    "profile_image_url": "/api/profile/avatar/abc123.png",
    "status": "active",
    "organisation_id": 1,
    "organisation_name": "Acme Corp",
    "organisation_logo": "https://example.com/logo.png",
    "roles": ["org_admin"],
    "created_at": "2024-01-15T10:30:00",
    "updated_at": "2024-01-15T10:30:00",
    "last_login": "2024-01-20T08:15:00"
  },
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Errors:**
- 400: Invalid email format
- 401: Invalid credentials
- 403: Account not active

---

### POST /api/auth/logout
Logout the current user (client-side token removal).

**Response (200):**
```json
{ "message": "Logged out successfully" }
```

---

### GET /api/auth/me
Get current authenticated user information.

**Response (200):**
```json
{
  "user": { ... }
}
```

---

### POST /api/auth/refresh
Refresh access token using refresh token.

**Headers:**
```
Authorization: Bearer <refresh_token>
```

**Response (200):**
```json
{ "access_token": "eyJhbGciOiJIUzI1NiIs..." }
```

---

### POST /api/auth/change-password
Change the current user's password.

**Request:**
```json
{
  "current_password": "SecurePass123!",
  "new_password": "NewSecurePass123!",
  "confirm_password": "NewSecurePass123!"
}
```

**Response (200):**
```json
{ "message": "Password changed successfully" }
```

**Errors:**
- 400: Validation errors
- 401: Current password incorrect

---

## Profile Endpoints

### GET /api/profile
Get current user's profile.

**Response (200):**
```json
{
  "user": { ... }
}
```

---

### PATCH /api/profile
Update current user's profile (name, phone only).

**Request:**
```json
{
  "full_name": "Jane Doe",
  "phone": "+15559876543"
}
```

**Response (200):**
```json
{
  "user": { ... },
  "message": "Profile updated successfully"
}
```

---

### POST /api/profile/avatar
Upload profile avatar (multipart/form-data).

**Request:**
- Form field: `avatar` (file)
- Max size: 5MB
- Allowed types: PNG, JPG, JPEG, GIF, WebP

**Response (200):**
```json
{
  "user": { ... },
  "message": "Avatar uploaded successfully"
}
```

---

### DELETE /api/profile/avatar
Remove current user's avatar.

**Response (200):**
```json
{
  "user": { ... },
  "message": "Avatar removed successfully"
}
```

---

## Organisation Endpoints

### GET /api/organisations/current
Get current user's organisation with stats.

**Response (200):**
```json
{
  "organisation": {
    "id": 1,
    "name": "Acme Corp",
    "logo_url": "https://example.com/logo.png",
    "status": "active",
    "created_at": "2024-01-15T10:30:00",
    "updated_at": "2024-01-15T10:30:00"
  },
  "stats": {
    "total_users": 25,
    "active_users": 23,
    "role_distribution": {
      "org_admin": 2,
      "security_analyst": 8,
      "soc_viewer": 15
    }
  }
}
```

---

### GET /api/organisations
List all organisations (SUPER_ADMIN only).

**Query Parameters:**
- `page` (default: 1)
- `per_page` (default: 20, max: 100)
- `status` (active|suspended|pending)
- `search` (name search)

**Response (200):**
```json
{
  "organisations": [...],
  "pagination": {
    "page": 1,
    "per_page": 20,
    "total": 50,
    "pages": 3
  }
}
```

---

### POST /api/organisations
Create new organisation with initial ORG_ADMIN (SUPER_ADMIN only).

**Request:**
```json
{
  "name": "New Organisation",
  "logo_url": "https://example.com/logo.png",
  "admin_email": "admin@neworg.com",
  "admin_name": "Admin User",
  "admin_password": "SecurePass123!"
}
```

**Response (201):**
```json
{
  "organisation": { ... },
  "admin": { ... },
  "message": "Organisation created successfully"
}
```

---

### PATCH /api/organisations/:id
Update organisation (SUPER_ADMIN only).

**Request:**
```json
{
  "name": "Updated Name",
  "logo_url": "https://example.com/new-logo.png"
}
```

**Response (200):**
```json
{
  "organisation": { ... },
  "message": "Organisation updated successfully"
}
```

---

### PATCH /api/organisations/:id/status
Update organisation status (SUPER_ADMIN only).

**Request:**
```json
{
  "status": "suspended"
}
```

**Response (200):**
```json
{
  "organisation": { ... },
  "message": "Organisation status updated"
}
```

---

### GET /api/organisations/:id/users
Get users in an organisation.

**Response (200):**
```json
{
  "users": [...],
  "pagination": { ... },
  "organisation": { ... }
}
```

---

## User Endpoints

### GET /api/users
List users in current user's organisation (ORG_ADMIN+).

**Query Parameters:**
- `page`, `per_page`, `role`, `status`, `search`

**Response (200):**
```json
{
  "users": [...],
  "pagination": { ... }
}
```

---

### POST /api/users
Create/invite user (ORG_ADMIN+).

**Request:**
```json
{
  "email": "newuser@example.com",
  "full_name": "New User",
  "phone": "+15551234567",
  "role": "security_analyst",
  "send_invite": true
}
```

**Response (201):**
```json
{
  "user": { ... },
  "message": "User created successfully. Invitation sent with temporary password.",
  "temp_password": "A1b2C3d4!"  // Only if send_invite=true
}
```

---

### GET /api/users/:id
Get user details (ORG_ADMIN+ or self).

**Response (200):**
```json
{ "user": { ... } }
```

---

### PATCH /api/users/:id
Update user (ORG_ADMIN+).

**Request:**
```json
{
  "full_name": "Updated Name",
  "phone": "+15559876543",
  "role": "security_analyst",
  "status": "active"
}
```

**Response (200):**
```json
{
  "user": { ... },
  "message": "User updated successfully"
}
```

**Rules:**
- Users cannot change their own role or status
- ORG_ADMIN cannot assign SUPER_ADMIN role
- Can only assign roles permitted by current user's role

---

### PATCH /api/users/:id/status
Update user status (ORG_ADMIN+).

**Request:**
```json
{ "status": "suspended" }
```

**Response (200):**
```json
{
  "user": { ... },
  "message": "User status updated"
}
```

---

### POST /api/users/:id/reset-password
Reset user password (ORG_ADMIN+).

**Response (200):**
```json
{
  "message": "Password reset successfully",
  "temp_password": "X9y8Z7w6!"
}
```

---

### GET /api/users/roles
Get roles available for assignment by current user.

**Response (200):**
```json
{
  "roles": [
    { "id": 1, "name": "org_admin", "description": "..." },
    { "id": 2, "name": "security_analyst", "description": "..." },
    { "id": 3, "name": "soc_viewer", "description": "..." }
  ]
}
```

---

## Dashboard Endpoints

### GET /api/dashboard/stats
Get dashboard statistics for current user.

**Response (200):**
```json
{
  "user": {
    "id": 1,
    "name": "John Doe",
    "role": "org_admin",
    "organisation_id": 1
  },
  "platform": {
    "total_organisations": 10,
    "active_organisations": 8
  }
}
```

---

### GET /api/dashboard/alerts
Get alerts (SOC_VIEWER+).

**Response (200):**
```json
{ "alerts": [], "message": "Alerts endpoint - to be implemented with MongoDB" }
```

---

### GET /api/dashboard/incidents
Get incidents (SOC_VIEWER+).

**Response (200):**
```json
{ "incidents": [], "message": "Incidents endpoint - to be implemented with MongoDB" }
```

---

## Error Responses

All errors follow this format:
```json
{
  "error": "Human readable error message"
}
```

Common HTTP status codes:
- 400: Bad Request (validation errors)
- 401: Unauthorized (invalid/expired token)
- 403: Forbidden (insufficient permissions)
- 404: Not Found
- 409: Conflict (duplicate resource)
- 500: Internal Server Error

---

## Rate Limits

- Auth endpoints: 10 requests/minute
- API endpoints: 200 requests/minute
- File uploads: 20 requests/minute

---

## Role Permissions Matrix

| Endpoint | SUPER_ADMIN | ORG_ADMIN | SECURITY_ANALYST | SOC_VIEWER |
|----------|-------------|-----------|------------------|------------|
| /api/auth/* | ✓ | ✓ | ✓ | ✓ |
| /api/profile/* | ✓ | ✓ | ✓ | ✓ |
| /api/organisations (list) | ✓ | ✗ | ✗ | ✗ |
| /api/organisations (create) | ✓ | ✗ | ✗ | ✗ |
| /api/organisations/:id (update) | ✓ | ✗ | ✗ | ✗ |
| /api/organisations/:id/status | ✓ | ✗ | ✗ | ✗ |
| /api/organisations/:id/users | ✓ | ✓ (own org) | ✗ | ✗ |
| /api/users (list) | ✓ | ✓ (own org) | ✗ | ✗ |
| /api/users (create) | ✓ | ✓ (own org) | ✗ | ✗ |
| /api/users/:id (update) | ✓ | ✓ (own org) | ✗ | ✗ |
| /api/users/:id/status | ✓ | ✓ (own org) | ✗ | ✗ |
| /api/users/:id/reset-password | ✓ | ✓ (own org) | ✗ | ✗ |
| /api/dashboard/alerts | ✓ | ✓ | ✓ | ✓ |
| /api/dashboard/incidents | ✓ | ✓ | ✓ | ✓ |

---

## Data Models

### User
```json
{
  "id": 1,
  "email": "user@example.com",
  "full_name": "John Doe",
  "phone": "+15551234567",
  "profile_image_url": "/api/profile/avatar/abc123.png",
  "status": "active",
  "organisation_id": 1,
  "organisation_name": "Acme Corp",
  "organisation_logo": "https://example.com/logo.png",
  "roles": ["org_admin"],
  "created_at": "2024-01-15T10:30:00",
  "updated_at": "2024-01-15T10:30:00",
  "last_login": "2024-01-20T08:15:00"
}
```

### Organisation
```json
{
  "id": 1,
  "name": "Acme Corp",
  "logo_url": "https://example.com/logo.png",
  "status": "active",
  "created_at": "2024-01-15T10:30:00",
  "updated_at": "2024-01-15T10:30:00"
}
```

### Role
```json
{
  "id": 1,
  "name": "org_admin",
  "description": "Organisation administrator",
  "created_at": "2024-01-15T10:30:00"
}
```
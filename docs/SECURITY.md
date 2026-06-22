# StoryPilot AI — Security Documentation

## Authentication

### NextAuth.js Configuration
- **Strategy**: JWT sessions (30-day expiry)
- **Providers**: Credentials (bcrypt hashed passwords) + Google OAuth
- **Session**: Server-side JWT validation on every protected route
- **Middleware**: Route-level protection via `withAuth` middleware

### Password Security
- bcrypt with cost factor 12
- Minimum 8 character requirement
- Passwords never stored in plain text
- Password hash excluded from all API responses

## Authorization

### Role-Based Access Control (RBAC)
| Role | Permissions |
|------|------------|
| CREATOR | Own content, channels, workflows, analytics |
| ADMIN | All creator permissions + user management |
| SUPER_ADMIN | Full system access including admin panel |

### Resource Ownership
- All API routes validate `userId` ownership before mutations
- Channel tokens scoped to owning user
- Admin routes require ADMIN or SUPER_ADMIN role

## API Security

### Rate Limiting
- Redis-backed sliding window rate limiter
- Default: 100 requests per minute per IP
- Configurable via `RATE_LIMIT_MAX` and `RATE_LIMIT_WINDOW_MS`
- Returns 429 Too Many Requests when exceeded

### Input Validation
- All API inputs validated with Zod schemas
- Type-safe parsing with detailed error responses
- SQL injection prevented via Prisma parameterized queries
- XSS prevented via React's default escaping + Content Security Policy

### CSRF Protection
- NextAuth built-in CSRF token validation
- SameSite cookie attributes
- State parameter validation on OAuth callbacks

## OAuth Security

### YouTube Integration
- OAuth 2.0 with offline access (refresh tokens)
- Scopes limited to: upload, readonly, force-ssl
- Tokens stored encrypted in PostgreSQL
- Automatic token refresh before expiry
- Disconnect revokes stored tokens

### TikTok Integration
- OAuth 2.0 with minimal scopes
- Token expiry tracking with refresh
- Secure callback validation with state parameter

## Content Safety

### Approval Gate
- **Critical**: No content publishes without explicit user approval
- Story status must be `APPROVED` before publish worker executes
- Publish worker validates status before any platform upload
- Scheduled publishes still require prior approval

### Audit Trail
- All user actions logged to `AuditLog` table
- Login events tracked with timestamp
- Content approval/rejection logged with user ID
- IP address and user agent captured where available

## File Upload Security

### MinIO Storage
- Private bucket by default
- Pre-signed URLs for temporary access
- File type validation on upload
- Storage keys include user/story scoping

## Infrastructure Security

### Docker
- Non-root user in production containers (nextjs:1001)
- Multi-stage builds exclude dev dependencies
- Secrets via environment variables only
- `.env` excluded from git

### Database
- Connection string via environment variable
- Prisma prevents raw SQL injection
- Row-level ownership checks in application layer
- Regular backups recommended (see backup strategy)

### Redis
- Internal network only in Docker Compose
- No public port exposure in production
- Memory limits configured (256MB with LRU eviction)

## Backup Strategy

### Database
```bash
# Daily automated backup
pg_dump -U storypilot storypilot > backup_$(date +%Y%m%d).sql

# Restore
psql -U storypilot storypilot < backup_20240101.sql
```

### Object Storage
```bash
# MinIO mirror backup
mc mirror storypilot/storypilot-assets /backup/assets/
```

### Recommended Schedule
- PostgreSQL: Daily full backup + WAL archiving
- MinIO: Daily incremental mirror
- Redis: AOF persistence (configured in docker-compose)
- Retention: 30 days daily, 12 months monthly

## Security Checklist for Production

- [ ] Change all default passwords in `.env`
- [ ] Generate secure `NEXTAUTH_SECRET` (32+ chars)
- [ ] Enable HTTPS/TLS termination (nginx/Caddy/Cloudflare)
- [ ] Restrict database port to internal network
- [ ] Configure MinIO with TLS
- [ ] Set up firewall rules (only 443 public)
- [ ] Enable Grafana authentication
- [ ] Configure log aggregation and alerting
- [ ] Set up automated security updates for Docker images
- [ ] Review and restrict OAuth scopes
- [ ] Enable PostgreSQL SSL connections
- [ ] Implement IP allowlisting for admin panel

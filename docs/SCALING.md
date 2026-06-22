# StoryPilot AI — Scaling Strategy

## Target: 100,000+ Creators

## Current Architecture Capacity

| Component | Single Instance | Bottleneck |
|-----------|----------------|------------|
| Next.js App | ~1,000 concurrent users | CPU for SSR |
| PostgreSQL | ~10,000 queries/sec | Write-heavy analytics |
| Redis | ~100,000 ops/sec | Memory for queue state |
| BullMQ Workers | ~50 jobs/min (video) | FFmpeg CPU |
| Ollama | ~2 stories/min | GPU memory |
| MinIO | ~1GB/s throughput | Disk I/O |

## Horizontal Scaling Plan

### Phase 1: 0–1,000 Creators (Current)
```
Single Docker Compose stack
1 app instance, 1 worker, 1 of each service
```

### Phase 2: 1,000–10,000 Creators
```
┌─────────────┐     ┌─────────────┐
│  App (x2)   │     │  App (x2)   │
└──────┬──────┘     └──────┬──────┘
       │    Load Balancer   │
       └────────┬───────────┘
                │
    ┌───────────┼───────────┐
    │           │           │
┌───▼───┐  ┌───▼───┐  ┌───▼────┐
│Worker │  │Worker │  │Worker  │
│ (x3)  │  │ (x3)  │  │ (x3)   │
└───────┘  └───────┘  └────────┘
```

**Changes:**
- Add nginx/Traefik load balancer
- Scale app replicas behind LB
- Scale worker replicas (especially video-render)
- PostgreSQL read replicas for analytics queries
- Redis Sentinel for HA

### Phase 3: 10,000–100,000 Creators
```
                    ┌──────────────┐
                    │   CDN Edge   │
                    └──────┬───────┘
                           │
                    ┌──────▼───────┐
                    │  API Gateway │
                    │  (Kong/APISIX)│
                    └──────┬───────┘
                           │
              ┌────────────┼────────────┐
              │            │            │
        ┌─────▼─────┐ ┌───▼───┐ ┌─────▼─────┐
        │ App Pool  │ │ App   │ │ App Pool  │
        │ (Region A)│ │ Pool B│ │ (Region C)│
        └─────┬─────┘ └───┬───┘ └─────┬─────┘
              │            │            │
        ┌─────▼────────────▼────────────▼─────┐
        │         Managed PostgreSQL           │
        │    (Primary + 3 Read Replicas)       │
        └─────────────────────────────────────┘
```

**Changes:**
- Kubernetes orchestration (EKS/GKE/AKS)
- Managed PostgreSQL (RDS/Cloud SQL) with read replicas
- Managed Redis (ElastiCache/Memorystore)
- S3/Cloud Storage replacing MinIO
- Dedicated GPU nodes for Ollama/SD inference
- Separate worker pools per queue type
- CDN for static assets and rendered videos

## Component-Specific Scaling

### Database (PostgreSQL)
1. **Indexing**: All high-query columns indexed (done in schema)
2. **Partitioning**: Partition `analytics_snapshots` by month
3. **Read Replicas**: Route analytics queries to replicas
4. **Connection Pooling**: PgBouncer between app and database
5. **Archival**: Move old analytics to cold storage after 1 year

```sql
-- Monthly partition example
CREATE TABLE analytics_snapshots_2024_01 
  PARTITION OF analytics_snapshots
  FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
```

### Queue System (Redis + BullMQ)
1. **Separate Redis instances** per queue priority
2. **Dedicated worker pools**:
   - `video-render`: GPU-enabled nodes, concurrency 1
   - `story-generation`: CPU nodes, concurrency 5
   - `publish`: IO-bound, concurrency 10
3. **Priority queues**: Premium users get higher priority
4. **Dead letter queues**: Failed jobs after max retries

### AI Services
1. **Ollama cluster**: Multiple instances with model sharding
2. **Model caching**: Keep frequently used models in GPU memory
3. **Batch inference**: Queue story requests for batch processing
4. **Fallback chain**: Llama 3 → Mistral → Gemma
5. **Rate limiting**: Per-user generation limits by plan tier

### Media Storage (MinIO → S3)
1. **CDN integration**: CloudFront/Cloudflare in front of storage
2. **Lifecycle policies**: Move old videos to Glacier after 90 days
3. **Multi-region**: Replicate to closest region to user
4. **Pre-processing**: Generate multiple quality levels

### Video Rendering
1. **Dedicated render farm**: Separate GPU cluster for FFmpeg
2. **Render queue prioritization**: Premium users first
3. **Template caching**: Cache common scene compositions
4. **Progressive rendering**: Preview quality first, HD on demand

## Performance Optimizations

### Frontend
- React Query caching (60s stale time)
- Lazy loading for dashboard pages
- Image optimization via Next.js Image component
- Skeleton loaders for perceived performance
- Virtual scrolling for long lists

### Backend
- Redis caching for dashboard stats (5min TTL)
- Trend data cached for 1 hour
- Analytics aggregated daily (not real-time queries)
- Database query optimization via Prisma select
- Background job batching for analytics sync

### Caching Strategy
| Data | TTL | Invalidation |
|------|-----|-------------|
| Dashboard stats | 5 min | On story status change |
| Trends | 1 hour | On manual refresh |
| Analytics charts | 15 min | On analytics sync |
| User settings | 30 min | On settings update |
| Channel info | 10 min | On channel connect/disconnect |

## Cost Optimization

### Free/OSS Stack (Current)
- All AI models self-hosted (Ollama, SD, Coqui)
- MinIO instead of S3
- Self-managed PostgreSQL and Redis
- Estimated cost: ~$200-500/month for 1,000 users on VPS

### Hybrid Scaling
- Self-hosted AI for generation (cost control)
- Managed database for reliability
- CDN for media delivery
- Estimated cost: ~$2,000-5,000/month for 10,000 users

### Full Managed
- Managed AI APIs for peak demand overflow
- Multi-region deployment
- Enterprise SLA
- Estimated cost: ~$20,000-50,000/month for 100,000 users

## Monitoring & Alerting

### Key Metrics to Watch
- API response time (p50, p95, p99)
- Queue depth and processing time
- Database connection pool utilization
- Redis memory usage
- Worker failure rate
- AI service latency
- Storage usage growth rate

### Alert Thresholds
| Metric | Warning | Critical |
|--------|---------|----------|
| API p95 latency | > 500ms | > 2s |
| Queue depth | > 100 | > 500 |
| Worker failure rate | > 5% | > 20% |
| DB connections | > 80% | > 95% |
| Redis memory | > 70% | > 90% |
| Disk usage | > 70% | > 85% |

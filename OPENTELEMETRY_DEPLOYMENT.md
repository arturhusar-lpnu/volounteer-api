# OpenTelemetry Deployment & Monitoring Guide

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     Client Applications                          │
│              (Web App, Mobile, Third-party APIs)                │
└────────────────────────────────┬────────────────────────────────┘
                                 │ HTTP Requests
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│                         API Gateway                              │
│  (Port 3000, HTTP, TracingInterceptor enabled)                  │
│  - Routes requests to microservices                              │
│  - Traces all incoming HTTP requests                             │
│  - Propagates trace context downstream                           │
└─────────┬──────────────┬──────────────┬─────────────────────────┘
          │ TCP          │ TCP          │ TCP
          ▼              ▼              ▼
    ┌────────────┐ ┌────────────┐ ┌────────────┐
    │Auth Service│ │Users Serv. │ │Projects S. │
    │ (3001)     │ │ (3002)     │ │ (3003)     │
    │ TCP Micro  │ │ TCP Micro  │ │ TCP Micro  │
    └─────┬──────┘ └─────┬──────┘ └─────┬──────┘
          │              │              │
          └──────────────┬──────────────┘
                         │
          All Services emit Traces to:
                         │
                         ▼
       ┌──────────────────────────────┐
       │   Jaeger Collector           │
       │   (Port 4318 - OTLP HTTP)    │
       │   - Receives trace spans     │
       │   - Aggregates span data     │
       │   - Stores in local memory   │
       └──────────────┬───────────────┘
                      │
                      ▼
       ┌──────────────────────────────┐
       │   Jaeger Backend             │
       │   - Query engine             │
       │   - Trace storage            │
       │   - Service dependency map   │
       └──────────────┬───────────────┘
                      │
                      ▼
       ┌──────────────────────────────┐
       │   Jaeger UI                  │
       │   (Port 16686)               │
       │   - View & analyze traces    │
       │   - Search by service/op     │
       │   - Error tracking           │
       │   - Latency analysis         │
       └──────────────────────────────┘


    Supporting Services:

    ┌────────────┐  ┌────────────┐  ┌────────────┐
    │ PostgreSQL │  │   Redis    │  │ RabbitMQ   │
    │ (if used)  │  │ (Caching)  │  │ (RMQ apps) │
    │ Port 5432  │  │ Port 6379  │  │ Auto-trace │
    │ Port 5433  │  │            │  │            │
    │            │  │            │  │            │
    │ All DB ops │  │ Auto-trace │  │ Tracing    │
    │ Auto-trace │  │ of Redis   │  │ of MQ ops  │
    └────────────┘  └────────────┘  └────────────┘
```

## Trace Flow Example

### Scenario: User Login Request

```
1. Client Request
   ├─> POST /api/auth/login
   │   └─> Trace ID: abc123xyz (created by API Gateway)

2. API Gateway (api-gateway-service)
   ├─> Span: HTTP POST /api/auth/login
   │   └─> Calls Auth Service (TCP)
   │       └─> Trace Context: abc123xyz (propagated)

3. Auth Service (auth-service)
   ├─> Span: handleLogin (message pattern)
   │   ├─> Validates credentials
   │   └─> Calls Users Service (TCP)
   │       └─> Trace Context: abc123xyz (propagated)

4. Users Service (users-service)
   ├─> Span: findUserByEmail (message pattern)
   │   ├─> DB Query: SELECT * FROM users WHERE email = ?
   │   │   └─> Auto-traced by PostgreSQL instrumentation
   │   └─> Returns user data

5. Response Flow (Auto-traced)
   ├─> Users Service → Auth Service (trace context maintained)
   │   └─> Span: handleLogin ends
   ├─> Auth Service → API Gateway (trace context maintained)
   │   └─> Span: HTTP POST /api/auth/login ends
   └─> API Gateway → Client
       └─> Response: 200 OK with JWT token

6. Trace Exported to Jaeger
   └─> Single Trace (ID: abc123xyz) contains all spans:
       ├─> HTTP POST /api/auth/login (10ms)
       │   └─> Auth Service handleLogin (8ms)
       │       └─> Users Service findUserByEmail (5ms)
       │           └─> PostgreSQL query (3ms)
       └─> Total latency: 10ms across 3 services
```

## Jaeger UI Navigation

### View Services and Dependencies

1. Open http://localhost:16686
2. Click "Services" dropdown
3. Select "api-gateway"
4. Click "Service Graph" to see all connected services

### Find Slow Requests

1. Select service (e.g., "projects-service")
2. Set "Limit Results" to show more traces
3. Sort by "Duration" (slowest first)
4. Click trace to see detailed spans

### Debug Errors

1. Select service
2. Click "Find Traces" → Add filter: "Status = error"
3. Click trace to see error details
4. View stack trace in span logs

### Analyze Latency

1. Select service
2. Scroll down to see average latency
3. Open trace to see breakdown by operation
4. Identify bottleneck spans

## Monitoring Best Practices

### 1. Service Dependencies

- Monitor inter-service latency
- Alert if any service takes > 5s
- Track error rates between services

### 2. Error Tracking

- Set alerts for error_rate > 1%
- Review error spans daily
- Fix recurring errors

### 3. Performance Monitoring

- P95/P99 latency for critical paths
- Database query performance
- Message queue latency

### 4. Trace Sampling Strategy

```
Development:
  OTEL_TRACES_SAMPLER_ARG=1.0  # Trace 100%

Staging:
  OTEL_TRACES_SAMPLER_ARG=0.5  # Trace 50%

Production:
  OTEL_TRACES_SAMPLER_ARG=0.1  # Trace 10%
```

## Alert Configuration Examples

### Create Alert: High Error Rate

```
Alert: Auth Service Errors
Condition: error_rate > 5% in last 5 minutes
Action: Send email to team
```

### Create Alert: High Latency

```
Alert: Slow Database Queries
Condition: DB query P95 latency > 1000ms
Action: Notify on-call engineer
```

### Create Alert: Service Down

```
Alert: Service Unavailable
Condition: no traces from service for 1 minute
Action: Page engineer
```

## Performance Optimization

### Reducing Overhead

#### 1. Sampling

```typescript
// Instead of 100%, use 10%
const sampler = new TraceIdRatioBasedSampler(0.1);
```

#### 2. Attribute Limits

```typescript
span.setAttributes({
  'user.id': userId, // Keep important attributes
  'request.body': fullBody, // Skip large objects
});
```

#### 3. Batch Export

```typescript
// Default: batches spans, reduces network overhead
// No configuration needed
```

### Memory Management

#### Docker Compose Resource Limits

```yaml
jaeger:
  deploy:
    resources:
      limits:
        cpus: '1'
        memory: 1G
      reservations:
        cpus: '0.5'
        memory: 512M
```

#### Trace Retention

Configure Jaeger (default 72 hours):

```bash
COLLECTOR_OTLP_STORAGE_LIFETIME=72h
```

## Troubleshooting

### Scenario 1: Traces Not Appearing in Jaeger

**Symptoms:**

- Jaeger UI shows no services
- Services are running but no trace data

**Solutions:**

```bash
# Check if Jaeger is running
docker-compose ps | grep jaeger

# Check Jaeger logs
docker-compose logs jaeger

# Verify network connectivity
docker-compose exec api-gateway ping jaeger

# Check exporter configuration
docker-compose logs api-gateway | grep OTEL
```

### Scenario 2: High Memory Usage

**Symptoms:**

- Docker containers using > 500MB RAM
- Jaeger slow to respond

**Solutions:**

```yaml
# Reduce sampling in docker-compose.yml
environment:
  OTEL_TRACES_SAMPLER_ARG: '0.1' # Sample 10%

# Add resource limits
deploy:
  resources:
    limits:
      memory: 512M
```

### Scenario 3: Missing Database Spans

**Symptoms:**

- See HTTP spans but no database query spans
- Can't identify slow queries

**Solutions:**

- Ensure `@opentelemetry/auto-instrumentations-node` is installed
- Restart containers: `docker-compose restart`
- Check logs for instrumentation errors

### Scenario 4: Trace Context Not Propagating

**Symptoms:**

- Each service shows separate traces
- Can't follow request across services

**Solutions:**

```typescript
// Ensure tracer is initialized early in main.ts
initializeTracer('service-name');

// For HTTP services, register interceptor
app.useGlobalInterceptors(new TracingInterceptor());
```

## Advanced Topics

### Custom Instrumentation

Add tracing to specific operations:

```typescript
const tracer = getTracer('my-service');
const span = tracer.startSpan('database.query', {
  attributes: {
    'db.name': 'users',
    'db.operation': 'select',
  },
});
try {
  // Execute query
} finally {
  span.end();
}
```

### Metrics Export (Future)

Extend to export metrics alongside traces:

```typescript
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics-node';
// ... configuration
```

### Log Correlation

Link logs to traces for unified debugging:

```typescript
const trace = getActiveSpan();
logger.log('User created', { traceId: trace.spanContext().traceId });
```

## Deployment Checklist

- [ ] Docker Compose includes Jaeger service
- [ ] All services initialize tracer in main.ts
- [ ] API Gateway has TracingInterceptor registered
- [ ] OTEL_EXPORTER_OTLP_ENDPOINT env var set
- [ ] Jaeger UI accessible at localhost:16686
- [ ] Sample traces appearing in Jaeger
- [ ] Production sampling rate configured (< 100%)
- [ ] Resource limits set for containers
- [ ] Monitoring and alerts configured
- [ ] Team trained on Jaeger UI usage

## References

- [OpenTelemetry Node.js Documentation](https://opentelemetry.io/docs/instrumentation/node/)
- [Jaeger Getting Started](https://www.jaegertracing.io/docs/getting-started/)
- [OTEL Specification](https://opentelemetry.io/docs/reference/specification/)
- [Best Practices](https://opentelemetry.io/docs/concepts/observability-primer/)

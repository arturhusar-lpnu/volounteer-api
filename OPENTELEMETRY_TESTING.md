# API Testing & Tracing Guide

## Accessing the Services

### Services Running Locally

```
API Gateway: http://localhost:3000
  - Main entry point for all HTTP requests
  - Traces: All requests automatically traced

Auth Service: localhost:3001 (TCP microservice)
  - Direct TCP communication via API Gateway
  - Traces: Automatically traced via instrumentation

Users Service: localhost:3002 (TCP microservice)
  - Accessed via API Gateway
  - Traces: Database queries and service calls traced

Projects Service: localhost:3003 (TCP microservice)
  - Accessed via API Gateway
  - Traces: Service communications traced

Jaeger UI: http://localhost:16686
  - View and analyze all traces
```

## Common API Endpoints for Testing

### Authentication

```bash
# Login (generates trace)
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password"}'

# Response: JWT token with trace in Jaeger
```

**Trace Flow:**

1. API Gateway receives HTTP POST request
2. API Gateway creates span: `HTTP POST /api/auth/login`
3. API Gateway calls Auth Service (TCP)
4. Auth Service creates span: `handleLogin`
5. Auth Service calls Users Service (TCP)
6. Users Service creates span: `findUserByEmail`
7. Users Service queries database (auto-traced)
8. All spans propagate trace ID throughout

### Users

```bash
# Get all users (generates trace)
curl http://localhost:3000/api/users

# Create user (generates trace)
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"email":"newuser@example.com","name":"New User"}'

# Get user by ID (generates trace)
curl http://localhost:3000/api/users/1

# Update user (generates trace)
curl -X PUT http://localhost:3000/api/users/1 \
  -H "Content-Type: application/json" \
  -d '{"name":"Updated Name"}'

# Delete user (generates trace)
curl -X DELETE http://localhost:3000/api/users/1
```

### Projects

```bash
# Get all projects (generates trace)
curl http://localhost:3000/api/projects

# Create project (generates trace)
curl -X POST http://localhost:3000/api/projects \
  -H "Content-Type: application/json" \
  -d '{"title":"My Project","description":"Description"}'

# Get project by ID (generates trace)
curl http://localhost:3000/api/projects/1

# Update project (generates trace)
curl -X PUT http://localhost:3000/api/projects/1 \
  -H "Content-Type: application/json" \
  -d '{"title":"Updated Title"}'

# Delete project (generates trace)
curl -X DELETE http://localhost:3000/api/projects/1
```

## Viewing Traces in Jaeger

### Step 1: Generate Traffic

Run multiple API requests:

```bash
# Script to generate traces
for i in {1..10}; do
  curl http://localhost:3000/api/users
  sleep 1
done
```

### Step 2: Open Jaeger UI

Visit: http://localhost:16686

### Step 3: View Services

1. **Services Dropdown**: Shows all services that generated traces
   - api-gateway
   - auth-service
   - users-service
   - projects-service

2. **Service Graph**: Visualize service dependencies
   - Shows which services communicate
   - Displays latency between services

### Step 4: Search and Filter

```
Find slow requests:
Service: api-gateway
Operation: POST /api/auth/login
Min Duration: 100ms
Find Traces → Shows slowest requests first

Find errors:
Service: users-service
Add filter: error="true"
Find Traces → Shows only failed operations

Find by trace ID:
Use trace ID from logs/responses
Paste in Trace ID field
Instantly view complete request flow
```

### Step 5: Analyze Single Trace

Click any trace to see:

- **Trace Overview**
  - Total duration
  - Number of spans
  - Services involved

- **Span Details**
  - Span name and duration
  - Attributes and tags
  - Logs/events
  - Parent span reference

- **Service Dependency**
  - Which service called which
  - Communication latency
  - Error indicators

## Performance Testing with Tracing

### Load Testing Example

```bash
# Using Apache Bench (ab)
ab -n 100 -c 10 http://localhost:3000/api/users

# After test completes, view traces in Jaeger:
# 1. Open Jaeger UI
# 2. Service: api-gateway
# 3. Sort by Duration (slowest first)
# 4. Analyze P95/P99 latencies
```

### Identifying Bottlenecks

**Example: Slow Request**

```
Trace: api-gateway → auth-service → users-service → database

Span Times:
├─ HTTP POST /api/auth/login: 500ms total
│  ├─ Auth Service handleLogin: 480ms
│  │  ├─ Users Service findByEmail: 450ms
│  │  │  └─ PostgreSQL SELECT query: 440ms (BOTTLENECK)
│  │  └─ Other operations: 30ms
│  └─ Network/serialization: 20ms
```

**Solution**: Optimize database query or add index

## Debugging Failed Requests

### View Error Details

1. Go to Jaeger UI
2. Select service (e.g., "users-service")
3. Add filter: search for "error" or "status=error"
4. Click trace showing the error
5. Expand the errored span:
   - Error message
   - Stack trace (in logs)
   - Exception type
   - Timestamp

### Example Error Trace

```
Service: users-service
Operation: updateUser
Error: "User not found"

Span Details:
├─ Operation: updateUser
├─ Status: ERROR
├─ Duration: 25ms
├─ Error message: "User with ID 999 not found"
├─ Stack trace:
│  at UserService.update (user.service.ts:45)
│  at UserController.update (user.controller.ts:32)
│  ...
└─ Root cause: Attempted update of non-existent user
```

## Service Communication Tracing

### Request Flow Example

**Request**: Get all projects with user details

```
Client Request: GET /api/projects
  │
  ├─ API Gateway (Span: HTTP GET /api/projects)
  │  └─ Duration: 150ms
  │     │
  │     ├─ Call Projects Service (TCP)
  │     │  └─ Span: getProjects
  │     │     └─ Duration: 100ms
  │     │        │
  │     │        ├─ Database Query (auto-traced)
  │     │        │  └─ PostgreSQL SELECT
  │     │        │     └─ Duration: 80ms
  │     │        │
  │     │        └─ Call Users Service (TCP)
  │     │           └─ Span: getUsersByIds
  │     │              └─ Duration: 15ms
  │     │
  │     └─ Serialize & return (10ms)
  │
  └─ Response: 200 OK with project list

View in Jaeger:
1. Select "api-gateway" service
2. Find "GET /api/projects" trace
3. Expand timeline to see all child spans
4. Hover over each span to see duration
5. Click "Projects Service" span to see its details
```

## Custom Application Metrics via Traces

### Measuring Business Operations

```typescript
// In your service:
const span = tracer.startSpan('order_created', {
  attributes: {
    'order.id': orderId,
    'order.total': amount,
    'user.id': userId,
    'payment.method': method,
  },
});

// View in Jaeger:
// 1. Filter by operation: order_created
// 2. Attributes show: order amount, user, payment method
// 3. Duration shows processing time
// 4. Can calculate: orders per minute, avg order value, etc.
```

## Correlation with Application Logs

### Matching Traces to Logs

```typescript
// In your logger:
import { trace } from '@opentelemetry/api';

const span = trace.getActiveSpan();
const traceId = span?.spanContext().traceId;

logger.info('User logged in', {
  userId: user.id,
  traceId: traceId, // Include in every log
  timestamp: new Date(),
});

// Then you can correlate:
// App Log: "[traceId: abc123xyz] User logged in"
// Jaeger Trace ID: abc123xyz
// Link them together for investigation
```

## Performance Benchmarks

### Typical Latencies (Single Service)

```
HTTP Request Processing: 5-10ms
Database Query: 20-50ms
Service-to-Service Call: 2-5ms
Total API Request (with DB): 30-70ms
```

### Alert Thresholds (Development)

```
Warning: P95 latency > 200ms
Critical: P99 latency > 500ms
Error: Response time > 5000ms
```

## Integration with CI/CD

### Automated Trace Analysis

```bash
# After deployment, run tests and check traces:
npm run test:e2e

# Script to verify traces were created:
curl http://localhost:16686/api/services

# Expected output:
# ["api-gateway", "auth-service", "users-service", "projects-service"]
```

### Performance Regression Detection

```bash
# Before deployment (baseline):
# Run API tests and record P95 latencies

# After deployment:
# Run same tests and compare
# Alert if latency increased > 10%
```

## Advanced: Custom Span Creation

### Example: Instrument a Business Operation

```typescript
import { getTracer } from '@app/common';

@Injectable()
export class CheckoutService {
  private tracer = getTracer('checkout-service');

  async processCheckout(orderId: string) {
    const span = this.tracer.startSpan('checkout.process', {
      attributes: {
        'order.id': orderId,
        'operation.type': 'payment_processing',
      },
    });

    try {
      // Process payment
      await this.validatePayment();
      span.addEvent('payment_validated');

      // Create order
      const order = await this.createOrder();
      span.addEvent('order_created', {
        'order.created_at': order.createdAt,
      });

      // Send confirmation
      await this.sendConfirmation();
      span.addEvent('confirmation_sent');

      return order;
    } catch (error) {
      span.recordException(error);
      throw error;
    } finally {
      span.end();
    }
  }
}
```

View in Jaeger:

1. Select "checkout-service"
2. Operation: "checkout.process"
3. See breakdown: validation → order creation → confirmation
4. Total time: sum of all events
5. Identify which step is slow

## Resources

- [Jaeger Query API](https://www.jaegertracing.io/docs/latest/client-libraries/#query-trace)
- [OpenTelemetry Spans](https://opentelemetry.io/docs/concepts/signals/traces/#spans)
- [Performance Testing](https://www.jaegertracing.io/docs/latest/benchmarking/)

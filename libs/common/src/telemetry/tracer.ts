import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';
import { trace } from '@opentelemetry/api';

let sdk: NodeSDK | null = null;

export function initializeTracer(serviceName: string, version = '1.0.0') {
  if (sdk) return sdk;

  const exporter = new OTLPTraceExporter({
    url:
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
      'http://localhost:4318/v1/traces',
  });

  sdk = new NodeSDK({
    resource: new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: serviceName,
      [SemanticResourceAttributes.SERVICE_VERSION]: version,
    }),

    traceExporter: exporter,

    instrumentations: getNodeAutoInstrumentations({
      '@opentelemetry/instrumentation-http': { enabled: true },
      '@opentelemetry/instrumentation-express': { enabled: true },
      '@opentelemetry/instrumentation-nestjs-core': { enabled: true },
      '@opentelemetry/instrumentation-pg': { enabled: true },

      // 🟢 Це ключові інструменти для RabbitMQ та Redis
      '@opentelemetry/instrumentation-amqplib': { enabled: true },
      '@opentelemetry/instrumentation-redis': { enabled: true },
    }),
  });

  sdk.start();
  console.log(`OpenTelemetry initialized for service: ${serviceName}`);

  return sdk;
}

export function getTracer(name: string) {
  return trace.getTracer(name);
}

export async function gracefulShutdown() {
  if (sdk) {
    console.log('Shutting down OpenTelemetry...');
    await sdk.shutdown();
    console.log('OpenTelemetry shut down gracefully');
  }
}

/* eslint-disable @typescript-eslint/no-misused-promises */
import { NestFactory } from '@nestjs/core';
import { ApiGatewayRmqModule } from './api-gateway-rmq.module';
import { ValidationPipe } from '@nestjs/common';
import {
  initializeTracer,
  gracefulShutdown,
  TracingInterceptor,
} from '@app/common';

async function bootstrap() {
  // Initialize OpenTelemetry tracing
  initializeTracer('api-gateway-rmq', '1.0.0');

  const app = await NestFactory.create(ApiGatewayRmqModule);

  // Add global tracing interceptor
  app.useGlobalInterceptors(new TracingInterceptor());

  app.enableCors({
    origin: 'http://localhost:5173',
    credentials: true,
  });

  app.useGlobalPipes(new ValidationPipe({ transform: true }));
  // app.setGlobalPrefix('volunteer-rqm-api');
  app.setGlobalPrefix('api');
  const PORT = process.env.PORT ?? 3000;
  await app.listen(PORT);

  console.log(`API Gateway RMQ is running on PORT : ${PORT}`);
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  await gracefulShutdown();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  await gracefulShutdown();
  process.exit(0);
});

void bootstrap();

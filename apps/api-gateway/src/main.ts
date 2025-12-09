/* eslint-disable @typescript-eslint/no-misused-promises */
import { NestFactory } from '@nestjs/core';
import { ApiGatewayModule } from './api-gateway.module';
import { ValidationPipe } from '@nestjs/common';
import {
  initializeTracer,
  gracefulShutdown,
  TracingInterceptor,
} from '@app/common';

async function bootstrap() {
  initializeTracer('api-gateway', '1.0.0');

  const app = await NestFactory.create(ApiGatewayModule);

  // Add global tracing interceptor
  app.useGlobalInterceptors(new TracingInterceptor());

  app.enableCors({
    origin: 'http://localhost:5173',
    credentials: true,
  });

  app.useGlobalPipes(new ValidationPipe({ transform: true }));
  // app.setGlobalPrefix('volunteer-api');
  app.setGlobalPrefix('api');
  const PORT = process.env.PORT ?? 3000;
  await app.listen(PORT);
  console.log(`API Gateway is running on http://localhost:${PORT}`);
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

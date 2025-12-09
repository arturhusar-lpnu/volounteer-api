/* eslint-disable @typescript-eslint/no-misused-promises */
import { NestFactory } from '@nestjs/core';
import { AuthRmqModule } from './auth-rmq.module';
import { MicroserviceOptions } from '@nestjs/microservices';
import {
  RMQ_QUEUES,
  RmqService,
  initializeTracer,
  gracefulShutdown,
} from '@app/common';

async function bootstrap() {
  // Initialize OpenTelemetry tracing
  initializeTracer('auth-rmq-service', '1.0.0');

  const appContext = await NestFactory.createApplicationContext(AuthRmqModule);
  const rmqService = appContext.get<RmqService>(RmqService);
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    AuthRmqModule,
    rmqService.getOptions(RMQ_QUEUES.AUTH),
  );

  await app.listen();

  console.log(`Auth Service RMQ is listening on queue: ${RMQ_QUEUES.AUTH}`);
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

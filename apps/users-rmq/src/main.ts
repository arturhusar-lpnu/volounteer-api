import { NestFactory } from '@nestjs/core';
import { UsersRmqModule } from './users-rmq.module';
import {
  RMQ_QUEUES,
  RmqService,
  initializeTracer,
  gracefulShutdown,
} from '@app/common';

async function bootstrap() {
  // Initialize OpenTelemetry tracing
  initializeTracer('users-rmq-service', '1.0.0');

  const appContext = await NestFactory.createApplicationContext(UsersRmqModule);

  const rmqService = appContext.get<RmqService>(RmqService);

  const app = await NestFactory.createMicroservice(
    UsersRmqModule,
    rmqService.getOptions(RMQ_QUEUES.USERS),
  );

  await app.listen();
  console.log(`Users Service RMQ is listening on queue: ${RMQ_QUEUES.USERS}`);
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

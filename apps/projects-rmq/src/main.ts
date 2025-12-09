import { NestFactory } from '@nestjs/core';
import { ProjectsRmqModule } from './projects-rmq.module';
import {
  RMQ_QUEUES,
  RmqService,
  initializeTracer,
  gracefulShutdown,
} from '@app/common';

async function bootstrap() {
  // Initialize OpenTelemetry tracing
  initializeTracer('projects-rmq-service', '1.0.0');

  const appContext =
    await NestFactory.createApplicationContext(ProjectsRmqModule);

  const rmqService = appContext.get<RmqService>(RmqService);

  const app = await NestFactory.createMicroservice(
    ProjectsRmqModule,
    rmqService.getOptions(RMQ_QUEUES.PROJECTS),
  );
  await app.listen();
  console.log(
    `Projects Service RMQ is listening on queue: ${RMQ_QUEUES.PROJECTS}`,
  );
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

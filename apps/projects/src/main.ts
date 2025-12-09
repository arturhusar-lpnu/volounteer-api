import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { ProjectsModule } from './projects.module';
import { TCP_PORTS } from '@app/common/constants/services';
import { initializeTracer, gracefulShutdown } from '@app/common';

async function bootstrap() {
  // Initialize OpenTelemetry tracing
  initializeTracer('projects-service', '1.0.0');

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    ProjectsModule,
    {
      transport: Transport.TCP,
      options: {
        host: '0.0.0.0',
        port: TCP_PORTS.PROJECTS,
      },
    },
  );
  await app.listen();
  console.log(`Projects Service is listening on port ${TCP_PORTS.PROJECTS}`);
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

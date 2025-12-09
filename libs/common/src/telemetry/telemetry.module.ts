/* eslint-disable @typescript-eslint/no-unsafe-return */
import { Module } from '@nestjs/common';
import { initializeTracer, getTracer } from './tracer';

export const TRACER_PROVIDER = 'TRACER_PROVIDER';

@Module({
  providers: [
    {
      provide: TRACER_PROVIDER,
      useFactory: (serviceName: string) => {
        initializeTracer(serviceName);
        return getTracer(serviceName);
      },
      inject: ['SERVICE_NAME'],
    },
  ],
  exports: [TRACER_PROVIDER],
})
export class TelemetryModule {}

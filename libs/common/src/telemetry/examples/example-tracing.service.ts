/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable } from '@nestjs/common';
import { getTracer } from '@app/common';
import { context, trace } from '@opentelemetry/api';

/**
 * Example service demonstrating custom span creation and usage
 * This shows how to add custom tracing to your services
 */
@Injectable()
export class ExampleTracingService {
  private readonly tracer = getTracer('example-service');

  /**
   * Example method with custom span
   */
  async performOperation(operationName: string, data: any) {
    const span = this.tracer.startSpan('performOperation', {
      attributes: {
        'operation.name': operationName,
        'operation.dataSize': JSON.stringify(data).length,
      },
    });

    return context.with(trace.setSpan(context.active(), span), async () => {
      try {
        // Do your work here
        console.log(`Performing ${operationName}`, data);

        // Add event to span
        span.addEvent('operation_started', {
          'operation.dataSize': JSON.stringify(data).length,
        });

        // Simulate async work
        await new Promise((resolve) => setTimeout(resolve, 100));

        span.addEvent('operation_completed');
        return { success: true, message: 'Operation completed' };
      } catch (error) {
        // Record error in span
        span.recordException(error as Error);
        span.setStatus({ code: 2, message: (error as Error).message }); // 2 = ERROR
        throw error;
      } finally {
        span.end();
      }
    });
  }

  /**
   * Example nested spans
   */
  async processMultipleItems(items: any[]) {
    const parentSpan = this.tracer.startSpan('processMultipleItems', {
      attributes: {
        'items.count': items.length,
      },
    });

    return context.with(
      trace.setSpan(context.active(), parentSpan),
      async () => {
        try {
          const results: { id: any; status: string }[] = [];

          for (const item of items) {
            const childSpan = this.tracer.startSpan('processItem', {
              attributes: {
                'item.id': item.id,
                'item.type': item.type,
              },
            });

            await context.with(
              trace.setSpan(context.active(), childSpan),
              async () => {
                try {
                  // Process individual item
                  console.log('Processing item:', item);
                  await new Promise((resolve) => setTimeout(resolve, 50));
                  results.push({ id: item.id, status: 'processed' });
                } catch (error) {
                  childSpan.recordException(error as Error);
                  throw error;
                } finally {
                  childSpan.end();
                }
              },
            );
          }

          parentSpan.addEvent('all_items_processed', {
            'processed.count': results.length,
          });

          return results;
        } catch (error) {
          parentSpan.recordException(error as Error);
          throw error;
        } finally {
          parentSpan.end();
        }
      },
    );
  }

  /**
   * Example with attribute modification
   */
  async monitoredOperation(userId: string) {
    const span = this.tracer.startSpan('monitoredOperation', {
      attributes: {
        'user.id': userId,
      },
    });

    return context.with(trace.setSpan(context.active(), span), async () => {
      try {
        // Simulate some work
        await new Promise((resolve) => setTimeout(resolve, 100));

        // Add more details as operation progresses
        span.setAttributes({
          'operation.status': 'in_progress',
          'operation.step': 'data_processing',
        });

        // More work...
        await new Promise((resolve) => setTimeout(resolve, 100));

        span.setAttributes({
          'operation.status': 'completed',
          'operation.result': 'success',
        });

        return { success: true };
      } catch (error) {
        span.setStatus({ code: 2, message: (error as Error).message });
        throw error;
      } finally {
        span.end();
      }
    });
  }
}

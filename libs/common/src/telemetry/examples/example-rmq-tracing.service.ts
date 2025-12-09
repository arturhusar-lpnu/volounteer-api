/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/require-await */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable } from '@nestjs/common';
import { getTracer } from '@app/common';
import { context, trace } from '@opentelemetry/api';

/**
 * Example RMQ service with integrated tracing
 * Demonstrates how to trace RabbitMQ message publishing and consumption
 */
@Injectable()
export class ExampleRmqTracingService {
  private readonly tracer = getTracer('rmq-service');

  async publishMessage(queue: string, message: any) {
    const span = this.tracer.startSpan('publishMessage', {
      attributes: {
        'messaging.system': 'rabbitmq',
        'messaging.destination': queue,
        'messaging.message_payload_size_bytes': JSON.stringify(message).length,
      },
    });

    return context.with(trace.setSpan(context.active(), span), async () => {
      try {
        // Your RMQ publish code here
        // const result = await this.rmqService.publish(queue, message);

        span.addEvent('message_published', {
          'messaging.destination': queue,
        });

        return { success: true, messageId: 'generated-id' };
      } catch (error) {
        span.recordException(error as Error);
        span.setStatus({ code: 2, message: (error as Error).message });
        throw error;
      } finally {
        span.end();
      }
    });
  }

  /**
   * Example: Tracing message consumption (in message handler)
   * This would be used in your RMQ message pattern handlers
   *
   * Usage in controller:
   * @MessagePattern('user_created')
   * async handleUserCreated(data: any) {
   *   return this.rmqTracingService.consumeMessage('user_created', data);
   * }
   */
  async consumeMessage(queue: string, message: any) {
    const span = this.tracer.startSpan('consumeMessage', {
      attributes: {
        'messaging.system': 'rabbitmq',
        'messaging.destination': queue,
        'messaging.operation': 'receive',
      },
    });

    return context.with(trace.setSpan(context.active(), span), async () => {
      try {
        span.addEvent('message_received', {
          'messaging.destination': queue,
          'messaging.message_id': message?.id || 'unknown',
        });

        // Process message
        console.log(`Processing message from ${queue}:`, message);

        // Simulate message processing
        await new Promise((resolve) => setTimeout(resolve, 100));

        span.addEvent('message_processed', {
          'messaging.destination': queue,
        });

        return { processed: true };
      } catch (error) {
        span.recordException(error as Error);
        span.setStatus({ code: 2, message: (error as Error).message });
        throw error;
      } finally {
        span.end();
      }
    });
  }

  /**
   * Example: Tracing request-reply pattern
   * Common for RPC-style microservice communication
   */
  async sendRpcRequest(queue: string, request: any) {
    const span = this.tracer.startSpan('rpcRequest', {
      attributes: {
        'messaging.system': 'rabbitmq',
        'messaging.destination': queue,
        'rpc.method': request.method,
        'rpc.service': queue,
      },
    });

    return context.with(trace.setSpan(context.active(), span), async () => {
      try {
        span.addEvent('rpc_request_sent', {
          'rpc.method': request.method,
        });

        // Send RPC request and wait for reply
        // const response = await this.rmqService.rpc(queue, request);

        const response = { data: {} }; // Mock response

        span.addEvent('rpc_response_received', {
          'rpc.success': true,
        });

        return response;
      } catch (error) {
        span.recordException(error as Error);
        span.setStatus({ code: 2, message: (error as Error).message });

        span.addEvent('rpc_error', {
          'error.type': (error as Error).name,
        });

        throw error;
      } finally {
        span.end();
      }
    });
  }

  /**
   * Example: Tracing fanout pattern
   * Publishing to multiple consumers
   */
  async publishFanout(exchange: string, routingKey: string) {
    const span = this.tracer.startSpan('publishFanout', {
      attributes: {
        'messaging.system': 'rabbitmq',
        'messaging.exchange': exchange,
        'messaging.routing_key': routingKey,
      },
    });

    return context.with(trace.setSpan(context.active(), span), async () => {
      try {
        span.addEvent('fanout_message_published', {
          'messaging.exchange': exchange,
          'messaging.routing_key': routingKey,
        });

        // Publish to exchange
        // await this.rmqService.publish(exchange, routingKey, message);

        return { success: true };
      } catch (error) {
        span.recordException(error as Error);
        throw error;
      } finally {
        span.end();
      }
    });
  }

  /**
   * Example: Tracing batch operations
   */
  async processBatch(batchId: string, items: any[]) {
    const span = this.tracer.startSpan('processBatch', {
      attributes: {
        'batch.id': batchId,
        'batch.size': items.length,
      },
    });

    return context.with(trace.setSpan(context.active(), span), async () => {
      try {
        const results: { id: any; status: string }[] = [];

        for (let i = 0; i < items.length; i++) {
          const itemSpan = this.tracer.startSpan('processBatchItem', {
            attributes: {
              'batch.id': batchId,
              'batch.item_index': i,
              'batch.item_id': items[i].id,
            },
          });

          await context.with(
            trace.setSpan(context.active(), itemSpan),
            async () => {
              try {
                // Process item
                await this.publishMessage(`process-queue-${i}`, items[i]);
                results.push({ id: items[i].id, status: 'sent' });
              } catch (error) {
                itemSpan.recordException(error as Error);
              } finally {
                itemSpan.end();
              }
            },
          );
        }

        span.addEvent('batch_processing_complete', {
          'batch.processed_count': results.length,
        });

        return results;
      } catch (error) {
        span.recordException(error as Error);
        throw error;
      } finally {
        span.end();
      }
    });
  }
}

/**
 * Example RMQ Controller with integrated tracing
 *
 * Usage:
 *
 * @Controller()
 * export class ExampleRmqController {
 *   constructor(private rmqTracingService: ExampleRmqTracingService) {}
 *
 *   @MessagePattern('user.created')
 *   async handleUserCreated(data: any) {
 *     return this.rmqTracingService.consumeMessage('user.created', data);
 *   }
 *
 *   @MessagePattern('order.process')
 *   async handleOrderProcess(data: any) {
 *     return this.rmqTracingService.consumeMessage('order.process', data);
 *   }
 * }
 */

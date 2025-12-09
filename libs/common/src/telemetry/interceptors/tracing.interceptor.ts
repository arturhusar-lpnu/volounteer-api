/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, NestInterceptor, ExecutionContext } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { trace, context, SpanStatusCode, Tracer } from '@opentelemetry/api';

@Injectable()
export class TracingInterceptor implements NestInterceptor {
  private readonly tracer: Tracer = trace.getTracer('http-interceptor');

  intercept(executionContext: ExecutionContext, next: any): Observable<any> {
    const request = executionContext.switchToHttp().getRequest();
    const method = request.method;
    const url = request.url;
    const spanName = `${method} ${url}`;

    const span = this.tracer.startSpan(spanName, {
      attributes: {
        'http.method': method,
        'http.url': url,
        'http.target': request.path,
      },
    });

    return context.with(trace.setSpan(context.active(), span), () => {
      return next.handle().pipe(
        tap(
          (data) => {
            span.setStatus({ code: SpanStatusCode.OK });
            span.end();
            return data;
          },
          (error) => {
            span.setStatus({
              code: SpanStatusCode.ERROR,
              message: error.message,
            });
            span.recordException(error);
            span.end();
            throw error;
          },
        ),
      );
    });
  }
}

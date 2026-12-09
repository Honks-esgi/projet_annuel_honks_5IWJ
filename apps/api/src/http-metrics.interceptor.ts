import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Counter, Histogram, register } from 'prom-client';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

const httpRequestDurationSeconds = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
  registers: [register],
});

@Injectable()
export class HttpMetricsInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const { method } = req;
    // avoid label cardinality explosion
    const route =
      (req.route as { path?: string } | undefined)?.path ?? 'unmatched';
    const end = httpRequestDurationSeconds.startTimer();

    const record = (status: number) => {
      const labels = { method, route, status: String(status) };
      httpRequestsTotal.inc(labels);
      end(labels);
    };

    return next.handle().pipe(
      tap({
        next: () => record(http.getResponse<Response>().statusCode),
        error: (err: { status?: number }) => record(err.status ?? 500),
      }),
    );
  }
}

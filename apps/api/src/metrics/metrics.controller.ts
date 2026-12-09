import { Controller, Get, Header, VERSION_NEUTRAL } from '@nestjs/common';
import { collectDefaultMetrics, register } from 'prom-client';
import { Public } from '../auth/public.decorator';

collectDefaultMetrics({ register });

// outside api prefix
@Public()
@Controller({ path: 'metrics', version: VERSION_NEUTRAL })
export class MetricsController {
  @Get()
  @Header('Content-Type', register.contentType)
  index(): Promise<string> {
    return register.metrics();
  }
}

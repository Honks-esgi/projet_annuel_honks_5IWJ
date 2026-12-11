import { Controller, Get, Header, VERSION_NEUTRAL } from '@nestjs/common';
import { collectDefaultMetrics, register } from 'prom-client';
import { Public } from '../auth/public.decorator';

collectDefaultMetrics({ register });

// outside api prefix, Prometheus scraper — no JWT, restrict via network/firewall in prod
@Controller({ path: 'metrics', version: VERSION_NEUTRAL })
export class MetricsController {
  @Public()
  @Get()
  @Header('Content-Type', register.contentType)
  index(): Promise<string> {
    return register.metrics();
  }
}

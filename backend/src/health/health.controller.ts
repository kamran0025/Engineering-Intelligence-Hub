import { Controller, Get } from '@nestjs/common';

export interface HealthResponse {
  status: 'ok';
}

@Controller('health')
export class HealthController {
  /** GET /api/v1/health: public; tells the frontend the API is reachable. */
  @Get()
  check(): HealthResponse {
    return { status: 'ok' };
  }
}

import { Injectable } from '@nestjs/common';

@Injectable()
export class HealthService {
  check() {
    return {
      status: 'ok',
      service: 'operations-workspace-api',
      timestamp: new Date().toISOString(),
    };
  }
}

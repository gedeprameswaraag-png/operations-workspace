import { Test, type TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { HealthController } from './modules/health/health.controller.js';
import { HealthService } from './modules/health/health.service.js';

describe('HealthController', () => {
  let healthController: HealthController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [HealthService],
    }).compile();

    healthController = app.get<HealthController>(HealthController);
  });

  it('returns ok health payload for operations-workspace-api', () => {
    const result = healthController.checkHealth();
    expect(result.status).toBe('ok');
    expect(result.service).toBe('operations-workspace-api');
    expect(typeof result.timestamp).toBe('string');
  });
});

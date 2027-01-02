import {
  createParamDecorator,
  ForbiddenException,
  type ExecutionContext,
} from '@nestjs/common';

import type {
  OrganizationContextRequest,
  VerifiedOrganizationContext,
} from '../organization-context.types.js';

export const CurrentOrganization = createParamDecorator(
  (
    _data: undefined,
    ctx: ExecutionContext,
  ): VerifiedOrganizationContext => {
    const request = ctx
      .switchToHttp()
      .getRequest<OrganizationContextRequest>();

    if (!request.organizationContext) {
      throw new ForbiddenException({
        code: 'ORGANIZATION_CONTEXT_REQUIRED',
        message: 'Verified organization context is not available on the request.',
      });
    }

    return request.organizationContext;
  },
);

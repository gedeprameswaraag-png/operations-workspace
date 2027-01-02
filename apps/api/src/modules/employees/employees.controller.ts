import { randomUUID } from 'node:crypto';

import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { RequirePermissions } from '../authorization/decorators/require-permissions.decorator.js';
import { PermissionGuard } from '../authorization/guards/permission.guard.js';
import { PERMISSIONS } from '../authorization/permissions.js';
import { CurrentOrganization } from '../organization-context/decorators/current-organization.decorator.js';
import { OrganizationContextGuard } from '../organization-context/guards/organization-context.guard.js';
import type { VerifiedOrganizationContext } from '../organization-context/organization-context.types.js';
import { CreateEmployeeDto } from './dto/create-employee.dto.js';
import { EmployeesService } from './employees.service.js';

@Controller({
  path: 'employees',
  version: '1',
})
@UseGuards(SupabaseAuthGuard, OrganizationContextGuard, PermissionGuard)
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  private resolveRequestId(request: Request): string {
    const headerRequestId = request.headers['x-request-id'];
    return typeof headerRequestId === 'string' &&
      headerRequestId.trim().length > 0
      ? headerRequestId.trim()
      : `req_${randomUUID()}`;
  }

  @Post()
  @RequirePermissions(PERMISSIONS.EMPLOYEE_CREATE)
  async createEmployee(
    @CurrentOrganization() orgContext: VerifiedOrganizationContext,
    @Body() dto: CreateEmployeeDto,
    @Req() request: Request,
  ) {
    const data = await this.employeesService.createEmployee(orgContext, dto);
    return {
      data,
      meta: { requestId: this.resolveRequestId(request) },
    };
  }

  @Get()
  @RequirePermissions(PERMISSIONS.EMPLOYEE_READ)
  async listEmployees(
    @CurrentOrganization() orgContext: VerifiedOrganizationContext,
    @Req() request: Request,
  ) {
    const data = await this.employeesService.listEmployees(orgContext);
    return {
      data,
      meta: { requestId: this.resolveRequestId(request) },
    };
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.EMPLOYEE_READ)
  async getEmployee(
    @CurrentOrganization() orgContext: VerifiedOrganizationContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ) {
    const data = await this.employeesService.getEmployeeById(orgContext, id);
    return {
      data,
      meta: { requestId: this.resolveRequestId(request) },
    };
  }
}

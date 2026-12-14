import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import type { AuthRequest } from '../../auth/auth-types';
import { SupabaseJwtGuard } from '../../auth/supabase-jwt.guard';
import { requireProviderUserId } from '../common/provider-auth';
import { ProviderJobsService } from './jobs.service';

/**
 * Open job posts, as providers browse them (the open jobs page and a job's
 * own page). `:jobId` is the public job id (`jobs.jobId`). Read-only.
 */
@Controller('provider/jobs')
@UseGuards(SupabaseJwtGuard)
export class ProviderJobsController {
  constructor(private readonly jobsService: ProviderJobsService) {}

  /**
   * Open posts matching the filters (all optional): `search`, `careTasks`,
   * `frequencies`, `paymentTypes`, `minRateCents`, `maxRateCents`,
   * `includeUnrated`, `minHours`, `maxHours`, `sort`.
   */
  @Get()
  list(@Req() req: AuthRequest, @Query() query: Record<string, unknown>) {
    return this.jobsService.list(requireProviderUserId(req), query);
  }

  @Get(':jobId')
  get(@Req() req: AuthRequest, @Param('jobId') jobId: string) {
    return this.jobsService.get(requireProviderUserId(req), jobId);
  }
}

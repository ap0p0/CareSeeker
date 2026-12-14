import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { AuthRequest } from '../../auth/auth-types';
import { SupabaseJwtGuard } from '../../auth/supabase-jwt.guard';
import { requireProviderUserId } from '../common/provider-auth';
import { ProviderApplicationsService } from './applications.service';

/**
 * The signed-in provider's applications to job posts. `:jobId` is the
 * job's public id (`jobs.jobId`) — a provider has at most one application
 * per job, so it doubles as the application's key within this resource.
 *
 * Used by the provider app (`apps/web/src/queries/provider/applications.ts`);
 * refusals (`409` / `404` codes) make it reload the state it showed.
 */
@Controller('provider/applications')
@UseGuards(SupabaseJwtGuard)
export class ProviderApplicationsController {
  constructor(
    private readonly applicationsService: ProviderApplicationsService,
  ) {}

  /** Every job this provider applied to, most recent first. */
  @Get()
  listMine(@Req() req: AuthRequest) {
    return this.applicationsService.listMine(requireProviderUserId(req));
  }

  /** This provider's application to `:jobId`, or `{ application: null }`. */
  @Get(':jobId')
  async get(@Req() req: AuthRequest, @Param('jobId') jobId: string) {
    const application = await this.applicationsService.get(
      requireProviderUserId(req),
      jobId,
    );
    return { application };
  }

  /**
   * Applies to the job (or re-applies after cancelling):
   * `{ message, proposedRateCents?, availableFrom? }`.
   */
  @Post(':jobId')
  @HttpCode(HttpStatus.CREATED)
  apply(
    @Req() req: AuthRequest,
    @Param('jobId') jobId: string,
    @Body() body: unknown,
  ) {
    return this.applicationsService.apply(
      requireProviderUserId(req),
      jobId,
      body,
    );
  }

  /** Withdraws the application; applying again later is allowed. */
  @Delete(':jobId')
  @HttpCode(HttpStatus.OK)
  cancel(@Req() req: AuthRequest, @Param('jobId') jobId: string) {
    return this.applicationsService.cancel(requireProviderUserId(req), jobId);
  }
}

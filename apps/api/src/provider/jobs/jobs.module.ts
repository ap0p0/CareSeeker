import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { UsersModule } from '../../users/users.module';
import { ProviderRepository } from '../provider.repository';
import { ProviderJobsController } from './jobs.controller';
import { ProviderJobsRepository } from './jobs.repository';
import { ProviderJobsService } from './jobs.service';

@Module({
  imports: [AuthModule, UsersModule],
  controllers: [ProviderJobsController],
  providers: [ProviderJobsService, ProviderJobsRepository, ProviderRepository],
})
export class ProviderJobsModule {}

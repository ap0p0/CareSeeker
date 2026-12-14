import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { UsersModule } from '../../users/users.module';
import { ProviderRepository } from '../provider.repository';
import { ProviderApplicationsController } from './applications.controller';
import { ProviderApplicationsRepository } from './applications.repository';
import { ProviderApplicationsService } from './applications.service';

@Module({
  imports: [AuthModule, UsersModule],
  controllers: [ProviderApplicationsController],
  providers: [
    ProviderApplicationsService,
    ProviderApplicationsRepository,
    ProviderRepository,
  ],
})
export class ProviderApplicationsModule {}

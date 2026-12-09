import { Module } from '@nestjs/common';
import { GithubModule } from '../github/github.module.js';
import { ReposController } from './repos.controller.js';
import { ReposService } from './repos.service.js';

@Module({
  imports: [GithubModule],
  controllers: [ReposController],
  providers: [ReposService],
})
export class ReposModule {}

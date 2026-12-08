import { Module } from '@nestjs/common';
import { GithubAuthClient } from './github-auth.client.js';

/** The only place that talks to GitHub (github-integration skill). Step 4 adds the repository client here. */
@Module({
  providers: [GithubAuthClient],
  exports: [GithubAuthClient],
})
export class GithubModule {}

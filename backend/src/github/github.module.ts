import { Module } from '@nestjs/common';
import { GithubAuthClient } from './github-auth.client.js';
import { GithubClientFactory } from './github-client.factory.js';
import { GithubHttp } from './github-http.js';

/** The only place that talks to GitHub (github-integration skill). */
@Module({
  providers: [GithubHttp, GithubAuthClient, GithubClientFactory],
  exports: [GithubAuthClient, GithubClientFactory],
})
export class GithubModule {}

import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export const REPO_TYPES = ['all', 'owner', 'collaborator'] as const;
export type RepoType = (typeof REPO_TYPES)[number];

/** `GET /repos?q=&type=&page=&pageSize=` */
export class ListReposQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Case-insensitive match on owner/name and description',
    maxLength: 100,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: REPO_TYPES, enumName: 'RepoType', default: 'all' })
  @IsIn(REPO_TYPES)
  type: RepoType = 'all';
}

import { IsString, IsOptional, IsIn, IsDateString, IsArray, MinLength } from 'class-validator';

export class CreateReleaseDto {
  @IsString()
  @MinLength(1)
  version!: string;

  @IsDateString()
  releaseDate!: string;

  @IsString()
  @IsOptional()
  summary?: string;

  @IsArray()
  @IsOptional()
  workItemIds?: string[];
}

export class UpdateReleaseDto {
  @IsString()
  @IsOptional()
  summary?: string;

  @IsDateString()
  @IsOptional()
  releaseDate?: string;

  @IsArray()
  @IsOptional()
  workItemIds?: string[];
}

export class DeployReleaseDto {
  @IsIn(['scheduled', 'deployed', 'rolled_back'])
  deploymentStatus!: string;
}

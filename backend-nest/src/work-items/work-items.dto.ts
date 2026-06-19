import { IsString, IsOptional, IsIn, IsDateString, MinLength } from 'class-validator';

const TYPES = ['feature', 'bug', 'improvement', 'maintenance'] as const;
const STATUSES = ['backlog', 'planned', 'in_progress', 'qa', 'ready_for_release', 'released'] as const;
const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;

export class CreateWorkItemDto {
  @IsString()
  @MinLength(3)
  title!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsIn(TYPES)
  @IsOptional()
  type?: string;

  @IsIn(PRIORITIES)
  @IsOptional()
  priority?: string;

  @IsString()
  @IsOptional()
  assignee?: string;

  @IsDateString()
  @IsOptional()
  dueDate?: string;
}

export class UpdateWorkItemDto {
  @IsString()
  @MinLength(3)
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsIn(TYPES)
  @IsOptional()
  type?: string;

  @IsIn(PRIORITIES)
  @IsOptional()
  priority?: string;

  @IsString()
  @IsOptional()
  assignee?: string;

  @IsDateString()
  @IsOptional()
  dueDate?: string;
}

export class TransitionStatusDto {
  @IsIn(STATUSES)
  status!: string;
}

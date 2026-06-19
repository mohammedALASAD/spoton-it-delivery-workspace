import { IsString, IsOptional, IsIn, MinLength } from 'class-validator';

export class CreateQaCheckDto {
  @IsString()
  @MinLength(3)
  testTitle!: string;

  @IsString()
  @MinLength(3)
  expectedResult!: string;

  @IsString()
  @IsOptional()
  actualResult?: string;

  @IsString()
  @IsOptional()
  tester?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class UpdateQaCheckDto {
  @IsString()
  @IsOptional()
  testTitle?: string;

  @IsString()
  @IsOptional()
  expectedResult?: string;

  @IsString()
  @IsOptional()
  actualResult?: string;

  @IsIn(['pending', 'passed', 'failed'])
  @IsOptional()
  status?: string;

  @IsString()
  @IsOptional()
  tester?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

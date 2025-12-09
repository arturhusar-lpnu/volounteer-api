import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsUUID,
} from 'class-validator';
import { ProjectStatus } from '@app/common/constants/enums';

export class CreateProjectDto {
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsEnum(ProjectStatus)
  status?: ProjectStatus | null;

  @IsUUID()
  userId: string;

  @IsUUID()
  @IsOptional()
  militaryUnitId?: string | null;

  @IsOptional()
  startedAt?: Date;

  @IsNumber()
  @IsOptional()
  currentGoal?: number;

  @IsNumber()
  @IsOptional()
  overallGoal?: number;
}

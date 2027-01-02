import {
  IsDateString,
  IsEmail,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateEmployeeDto {
  @IsString()
  @MinLength(3)
  @MaxLength(32)
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,31}$/, {
    message: 'username must be 3-32 alphanumeric characters (., _, - allowed).',
  })
  username!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(40)
  employeeNumber!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  fullName!: string;

  @IsEmail()
  @MaxLength(320)
  authEmail!: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(320)
  contactEmail?: string;

  @IsDateString()
  joinedAt!: string;

  @IsOptional()
  @IsUUID()
  positionId?: string;
}

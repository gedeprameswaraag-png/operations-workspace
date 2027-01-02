import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class EmployeeLoginDto {
  @IsString()
  @MinLength(3)
  @MaxLength(32)
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9._-]{2,31}$/, {
    message: 'username must be 3-32 alphanumeric characters (., _, - allowed).',
  })
  username!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(12, {
    message: 'newPassword must be at least 12 characters long.',
  })
  @MaxLength(128)
  newPassword!: string;
}

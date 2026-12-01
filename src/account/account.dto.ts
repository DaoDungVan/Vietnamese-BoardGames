import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class LoginDto {
  // ID token do nút đăng nhập Google trả về.
  @IsString()
  @Length(1, 4096)
  credential!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  name?: string;
}

export class RenameDto {
  @IsString()
  @Length(1, 20)
  name!: string;
}

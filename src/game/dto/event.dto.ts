import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import type { EventMode } from '../../shared/protocol';

export class EventOpenDto {
  @IsString()
  @Length(1, 20)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  avatar?: string;

  // Phiên đăng nhập; server tự tra tài khoản để biết có phải chủ event không.
  @IsString()
  @Length(20, 100)
  session!: string;
}

export class EventModeDto {
  @IsIn(['single', 'rounds'], { message: 'Kiểu event không hợp lệ' })
  mode!: EventMode;
}

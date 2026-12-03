import { IsString, IsUUID, Matches } from 'class-validator';
import { ROOM_CODE } from '../../shared/event';

export class ResumeDto {
  @IsString()
  @Matches(ROOM_CODE, { message: 'Mã phòng gồm đúng 6 chữ số' })
  code!: string;

  // Mã bí mật server đã cấp khi vào phòng.
  @IsUUID()
  token!: string;
}

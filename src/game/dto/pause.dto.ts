import { IsBoolean } from 'class-validator';

export class PauseDto {
  // Gửi trạng thái muốn có (không gửi lệnh đảo) để bấm hai lần không bị ngược.
  @IsBoolean({ message: 'Yêu cầu tạm dừng không hợp lệ' })
  paused!: boolean;
}

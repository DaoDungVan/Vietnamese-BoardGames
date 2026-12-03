// Luật tạm dừng một ván đang chơi. Hẹn giờ quay số do RoomService giữ.
import { BadRequestException } from '@nestjs/common';
import type { Player, Room } from './room.model';

// Chủ phòng quyết định. Chủ phòng đang mất kết nối thì ai cũng bấm được,
// để ván không bị kẹt hoặc cứ quay khi không ai dừng được.
export function canPause(room: Room, player: Player): boolean {
  return (
    room.hostToken === player.token ||
    !room.players.get(room.hostToken)?.socketId
  );
}

// Trả về false nếu ván đã ở đúng trạng thái đó (ví dụ bấm hai lần).
export function applyPause(room: Room, player: Player, paused: boolean): boolean {
  if (!canPause(room, player)) {
    throw new BadRequestException('Chỉ chủ phòng mới tạm dừng hoặc quay tiếp được');
  }
  if (room.paused === paused) return false;
  room.paused = paused;
  return true;
}

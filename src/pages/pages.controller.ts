import { Controller, Get, Param, Render } from '@nestjs/common';
import { RoomService } from '../game/room.service';

// Dữ liệu truyền vào views/index.ejs.
export interface LobbyModel {
  invite: boolean;
  joinCode: string;
  error: string;
}

@Controller()
export class PagesController {
  constructor(private readonly rooms: RoomService) {}

  @Get()
  @Render('index')
  home(): LobbyModel {
    return { invite: false, joinCode: '', error: '' };
  }

  // Link mời: /join/<mã phòng>. Người được mời chỉ cần nhập tên.
  @Get('join/:code')
  @Render('index')
  join(@Param('code') code: string): LobbyModel {
    if (this.rooms.has(code)) {
      return { invite: true, joinCode: code, error: '' };
    }
    return {
      invite: false,
      joinCode: '',
      error: 'Phòng không tồn tại hoặc đã kết thúc.',
    };
  }
}

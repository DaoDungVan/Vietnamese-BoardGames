import { Controller, Get, Param, Render } from '@nestjs/common';
import { RoomService } from '../game/room.service';

// Dữ liệu truyền vào views/index.ejs.
export interface LobbyModel {
  invite: boolean;
  joinCode: string;
  // Ván đã bắt đầu: người mới không vào được, người cũ vào lại.
  started: boolean;
  error: string;
}

@Controller()
export class PagesController {
  constructor(private readonly rooms: RoomService) {}

  @Get()
  @Render('index')
  home(): LobbyModel {
    return { invite: false, joinCode: '', started: false, error: '' };
  }

  // Link mời: /join/<mã phòng>. Người được mời chỉ cần nhập tên.
  @Get('join/:code')
  @Render('index')
  join(@Param('code') code: string): LobbyModel {
    const status = this.rooms.status(code);
    if (status) {
      const started = status !== 'waiting';
      return { invite: true, joinCode: code, started, error: '' };
    }
    return {
      invite: false,
      joinCode: '',
      started: false,
      error: 'Phòng không tồn tại hoặc đã kết thúc.',
    };
  }
}

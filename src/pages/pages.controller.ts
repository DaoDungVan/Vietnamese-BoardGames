import { Controller, Get, Param, Render } from '@nestjs/common';
import { RoomService } from '../game/room.service';

// Dữ liệu truyền vào views/index.ejs.
export interface LobbyModel {
  invite: boolean;
  joinCode: string;
  // Đang trong ván: người mới phải đợi hết ván, người cũ vào lại.
  started: boolean;
  error: string;
  // Rỗng thì không hiện đăng nhập Google. Client ID được phép công khai.
  googleClientId: string;
}

@Controller()
export class PagesController {
  constructor(private readonly rooms: RoomService) {}

  @Get()
  @Render('index')
  home(): LobbyModel {
    return this.model({});
  }

  // Link mời: /join/<mã phòng>. Người được mời chỉ cần nhập tên.
  @Get('join/:code')
  @Render('index')
  join(@Param('code') code: string): LobbyModel {
    const status = this.rooms.status(code);
    if (status) {
      const started = status === 'playing';
      return this.model({ invite: true, joinCode: code, started });
    }
    return this.model({ error: 'Phòng không tồn tại hoặc đã đóng.' });
  }

  private model(values: Partial<LobbyModel>): LobbyModel {
    return {
      invite: false,
      joinCode: '',
      started: false,
      error: '',
      googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() ?? '',
      ...values,
    };
  }
}

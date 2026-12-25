import { Controller, Get, Param, Render } from '@nestjs/common';
import { accountSyncEnabled, googleClientId } from '../account/config';
import { RoomService } from '../game/room.service';
import { EVENT_CODE } from '../shared/event';
import { GAME_NAMES } from '../shared/games';

// Dữ liệu truyền vào views/index.ejs.
export interface LobbyModel {
  invite: boolean;
  joinCode: string;
  // Tên trò của phòng được mời.
  inviteGame: string;
  // Đang trong ván: người mới phải đợi hết ván, người cũ vào lại.
  started: boolean;
  error: string;
  // Rỗng thì không hiện đăng nhập Google. Client ID được phép công khai.
  googleClientId: string;
  // true khi tên tài khoản được đồng bộ qua cơ sở dữ liệu.
  accountSync: boolean;
  // Đang có phòng event: ô nhập mã phải gõ được chữ.
  eventOpen: boolean;
  eventCode: string;
}

@Controller()
export class PagesController {
  constructor(private readonly rooms: RoomService) {}

  @Get()
  @Render('index')
  home(): LobbyModel {
    return this.model({});
  }

  // Trang quản lý câu rao số; dữ liệu trình duyệt tự gọi /api/calls.
  @Get('cau-rao')
  @Render('cau-rao')
  calls(): void {}

  // Link mời: /join/<mã phòng>. Người được mời chỉ cần nhập tên.
  @Get('join/:code')
  @Render('index')
  join(@Param('code') code: string): LobbyModel {
    const status = this.rooms.status(code);
    if (status) {
      const started = this.rooms.locked(code);
      const game = this.rooms.gameOf(code);
      return this.model({
        invite: true,
        joinCode: code,
        inviteGame: game ? GAME_NAMES[game] : '',
        started,
      });
    }
    return this.model({ error: 'Phòng không tồn tại hoặc đã đóng.' });
  }

  private model(values: Partial<LobbyModel>): LobbyModel {
    return {
      invite: false,
      joinCode: '',
      inviteGame: '',
      started: false,
      error: '',
      googleClientId: googleClientId(),
      accountSync: accountSyncEnabled(),
      eventOpen: this.rooms.has(EVENT_CODE),
      eventCode: EVENT_CODE,
      ...values,
    };
  }
}

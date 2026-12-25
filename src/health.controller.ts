import { Controller, Get } from '@nestjs/common';

// Cho pipeline và giám sát hỏi xem server còn sống không. Không đụng cơ sở dữ liệu:
// cơ sở dữ liệu lỗi thì phần chơi game vẫn chạy.
@Controller('api/health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}

import { ValidationPipe } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';

// Lỗi HTTP ném trong WebSocket bị đổi thành "Internal server error",
// nên dữ liệu sai phải ném WsException để người chơi đọc được lý do.
export const wsValidation = new ValidationPipe({
  whitelist: true,
  transform: true,
  exceptionFactory: (errors) =>
    new WsException(
      errors.flatMap((error) => Object.values(error.constraints ?? {}))[0] ??
        'Dữ liệu không hợp lệ',
    ),
});

import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Put,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { LoginDto, RenameDto } from './account.dto';
import { AccountService } from './account.service';

const validation = new ValidationPipe({ whitelist: true, transform: true });

// Phiên đi trong header, không dùng cookie, nên trang khác không gọi thay được.
export function bearer(header: string | undefined): string {
  const match = /^Bearer ([\w-]{20,100})$/.exec(header ?? '');
  if (!match) throw new UnauthorizedException('Thiếu phiên đăng nhập');
  return match[1];
}

@Controller('api/account')
export class AccountController {
  constructor(private readonly accounts: AccountService) {}

  @Post('login')
  @HttpCode(200)
  login(@Body(validation) dto: LoginDto) {
    return this.accounts.login(dto.credential, dto.name);
  }

  @Get('me')
  me(@Headers('authorization') header?: string) {
    return this.accounts.me(bearer(header));
  }

  @Put('name')
  rename(
    @Body(validation) dto: RenameDto,
    @Headers('authorization') header?: string,
  ) {
    return this.accounts.rename(bearer(header), dto.name);
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Headers('authorization') header?: string) {
    return this.accounts.logout(bearer(header));
  }
}

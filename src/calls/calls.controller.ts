import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Injectable,
  NotFoundException,
  Param,
  PipeTransform,
  Post,
  Put,
  ValidationPipe,
} from '@nestjs/common';
import { bearer } from '../account/account.controller';
import { CallDto } from './calls.dto';
import { CallsService } from './calls.service';

const validation = new ValidationPipe({ whitelist: true, transform: true });

// Mã không phải số dương vừa cột INTEGER thì coi như không có câu đó.
@Injectable()
class CallIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = /^\d{1,9}$/.test(value) ? Number(value) : 0;
    if (!id) throw new NotFoundException('Không tìm thấy câu rao');
    return id;
  }
}

// Khi xem, phiên đăng nhập là tùy chọn.
const optional = (header?: string): string | undefined =>
  header?.replace(/^Bearer /, '') || undefined;

@Controller('api/calls')
export class CallsController {
  constructor(private readonly calls: CallsService) {}

  @Get()
  list(@Headers('authorization') header?: string) {
    return this.calls.list(optional(header));
  }

  @Get(':id')
  get(
    @Param('id', CallIdPipe) id: number,
    @Headers('authorization') header?: string,
  ) {
    return this.calls.get(id, optional(header));
  }

  @Post()
  create(
    @Body(validation) dto: CallDto,
    @Headers('authorization') header?: string,
  ) {
    return this.calls.create(bearer(header), dto);
  }

  @Put(':id')
  update(
    @Param('id', CallIdPipe) id: number,
    @Body(validation) dto: CallDto,
    @Headers('authorization') header?: string,
  ) {
    return this.calls.update(bearer(header), id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', CallIdPipe) id: number,
    @Headers('authorization') header?: string,
  ) {
    return this.calls.remove(bearer(header), id);
  }
}

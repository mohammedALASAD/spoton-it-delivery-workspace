import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import type { RequestUser } from '../common/request-user';
import { QaChecksService } from './qa-checks.service';
import { CreateQaCheckDto, UpdateQaCheckDto } from './qa-checks.dto';

@UseGuards(JwtAuthGuard)
@Controller('work-items/:workItemId/qa-checks')
export class QaChecksController {
  constructor(private readonly service: QaChecksService) {}

  @Get()
  list(@Param('workItemId') workItemId: string) {
    return this.service.listForWorkItem(workItemId);
  }

  @Post()
  create(@Param('workItemId') workItemId: string, @Body() dto: CreateQaCheckDto) {
    return this.service.create(workItemId, dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateQaCheckDto, @CurrentUser() user: RequestUser) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}

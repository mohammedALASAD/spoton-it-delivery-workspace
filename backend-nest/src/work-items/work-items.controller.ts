import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import type { RequestUser } from '../common/request-user';
import { WorkItemsService } from './work-items.service';
import { CreateWorkItemDto, TransitionStatusDto, UpdateWorkItemDto } from './work-items.dto';

@UseGuards(JwtAuthGuard)
@Controller('work-items')
export class WorkItemsController {
  constructor(private readonly service: WorkItemsService) {}

  @Get()
  list(
    @Query('status') status?: string,
    @Query('priority') priority?: string,
    @Query('assignee') assignee?: string,
    @Query('search') search?: string,
    @Query('mine') mine?: string,
    @CurrentUser() user?: RequestUser,
  ) {
    return this.service.list({ status, priority, assignee, search, mine, userId: user?.id });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Get(':id/history')
  history(@Param('id') id: string) {
    return this.service.history(id);
  }

  @Post()
  create(@Body() dto: CreateWorkItemDto, @CurrentUser() user: RequestUser) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateWorkItemDto) {
    return this.service.update(id, dto);
  }

  @Patch(':id/status')
  transition(@Param('id') id: string, @Body() dto: TransitionStatusDto, @CurrentUser() user: RequestUser) {
    return this.service.transition(id, dto.status, user);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}

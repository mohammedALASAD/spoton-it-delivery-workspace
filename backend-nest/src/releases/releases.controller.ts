import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import type { RequestUser } from '../common/request-user';
import { ReleasesService } from './releases.service';
import { CreateReleaseDto, DeployReleaseDto, UpdateReleaseDto } from './releases.dto';

@UseGuards(JwtAuthGuard)
@Controller('releases')
export class ReleasesController {
  constructor(private readonly service: ReleasesService) {}

  @Get()
  list() { return this.service.list(); }

  @Get(':id')
  findOne(@Param('id') id: string) { return this.service.findOne(id); }

  @Get(':id/readiness')
  readiness(@Param('id') id: string) { return this.service.readinessCheck(id); }

  @Post()
  create(@Body() dto: CreateReleaseDto, @CurrentUser() user: RequestUser) {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateReleaseDto) {
    return this.service.update(id, dto);
  }

  @Patch(':id/deploy')
  deploy(@Param('id') id: string, @Body() dto: DeployReleaseDto, @CurrentUser() user: RequestUser) {
    return this.service.deploy(id, dto, user);
  }
}

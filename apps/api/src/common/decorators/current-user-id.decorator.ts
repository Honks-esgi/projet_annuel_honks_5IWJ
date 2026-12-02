import {
  BadRequestException,
  createParamDecorator,
  ExecutionContext,
} from '@nestjs/common';
import { Request } from 'express';

export const CurrentUserId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const req = ctx.switchToHttp().getRequest<Request>();
    const id = req.headers['x-user-id'];
    const UUID_RE =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!id || typeof id !== 'string') {
      throw new BadRequestException('X-User-Id header required');
    }
    if (!UUID_RE.test(id)) {
      throw new BadRequestException('X-User-Id must be a valid UUID');
    }
    return id;
  },
);

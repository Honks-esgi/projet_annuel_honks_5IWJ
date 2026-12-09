import { ExecutionContext } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { CurrentUserId } from './current-user-id.decorator';

type ParamFactory = (data: unknown, ctx: ExecutionContext) => string;

function factoryOf(decorator: () => ParameterDecorator): ParamFactory {
  class TestController {
    test(@decorator() id: string) {
      return id;
    }
  }
  const metadata = Reflect.getMetadata(
    ROUTE_ARGS_METADATA,
    TestController,
    'test',
  ) as Record<string, { factory: ParamFactory }>;
  return Object.values(metadata)[0].factory;
}

describe('CurrentUserId decorator', () => {
  it('returns the id of the authenticated user', () => {
    const id = 'c2611bfe-f591-4eaa-b442-fca8dd32f734';
    const ctx = {
      switchToHttp: () => ({ getRequest: () => ({ user: { id } }) }),
    } as unknown as ExecutionContext;
    expect(factoryOf(CurrentUserId)(undefined, ctx)).toBe(id);
  });
});

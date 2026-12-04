import { ExecutionContext } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { CurrentUserId } from './current-user-id.decorator';

type ParamFactory = (data: unknown, ctx: ExecutionContext) => string;
type ParamEntry = { factory: ParamFactory };

function getParamDecoratorFactory(
  decorator: (...args: unknown[]) => void,
): ParamEntry {
  class TestController {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    test(@decorator() _id: string) {}
  }
  const metadata = Reflect.getMetadata(
    ROUTE_ARGS_METADATA,
    TestController,
    'test',
  ) as Record<string, ParamEntry>;
  return Object.values(metadata)[0];
}

function makeContext(userId: string | undefined): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        user: userId !== undefined ? { id: userId } : undefined,
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('CurrentUserId decorator', () => {
  let entry: ParamEntry;

  beforeEach(() => {
    entry = getParamDecoratorFactory(CurrentUserId);
  });

  it('returns user id from req.user', () => {
    const uuid = 'c2611bfe-f591-4eaa-b442-fca8dd32f734';
    const ctx = makeContext(uuid);
    expect(entry.factory(undefined, ctx)).toBe(uuid);
  });
});

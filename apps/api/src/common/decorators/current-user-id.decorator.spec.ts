import { BadRequestException, ExecutionContext } from '@nestjs/common';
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

function makeContext(headerId: string | undefined): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        headers: headerId !== undefined ? { 'x-user-id': headerId } : {},
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('CurrentUserId decorator', () => {
  let entry: ParamEntry;

  beforeEach(() => {
    entry = getParamDecoratorFactory(CurrentUserId);
  });

  it('returns the user id when header is a valid UUID', () => {
    const uuid = 'c2611bfe-f591-4eaa-b442-fca8dd32f734';
    const ctx = makeContext(uuid);
    const result = entry.factory(undefined, ctx);
    expect(result).toBe(uuid);
  });

  it('throws BadRequestException when header is not a UUID', () => {
    const ctx = makeContext('abc-123');
    expect(() => entry.factory(undefined, ctx)).toThrow(BadRequestException);
  });

  it('throws BadRequestException when header is missing', () => {
    const ctx = makeContext(undefined);
    expect(() => entry.factory(undefined, ctx)).toThrow(BadRequestException);
  });

  it('throws BadRequestException when header is empty string', () => {
    const ctx = makeContext('');
    expect(() => entry.factory(undefined, ctx)).toThrow(BadRequestException);
  });
});

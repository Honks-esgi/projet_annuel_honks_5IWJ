export class ThrottlerGuard {
  canActivate() {
    return true;
  }
}
export class ThrottlerModule {
  static forRoot() {
    return { module: ThrottlerModule };
  }
  static forRootAsync() {
    return { module: ThrottlerModule };
  }
}
export const Throttle = () => () => {};
export const SkipThrottle = () => () => {};
export const InjectThrottlerStorage = () => () => {};
export const InjectThrottlerOptions = () => () => {};

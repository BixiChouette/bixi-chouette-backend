import {
  CanActivate,
  ExecutionContext,
  mixin,
  UnauthorizedException,
} from '@nestjs/common';

// Source - https://stackoverflow.com/a/62046792

/**
 * @param role Either put 'admin' or 'user'. Admins bypasses RolesGuard('user'), but no the other way around
 */
export const RolesGuard = (role: 'admin' | 'user') => {
  class RolesGuardMixin implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
      const { user } = context.switchToHttp().getRequest();

      // Makes sure the user is properly attached to the request
      if (!user) {
        throw new UnauthorizedException(
          'No user attached to request! Make sure to put JwtAuthGuard before it',
        );
      }

      // If user then either user and admin can access
      if (role === 'user') {
        return true;
      }

      // limits it to only admin
      return user.isAdmin;
    }
  }

  return mixin(RolesGuardMixin);
};

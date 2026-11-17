import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { PrismaService } from 'src/prisma';
import { handleError } from 'src/utils';
import { PERMISSION_KEY } from 'src/utils/permissions/permissions.decorator';

const actionMapping: { [key: string]: string } = {
  c: 'create',
  r: 'read',
  u: 'update',
  d: 'delete',
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
    private reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException('Token not provided');
    }

    try {
      // Verify JWT signature FIRST (prevents DoS via random token strings hitting DB)
      const payload = await this.jwtService.verifyAsync(token, {
        secret: process.env.JWT_SECRET,
      });

      // Then check DB for token revocation
      const tokenInDb = await this.prisma.jWTToken.findFirst({
        where: { token },
      });

      if (!tokenInDb) {
        // Header token not in DB — try httpOnly cookie as fallback
        // (localStorage may hold a stale token while the cookie is fresh)
        const cookieToken = (request as any).cookies?.access_token;
        if (cookieToken && cookieToken !== token) {
          const cookiePayload = await this.jwtService.verifyAsync(cookieToken, {
            secret: process.env.JWT_SECRET,
          });
          const cookieTokenInDb = await this.prisma.jWTToken.findFirst({
            where: { token: cookieToken },
          });
          if (cookieTokenInDb) {
            // Check token version
            const isRefreshRoute = request.path === '/auth/refresh';
            if (!isRefreshRoute) {
              const currentUser = await this.prisma.user.findUnique({
                where: { id: cookiePayload.user_id },
                select: { tokenVersion: true },
              });
              if (currentUser && cookiePayload.tokenVersion !== currentUser.tokenVersion) {
                throw new UnauthorizedException('ROLE_CHANGED');
              }
            }
            request['user'] = cookiePayload;
            return this.checkPermission(context, request, cookiePayload);
          }
        }
        throw new UnauthorizedException('Token not found');
      }

      // Check token version (role change invalidates old tokens)
      // Skip version check for refresh endpoint (that's the whole point of refresh)
      const isRefreshRoute = request.path === '/auth/refresh';
      if (!isRefreshRoute) {
        const currentUser = await this.prisma.user.findUnique({
          where: { id: payload.user_id },
          select: { tokenVersion: true },
        });

        if (currentUser && payload.tokenVersion !== currentUser.tokenVersion) {
          throw new UnauthorizedException('ROLE_CHANGED');
        }
      }

      request['user'] = payload;
      return this.checkPermission(context, request, payload);
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new UnauthorizedException('Token has expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new UnauthorizedException('Invalid token');
      } else {
        handleError(error, 'Error validating token');
        throw new UnauthorizedException('Token validation failed');
      }
    }
  }

  private async checkPermission(
    context: ExecutionContext,
    request: Request,
    payload: any,
  ): Promise<boolean> {
    const requiredPermission = this.reflector.getAllAndOverride(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermission) {
      return true;
    }

    const { module, action } = requiredPermission;
    const userRoleId = payload.roleId;

    if (!userRoleId) {
      throw new ForbiddenException('User role not found');
    }

    const hasPermission = await this.prisma.permission.findFirst({
      where: {
        roleId: userRoleId,
        module,
        actions: {
          contains: action,
        },
      },
    });
    const perUserPermission = await this.prisma.permissionsPerUser.findFirst({
      where: {
        userId: payload.user_id,
        module,
        actions: {
          contains: action,
        },
      },
    });

    if (perUserPermission || hasPermission) {
      return true;
    }

    // Workspace owners/admins bypass global permissions for workspace-scoped modules
    const workspaceScopedModules = ['tasks', 'incidents', 'problems', 'change_request'];
    if (workspaceScopedModules.includes(module)) {
      let workspaceId = request.body?.workspace_id || request.query?.workspace_id;

      // If workspace_id not in body/query, look it up from the record by params.id
      if (!workspaceId && request.params?.id) {
        const modelMap: Record<string, string> = {
          tasks: 'task',
          incidents: 'incident',
          problems: 'problem',
          change_request: 'changeRequest',
        };
        const modelName = modelMap[module];
        if (modelName) {
          const record = await (this.prisma as any)[modelName].findUnique({
            where: { id: Number(request.params.id) },
            select: { workspace_id: true },
          });
          workspaceId = record?.workspace_id;
        }
      }

      if (workspaceId) {
        const membership = await this.prisma.workspaceMember.findFirst({
          where: {
            workspaceId: Number(workspaceId),
            userId: payload.user_id,
            role: { in: ['owner', 'admin'] },
          },
        });
        if (membership) {
          return true;
        }
      }
    }

    const actionDescription = actionMapping[action] || action;
    throw new ForbiddenException(
      `You do not have permission to ${actionDescription} on ${module}`,
    );
  }

  private extractToken(request: Request): string | undefined {
    // Priority 1: Authorization header (backward compat)
    // Skip if token is literally "undefined" or empty (frontend bug during httpOnly migration)
    const [type, headerToken] = request.headers.authorization?.split(' ') ?? [];
    if (type === 'Bearer' && headerToken && headerToken !== 'undefined' && headerToken !== 'null') {
      return headerToken;
    }

    // Priority 2: httpOnly cookie
    return (request as any).cookies?.access_token;
  }
}

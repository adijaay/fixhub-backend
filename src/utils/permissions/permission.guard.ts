import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionService } from './permissions.service';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private permissionService: PermissionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermission = this.reflector.get<{
      module: string;
      action: string;
    }>('permission', context.getHandler());
    if (!requiredPermission) return true; // Jika tidak ada metadata permission, izinkan akses.

    const { module, action } = requiredPermission;

    const request = context.switchToHttp().getRequest();
    const userId = request.user.id; // Pastikan user ID diinject melalui middleware/auth.

    // Periksa apakah user memiliki izin untuk modul dan aksi yang diminta
    return this.permissionService.hasPermission(userId, module, action);
  }
}

import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { AuthenticatedUser } from '../../../../../shared/domain/interfaces';
import {
  CurrentUser,
  Public,
} from '../../../../../shared/presentation/http/decorators';
import {
  LoginCommand,
  LogoutCommand,
  RefreshSessionCommand,
  RegisterTenantCommand,
} from '../../../application/commands';
import {
  LoginUseCase,
  LogoutUseCase,
  RefreshSessionUseCase,
  RegisterTenantUseCase,
} from '../../../application/use-cases';
import { InvalidTokenError } from '../../../domain/errors';
import {
  AuthMeResponse,
  AuthSessionResponse,
  LogoutResponse,
} from '../responses';

const REFRESH_TOKEN_COOKIE = 'refresh_token';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly registerTenantUseCase: RegisterTenantUseCase,
    private readonly loginUseCase: LoginUseCase,
    private readonly refreshSessionUseCase: RefreshSessionUseCase,
    private readonly logoutUseCase: LogoutUseCase,
  ) {}

  @Public()
  @Post('register-tenant')
  @HttpCode(HttpStatus.CREATED)
  async registerTenant(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    const command = new RegisterTenantCommand(body);
    const session = await this.registerTenantUseCase.execute(command, {
      userAgent: request.headers['user-agent'],
      ipAddress: request.ip,
    });

    this.setRefreshTokenCookie(
      response,
      session.refreshToken,
      session.refreshTokenExpiresAt,
    );

    return new AuthSessionResponse(
      {
        accessToken: session.accessToken,
        tokenType: 'Bearer',
        expiresInSeconds: session.expiresInSeconds,
        user: {
          ...session.user,
          permissions: [...session.user.permissions],
        },
      },
      'Barbearia cadastrada com sucesso.',
      HttpStatus.CREATED,
    );
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    const command = new LoginCommand(body);
    const session = await this.loginUseCase.execute(command, {
      userAgent: request.headers['user-agent'],
      ipAddress: request.ip,
    });

    this.setRefreshTokenCookie(
      response,
      session.refreshToken,
      session.refreshTokenExpiresAt,
    );

    return new AuthSessionResponse({
      accessToken: session.accessToken,
      tokenType: 'Bearer',
      expiresInSeconds: session.expiresInSeconds,
      user: {
        ...session.user,
        permissions: [...session.user.permissions],
      },
    });
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    const rawRefreshToken = this.extractRefreshCookie(request);
    if (!rawRefreshToken) {
      throw new InvalidTokenError('Refresh token ausente.');
    }

    const command = new RefreshSessionCommand({ refreshToken: rawRefreshToken });
    const session = await this.refreshSessionUseCase.execute(command, {
      userAgent: request.headers['user-agent'],
      ipAddress: request.ip,
    });

    this.setRefreshTokenCookie(
      response,
      session.refreshToken,
      session.refreshTokenExpiresAt,
    );

    return new AuthSessionResponse(
      {
        accessToken: session.accessToken,
        tokenType: 'Bearer',
        expiresInSeconds: session.expiresInSeconds,
        user: {
          ...session.user,
          permissions: [...session.user.permissions],
        },
      },
      'Sessão renovada com sucesso.',
    );
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<LogoutResponse> {
    const rawRefreshToken = this.extractRefreshCookie(request);
    if (rawRefreshToken) {
      const command = new LogoutCommand({ refreshToken: rawRefreshToken });
      await this.logoutUseCase.execute(command);
    }

    response.clearCookie(REFRESH_TOKEN_COOKIE, {
      path: '/api/v1/auth',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });

    return new LogoutResponse();
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): AuthMeResponse {
    return new AuthMeResponse({
      id: user.userId,
      tenantId: user.tenantId,
      role: user.role,
      professionalId: user.professionalId,
      canRegisterPayments: user.canRegisterPayments,
      permissions: [...user.permissions],
    });
  }

  private extractRefreshCookie(request: Request): string | null {
    const cookies = request.cookies as Record<string, unknown> | undefined;
    const token = cookies?.[REFRESH_TOKEN_COOKIE];
    return typeof token === 'string' && token.length > 0 ? token : null;
  }

  private setRefreshTokenCookie(
    response: Response,
    token: string,
    expiresAt: Date,
  ): void {
    response.cookie(REFRESH_TOKEN_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
      expires: expiresAt,
    });
  }
}

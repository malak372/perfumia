import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ConfigService,
} from '@nestjs/config';
import {
  timingSafeEqual,
} from 'node:crypto';

/**
 * Authenticates trusted hardware requests using the configured X-Hardware-Key secret.
 *
 * @author Malak
 */
@Injectable()
export class HardwareKeyGuard
  implements CanActivate
{
  constructor(
    private readonly config: ConfigService,
  ) {}

  /**
   * Validates the X-Hardware-Key request header using a timing-safe comparison.
   */
  canActivate(
    context: ExecutionContext,
  ) {
    const expected =
      this.config.get<string>(
        'HARDWARE_API_KEY',
      );

    if (!expected) {
      throw new ServiceUnavailableException(
        'Hardware API is not configured',
      );
    }

    const request =
      context
        .switchToHttp()
        .getRequest<any>();

    const provided =
      request.headers[
        'x-hardware-key'
      ];

    if (
      typeof provided !==
      'string'
    ) {
      throw new UnauthorizedException(
        'Invalid hardware credentials',
      );
    }

    const a =
      Buffer.from(
        expected,
      );

    const b =
      Buffer.from(
        provided,
      );

    if (
      a.length !==
        b.length ||
      !timingSafeEqual(
        a,
        b,
      )
    ) {
      throw new UnauthorizedException(
        'Invalid hardware credentials',
      );
    }

    return true;
  }
}

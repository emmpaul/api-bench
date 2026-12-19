import {
  createParamDecorator,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { NodeRequest } from '@nestjs/platform-node';
import Big from 'big.js';
import { CoreProcedures } from '../database/core-procedures.js';
import { ApiException } from '../http/api-exception.js';

export interface Session {
  token: string;
  catalogId: number;
  balance: Big;
}

type SessionRequest = NodeRequest & { session?: Session };

const BEARER_TOKEN = /^Bearer +(\S+)$/i;

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly procedures: CoreProcedures) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<SessionRequest>();
    const token = BEARER_TOKEN.exec(request.headers.authorization ?? '')?.[1];
    if (!token) {
      throw new ApiException('invalid_session');
    }
    const session = await this.procedures.getBalance(token);
    if (session.outcome !== 'ok') {
      throw new ApiException('invalid_session');
    }
    request.session = {
      token,
      catalogId: session.catalog_id,
      balance: session.balance ?? new Big(0),
    };
    return true;
  }
}

export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<SessionRequest>().session,
);

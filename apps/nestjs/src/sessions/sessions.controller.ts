import { Body, Controller, Post, Res } from '@nestjs/common';
import { NodeResponse } from '@nestjs/platform-node';
import { CoreProcedures } from '../database/core-procedures.js';
import { formatMoney } from '../http/amounts.js';
import { ApiException } from '../http/api-exception.js';
import {
  ClientKey,
  clientKeySchema,
  sessionRequestSchema,
  type SessionRequestBody,
} from './sessions.schemas.js';

const ATTEMPT_WINDOW_SECONDS = 60;

@Controller('sessions')
export class SessionsController {
  constructor(private readonly procedures: CoreProcedures) {}

  @Post()
  async create(
    @ClientKey({ schema: clientKeySchema }) clientKey: string,
    @Body({ schema: sessionRequestSchema }) body: SessionRequestBody,
    @Res({ passthrough: true }) response: NodeResponse,
  ) {
    const session = await this.procedures.enterCode(
      body.code,
      clientKey,
      body.date,
    );
    if (session.outcome === 'limited') {
      response.setHeader('Retry-After', ATTEMPT_WINDOW_SECONDS);
      throw new ApiException('too_many_attempts');
    }
    if (session.outcome !== 'ok') {
      throw new ApiException('code_refused');
    }
    return {
      token: session.token,
      kind: session.kind,
      balance: session.balance && formatMoney(session.balance),
      expiresAt: session.expires_at.toISOString(),
    };
  }
}

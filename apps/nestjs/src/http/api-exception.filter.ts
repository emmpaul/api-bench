import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { ApiException } from './api-exception.js';

@Catch()
export class ApiExceptionFilter extends BaseExceptionFilter {
  private readonly errors = new Logger(ApiExceptionFilter.name);

  override catch(exception: unknown, host: ArgumentsHost) {
    super.catch(this.toApiException(exception), host);
  }

  private toApiException(exception: unknown) {
    if (exception instanceof ApiException) {
      return exception;
    }
    if (exception instanceof URIError) {
      return new ApiException('invalid_request');
    }
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    if (status >= 500) {
      this.errors.error(exception);
      return new ApiException('internal_error');
    }
    return new ApiException(status === 404 ? 'not_found' : 'invalid_request');
  }
}

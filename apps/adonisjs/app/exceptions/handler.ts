import { ApiException } from '#exceptions/api_exception'
import { ExceptionHandler, type HttpContext } from '@adonisjs/core/http'
import type { HttpError } from '@adonisjs/core/types/http'
import { errors } from '@vinejs/vine'

export default class HttpExceptionHandler extends ExceptionHandler {
  protected shouldReport(error: HttpError) {
    return error.status >= 500 && super.shouldReport(error)
  }

  async handle(error: unknown, ctx: HttpContext) {
    return super.handle(this.#toApiException(error), ctx)
  }

  #toApiException(error: unknown) {
    if (error instanceof ApiException) {
      return error
    }
    if (error instanceof errors.E_VALIDATION_ERROR) {
      const fields = error.messages.map(({ field }: { field: string }) => field)
      return new ApiException('invalid_request', `Entrée invalide : ${fields.join(', ')}.`)
    }
    const { status = 500 } = this.toHttpError(error)
    if (status >= 500) {
      return new ApiException('internal_error')
    }
    return new ApiException(status === 404 ? 'not_found' : 'invalid_request')
  }
}

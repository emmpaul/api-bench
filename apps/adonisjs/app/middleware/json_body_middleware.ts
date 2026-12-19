import { ApiException } from '#exceptions/api_exception'
import { inject } from '@adonisjs/core'
import BodyParserMiddleware from '@adonisjs/core/bodyparser_middleware'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

@inject()
export default class JsonBodyMiddleware {
  constructor(private bodyParser: BodyParserMiddleware) {}

  async handle(ctx: HttpContext, next: NextFn) {
    const isReadable = await this.bodyParser
      .handle(ctx, async () => {})
      .then(
        () => true,
        () => false
      )
    if (!isReadable || !ctx.request.raw()) {
      throw new ApiException('invalid_request')
    }
    return next()
  }
}

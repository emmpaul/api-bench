import { defineConfig } from '@adonisjs/core/http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { ApiException } from '#exceptions/api_exception'

export const http = defineConfig({
  router: {
    matcher: 'tree',
  },
  qs: {
    parse: { comma: false },
  },
  onBadUrl(_request: IncomingMessage, response: ServerResponse) {
    const { status, body } = new ApiException('invalid_request')
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
    response.end(JSON.stringify(body))
  },
})

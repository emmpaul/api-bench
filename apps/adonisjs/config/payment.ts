import env from '#start/env'

export default {
  url: env.get('PAYMENT_URL'),
  timeoutMilliseconds: 3_000,
}

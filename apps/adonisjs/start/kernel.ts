import router from '@adonisjs/core/services/router'
import server from '@adonisjs/core/services/server'

server.errorHandler(() => import('#exceptions/handler'))

server.use([() => import('#middleware/force_json_response_middleware')])

export const middleware = router.named({
  customerSession: () => import('#middleware/customer_session_middleware'),
  jsonBody: () => import('#middleware/json_body_middleware'),
})

import { controllers } from '#generated/controllers'
import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'

router.get('ping', () => ({ status: 'ok' }))
router.post('sessions', [controllers.Sessions, 'store']).use(middleware.jsonBody())
router.get('categories', [controllers.Categories, 'index'])

router
  .group(() => {
    router.get('products', [controllers.Products, 'index'])
    router.get('products/:id', [controllers.Products, 'show'])
    router.get('orders/:number', [controllers.Orders, 'show'])
    router
      .group(() => {
        router.put('cart', [controllers.Carts, 'update'])
        router.post('checkout', [controllers.Orders, 'store'])
        router.post('bookings', [controllers.Bookings, 'store'])
      })
      .use(middleware.jsonBody())
  })
  .use(middleware.customerSession())

import env from '#start/env'
import { defineConfig, drivers, store } from '@adonisjs/cache'

const MAX_CACHED_ENTRIES = 5_000

const cacheConfig = defineConfig({
  default: 'memory',
  ttl: `${env.get('CATALOG_CACHE_SECONDS')}s`,
  stores: {
    memory: store().useL1Layer(drivers.memory({ maxItems: MAX_CACHED_ENTRIES, serialize: false })),
  },
})

export default cacheConfig

declare module '@adonisjs/cache/types' {
  interface CacheStores extends InferStores<typeof cacheConfig> {}
}

import env from '#start/env'
import { defineConfig } from '@adonisjs/lucid'

const dbConfig = defineConfig({
  connection: 'core',
  connections: {
    core: {
      client: 'mssql',
      connection: {
        server: env.get('CORE_DB_HOST'),
        port: env.get('CORE_DB_PORT'),
        user: env.get('CORE_DB_USER'),
        password: env.get('CORE_DB_PASSWORD'),
        database: env.get('CORE_DB_DATABASE'),
        options: { encrypt: true, trustServerCertificate: true },
      },
      pool: { min: 0, max: env.get('CORE_DB_POOL') },
    },
  },
})

export default dbConfig

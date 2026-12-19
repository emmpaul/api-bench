import { defineConfig } from '@adonisjs/core/bodyparser'

const bodyParserConfig = defineConfig({
  allowedMethods: ['POST', 'PUT'],
  json: {
    types: ['application/json'],
    convertEmptyStringsToNull: false,
    trimWhitespaces: false,
  },
  form: { types: [] },
  raw: { types: [] },
  multipart: { types: [] },
})

export default bodyParserConfig

import { serve } from '@hono/node-server'
import { crearApp } from './app.ts'

serve({ fetch: crearApp({ db: 'mesa.db' }).fetch, port: 3000 })

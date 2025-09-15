import { Hono } from 'hono'

const app = new Hono()

app.get('/', (c) => {
    return c.text('Hello from Hono!')
})

app.get('/api/health', (c) => {
    return c.json({ status: 'OK', timestamp: new Date().toISOString() })
})

console.log('🚀 Starting Hono server...')

export default {
    port: 3000,
    fetch: app.fetch,
}

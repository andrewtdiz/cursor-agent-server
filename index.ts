import { Hono } from 'hono'

const app = new Hono()

app.get('/', (c) => {
    return c.text('Hello from Hono!')
})

app.post('/commands', async (c) => {
    try {
        const body = await c.req.json()
        const { command } = body

        if (!command || typeof command !== 'string') {
            return c.json({ error: 'Command is required and must be a string' }, 400)
        }

        const proc = Bun.spawn(command.split(' '), {
            stdout: 'pipe',
            stderr: 'pipe',
        })

        const stdout = await new Response(proc.stdout).text()
        const stderr = await new Response(proc.stderr).text()
        const exitCode = await proc.exited

        return c.json({
            stdout,
            stderr,
            exitCode,
            command
        })
    } catch (error) {
        return c.json({
            error: 'Failed to execute command',
            message: error instanceof Error ? error.message : 'Unknown error'
        }, 500)
    }
})

app.post('/cursor-agent', async (c) => {
    try {
        const body = await c.req.json()
        const { prompt, project } = body

        if (!prompt || typeof prompt !== 'string') {
            return c.json({ error: 'Prompt is required and must be a string' }, 400)
        }

        const spawnOptions: any = {
            stdout: 'pipe',
            stderr: 'pipe',
        }

        if (project && typeof project === 'string') {
            spawnOptions.cwd = project
        }

        const proc = Bun.spawn(['cursor-agent', '-p', prompt], spawnOptions)

        const stdout = await new Response(proc.stdout).text()
        const stderr = await new Response(proc.stderr).text()
        const exitCode = await proc.exited

        return c.json({
            stdout,
            stderr,
            exitCode,
            prompt,
            project: project || null
        })
    } catch (error) {
        return c.json({
            error: 'Failed to execute cursor-agent',
            message: error instanceof Error ? error.message : 'Unknown error'
        }, 500)
    }
})

console.log('🚀 Starting Hono server...')

export default {
    port: 3000,
    fetch: app.fetch,
}

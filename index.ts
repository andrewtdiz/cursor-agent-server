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

app.post('/cursor-agent/stream', async (c) => {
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

        c.header('Content-Type', 'text/event-stream')
        c.header('Cache-Control', 'no-cache')
        c.header('Connection', 'keep-alive')
        c.header('Access-Control-Allow-Origin', '*')

        const proc = Bun.spawn(['cursor-agent', '-p', prompt], spawnOptions)

        const stream = new ReadableStream({
            async start(controller) {
                try {
                    const encoder = new TextEncoder()

                    controller.enqueue(encoder.encode('data: ' + JSON.stringify({ type: 'start', prompt, project }) + '\n\n'))

                    const reader = proc.stdout.getReader()

                    while (true) {
                        const { done, value } = await reader.read()
                        if (done) break

                        const chunk = new TextDecoder().decode(value)
                        controller.enqueue(encoder.encode(`event: output\ndata: ${chunk}\n\n`))
                    }

                    const exitCode = await proc.exited
                    const stderr = await new Response(proc.stderr).text()

                    controller.enqueue(encoder.encode(`event: done\ndata: ${JSON.stringify({
                        exitCode,
                        stderr,
                        prompt,
                        project: project || null
                    })}\n\n`))

                    controller.close()
                } catch (error) {
                    const encoder = new TextEncoder()
                    controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({
                        error: 'Stream error',
                        message: error instanceof Error ? error.message : 'Unknown error'
                    })}\n\n`))
                    controller.close()
                }
            }
        })

        return new Response(stream)
    } catch (error) {
        return c.json({
            error: 'Failed to start cursor-agent stream',
            message: error instanceof Error ? error.message : 'Unknown error'
        }, 500)
    }
})

console.log('🚀 Starting Hono server...')

export default {
    port: 3000,
    fetch: app.fetch,
}

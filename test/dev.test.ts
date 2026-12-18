import assert from 'node:assert/strict'
import { it } from 'vitest'
import { serializeBuilds } from '../src/helpers/dev'

it('edits during a failed build trigger one retry after it stops', async () => {
  const events: string[] = []
  let resume!: () => void
  const paused = new Promise<void>((resolve) => { resume = resolve })
  const run = serializeBuilds(async () => {
    events.push('start')
    if (events.length === 1) {
      await paused
      throw new Error('invalid frame')
    }
    events.push('done')
  }, () => events.push('failed'))

  const first = run()
  await Promise.all([run(), run(), run()])
  assert.deepEqual(events, ['start'])
  resume()
  await first
  assert.deepEqual(events, ['start', 'failed', 'start', 'done'])
  await run()
  assert.deepEqual(events.slice(-2), ['start', 'done'])
})

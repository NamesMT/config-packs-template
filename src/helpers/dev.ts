import { subscribe } from '@parcel/watcher'
import { rocketAssemble } from 'config-rocket'
import { join } from 'pathe'
import { buildDirectory } from './fs'
import { logger } from './logger'

export interface StartDevelopmentCycleOptions {
  /**
   * Path to the target dev subject directory (frame and config)
   */
  targetDevSubject: string

  /**
   * Path to the fuel directory
   */
  fuelDir: string

  /**
   * Path to the dev directory
   */
  devDir: string

  /**
   * Whether to clean the dev directory upon `assemble` triggers
   */
  cleanOnReassemble?: boolean
}
export async function startDevelopmentCycle(options: StartDevelopmentCycleOptions) {
  const {
    targetDevSubject,
    fuelDir,
    devDir,
    cleanOnReassemble,
  } = options

  let initial = true
  const assemble = serializeBuilds(async () => {
    const build = async (outDir: string) => {
      await rocketAssemble({
        frameDir: join(targetDevSubject, 'frame'),
        fuelDir,
        outDir,
      })
    }
    if (initial || cleanOnReassemble)
      await buildDirectory(devDir, build)
    else
      await build(devDir)
    initial = false
    logger.success('Assemble done successfully.')
  }, error => logger.error('Assembly failed', error))

  let timer: ReturnType<typeof setTimeout> | undefined
  const onChange = (error: Error | null) => {
    if (error)
      return logger.error('Watch failed', error)

    clearTimeout(timer)
    timer = setTimeout(assemble, 250)
  }

  const target = await subscribe(targetDevSubject, onChange)
  try {
    const fuel = await subscribe(fuelDir, onChange)
    await assemble()
    return async () => {
      clearTimeout(timer)
      await Promise.all([target.unsubscribe(), fuel.unsubscribe()])
    }
  }
  catch (error) {
    await target.unsubscribe()
    throw error
  }
}

// A running assembly cannot be cancelled. Collapse edits during it into one follow-up.
export function serializeBuilds(build: () => Promise<void>, onError: (error: unknown) => void) {
  let running = false
  let pending = false
  return async () => {
    pending = true
    if (running)
      return

    running = true
    try {
      while (pending) {
        pending = false
        try {
          await build()
        }
        catch (error) {
          onError(error)
        }
      }
    }
    finally {
      running = false
    }
  }
}

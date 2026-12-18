import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'

/** Stage clean builds on the destination filesystem so a failed build leaves usable output. */
export async function buildDirectory(target: string, build: (directory: string) => Promise<void>) {
  const parent = dirname(target)
  await mkdir(parent, { recursive: true })
  const temp = await mkdtemp(join(parent, '.config-build-'))
  const next = join(temp, 'next')
  const previous = join(temp, 'previous')
  let keepBackup = false
  try {
    await mkdir(next)
    await build(next)
    let moved = false
    try {
      await rename(target, previous)
      moved = true
    }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
        throw error
    }

    try {
      await rename(next, target)
    }
    catch (error) {
      if (moved) {
        try {
          await rename(previous, target)
        }
        catch (restoreError) {
          keepBackup = true
          throw new AggregateError([error, restoreError], `Restore the previous build from ${previous}`)
        }
      }
      throw error
    }
  }
  finally {
    if (!keepBackup)
      await rm(temp, { recursive: true, force: true })
  }
}

import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, it } from 'vitest'
import { buildDirectory } from '../src/helpers/fs'

let root: string
let output: string
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'pack-build-'))
  output = join(root, 'dist')
  await buildDirectory(output, dir => writeFile(join(dir, 'old'), 'good'))
})
afterEach(async () => rm(root, { recursive: true, force: true }))

it('keeps the last good output after a partial build', async () => {
  await assert.rejects(buildDirectory(output, async (dir) => {
    await writeFile(join(dir, 'partial'), 'new')
    throw new Error('bad config')
  }), /bad config/)
  assert.equal(await readFile(join(output, 'old'), 'utf8'), 'good')
  assert.deepEqual(await readdir(root), ['dist'])
})

it('replaces stale files after success', async () => {
  await buildDirectory(output, dir => writeFile(join(dir, 'new'), 'done'))
  assert.deepEqual(await readdir(output), ['new'])
  assert.deepEqual(await readdir(root), ['dist'])
})

it('restores the previous directory if the staged directory disappears', async () => {
  await assert.rejects(buildDirectory(output, dir => rm(dir, { recursive: true })), /ENOENT/)
  assert.equal(await readFile(join(output, 'old'), 'utf8'), 'good')
  assert.deepEqual(await readdir(root), ['dist'])
})

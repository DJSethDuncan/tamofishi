import { describe, test, expect, vi } from 'vitest'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { createContext, runInContext } from 'vm'

const __dir = dirname(fileURLToPath(import.meta.url))

function loadExport(window, document = {}) {
  const ctx = createContext({ window, document, JSON, Promise, URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }, Blob: class {} })
  const code = readFileSync(join(__dir, '../src/js/export.js'), 'utf8')
  runInContext(code.replace(/\bconst\b/g, 'var'), ctx)
  return ctx
}

const nativeWindow = (Filesystem, Share) => ({
  Capacitor: { isNativePlatform: () => true, Plugins: { Filesystem, Share } },
})

describe('tankFileName', () => {
  test('defaults a blank name and strips path characters', () => {
    const { tankFileName } = loadExport({})
    expect(tankFileName('  ')).toBe('Tamofishi-my-tank.json')
    expect(tankFileName('reef/tank:2')).toBe('Tamofishi-reef-tank-2.json')
  })
})

describe('exportTank on native', () => {
  test('writes the file to the cache dir and opens the share sheet with it', async () => {
    const writeFile = vi.fn(async () => ({ uri: 'file:///cache/Tamofishi-reef.json' }))
    const share = vi.fn(async () => ({}))
    const { exportTank } = loadExport(nativeWindow({ writeFile }, { share }))

    await exportTank('reef', [{ type: 'fish' }])

    expect(writeFile).toHaveBeenCalledWith({
      path: 'Tamofishi-reef.json',
      data: JSON.stringify([{ type: 'fish' }], null, 2),
      directory: 'CACHE',
      encoding: 'utf8',
    })
    expect(share).toHaveBeenCalledWith({ title: 'Tamofishi-reef.json', files: ['file:///cache/Tamofishi-reef.json'] })
  })

  test('treats closing the share sheet as a normal outcome', async () => {
    const { exportTank } = loadExport(nativeWindow(
      { writeFile: async () => ({ uri: 'file:///x' }) },
      { share: async () => { throw new Error('Share canceled') } },
    ))
    await expect(exportTank('reef', [])).resolves.toBeUndefined()
  })

  test('surfaces real share failures', async () => {
    const { exportTank } = loadExport(nativeWindow(
      { writeFile: async () => ({ uri: 'file:///x' }) },
      { share: async () => { throw new Error('Error sharing item') } },
    ))
    await expect(exportTank('reef', [])).rejects.toThrow('Error sharing item')
  })
})

describe('exportTank in the browser', () => {
  test('downloads the file through a link', async () => {
    const a = { click: vi.fn() }
    const { exportTank } = loadExport({}, { createElement: () => a })

    await exportTank('reef', [])

    expect(a.download).toBe('Tamofishi-reef.json')
    expect(a.click).toHaveBeenCalled()
  })

  test('rejects instead of throwing when the download fails', async () => {
    const { exportTank } = loadExport({}, { createElement: () => { throw new Error('no DOM') } })
    await expect(exportTank('reef', [])).rejects.toThrow('no DOM')
  })
})

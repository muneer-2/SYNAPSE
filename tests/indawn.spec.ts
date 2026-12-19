import { read } from './db'
import { test, expect } from '@playwright/test'
import type { NeuronRecord } from '../src/storage'

const canvas = (name: string) => JSON.stringify({ neurons: [{ id: 'root', name, type: 'root', parentId: null, collapsed: false, position: { x: 400, y: 300 } }] })

test('adds In Dawn books and levels to the selected neuron without duplicates', async ({ page }) => {
  await page.addInitScript(raw => localStorage.setItem('synapse.canvas.v2', raw), canvas('المنطق'))
  await page.goto('/')
  await page.locator('.body').first().click()
  await page.getByLabel('Books from In Dawn · كتب من الفجر').click()
  const dialog = page.getByRole('dialog', { name: 'كتب من الفجر · Books from In Dawn' })
  await expect(dialog.locator('.indawn-title')).toHaveText('المنطق')
  await expect(dialog.getByRole('link', { name: 'افتح المسار في الفجر ↗' })).toHaveAttribute('href', 'https://indawn.org/knowledge/thinking-sciences/logic')

  await dialog.getByRole('button', { name: 'أضف المستوى (2)' }).first().click()
  await expect(dialog.getByRole('button', { name: 'المستوى مضاف ✓' })).toHaveCount(1)
  await dialog.getByRole('button', { name: 'أضف A rulebook for arguments' }).click()
  await expect(dialog.getByRole('button', { name: 'مضاف: A rulebook for arguments' })).toBeDisabled()

  await dialog.getByRole('searchbox').fill('ابن خلدون')
  await expect(dialog.getByRole('button', { name: 'أضف مقدمة ابن خلدون' })).toBeVisible()
  await dialog.getByRole('button', { name: 'إغلاق' }).click()
  await expect(dialog).toBeHidden()

  await expect.poll(async () => (await read(page)).neurons.length).toBe(5)
  const neurons: NeuronRecord[] = (await read(page)).neurons
  const level = neurons.find(n => n.type === 'level')!
  expect(level).toMatchObject({ name: 'المستوى الثاني', parentId: 'root' })
  expect(neurons.filter(n => n.parentId === level.id).map(n => n.name)).toEqual(['A concise introduction to logic', 'المنطق'])
  expect(neurons.find(n => n.name === 'A rulebook for arguments')).toMatchObject({ type: 'book', parentId: 'root', author: 'Anthony Weston' })

  await page.locator('.react-flow__node[data-id="root"] .body').click()
  await page.getByLabel('Books from In Dawn · كتب من الفجر').click()
  await expect(dialog.getByRole('button', { name: 'المستوى مضاف ✓' })).toHaveCount(2)
})

test('suggests a related path when the exact science has no books yet', async ({ page }) => {
  await page.addInitScript(raw => localStorage.setItem('synapse.canvas.v2', raw), canvas('علم النفس'))
  await page.goto('/')
  await page.locator('.body').first().click()
  await page.getByLabel('Books from In Dawn · كتب من الفجر').click()
  await expect(page.locator('.indawn-title')).toHaveText('محاولة لدراسة علم النفس')
})

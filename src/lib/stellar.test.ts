import { describe, expect, it } from 'vitest'
import { fromStroops, toStroops } from './amounts'

describe('XLM amount conversion', () => {
  it('converts XLM to integer stroops', () => {
    expect(toStroops(12.3456789)).toBe(123456789n)
  })

  it('converts stroops to display XLM', () => {
    expect(fromStroops(750000000n)).toBe(75)
  })
})

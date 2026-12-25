import { describe, expect, it } from 'vitest'
import { regionCrop, regionSquare, squareAround, squareBetween } from './regions'

const photo = { width: 800, height: 400 }

describe('squareBetween', () => {
  it('is a square on screen, as long as the longest side of the drag', () => {
    expect(squareBetween({ x: 80, y: 40 }, { x: 240, y: 60 }, photo)).toEqual({ x: 0.1, y: 0.1, width: 0.2, height: 0.4 })
  })

  it('can be drawn in any direction', () => {
    expect(squareBetween({ x: 240, y: 200 }, { x: 80, y: 190 }, photo)).toEqual({ x: 0.1, y: 0.1, width: 0.2, height: 0.4 })
  })

  it('stays a square, and inside the photo, when the pointer leaves it', () => {
    expect(squareBetween({ x: 700, y: 100 }, { x: 2000, y: 900 }, photo)).toEqual({ x: 0.875, y: 0.25, width: 0.125, height: 0.25 })
  })
})

describe('squareAround', () => {
  it('takes a fifth of the short side unless told otherwise', () => {
    expect(squareAround({ x: 400, y: 200 }, photo)).toEqual({ x: 0.45, y: 0.4, width: 0.1, height: 0.2 })
    expect(squareAround({ x: 400, y: 200 }, photo, 200)).toEqual({ x: 0.375, y: 0.25, width: 0.25, height: 0.5 })
  })

  it('moves to fit in the photo, and is never larger than it', () => {
    expect(squareAround({ x: 0, y: 400 }, photo)).toEqual({ x: 0, y: 0.8, width: 0.1, height: 0.2 })
    expect(squareAround({ x: 400, y: 0 }, photo, 5000)).toEqual({ x: 0.25, y: 0, width: 0.5, height: 1 })
  })
})

describe('regionSquare', () => {
  it('gives back the square a region came from', () => {
    expect(regionSquare(squareAround({ x: 300, y: 150 }, photo, 100), photo)).toEqual({ centre: { x: 300, y: 150 }, side: 100 })
  })
})

describe('regionCrop', () => {
  it('scales the photo until the region fills the frame', () => {
    expect(regionCrop({ x: 0.25, y: 0.5, width: 0.125, height: 0.25 })).toEqual({ x: -2, y: -2, width: 8, height: 4 })
  })
})

/**
 * Squares drawn on a photo to say who is who. They are stored as fractions of the photo, so they
 * hold at any size it is shown at; the functions that make them work in the pixels it is drawn with.
 */

/**
 * The part of a photo that shows a person: its top-left corner and its size, from 0 to 1, across
 * and down the photo. It is a square on screen, so `width` and `height` only match in square photos.
 */
export interface MediaRegion {
  x: number
  y: number
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

/** Side of the square that a click makes, next to the short side of the photo. */
const DEFAULT_SIDE = 0.2
/** Smallest side, in pixels. A shorter drag counts as a click. */
export const MIN_SIDE = 12

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), Math.max(max, 0))
/** Five decimals are a tenth of a pixel in a photo 10,000 pixels wide. */
const round = (value: number) => Math.round(value * 1e5) / 1e5

function toRegion(corner: Point, side: number, photo: Size): MediaRegion {
  return {
    x: round(corner.x / photo.width),
    y: round(corner.y / photo.height),
    width: round(side / photo.width),
    height: round(side / photo.height)
  }
}

/** The square with a corner at `from` that follows the pointer to `to`, without leaving the photo. */
export function squareBetween(from: Point, to: Point, photo: Size): MediaRegion {
  const left = to.x < from.x
  const up = to.y < from.y
  const room = Math.min(left ? from.x : photo.width - from.x, up ? from.y : photo.height - from.y)
  const side = clamp(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)), room)
  return toRegion({ x: left ? from.x - side : from.x, y: up ? from.y - side : from.y }, side, photo)
}

/** The square centred on a point, moved as needed to stay inside the photo. */
export function squareAround(centre: Point, photo: Size, side = Math.min(photo.width, photo.height) * DEFAULT_SIDE): MediaRegion {
  const fitted = Math.min(Math.max(side, MIN_SIDE), photo.width, photo.height)
  return toRegion({
    x: clamp(centre.x - fitted / 2, photo.width - fitted),
    y: clamp(centre.y - fitted / 2, photo.height - fitted)
  }, fitted, photo)
}

/** Centre and side of a region, in pixels of the photo. */
export function regionSquare(region: MediaRegion, photo: Size): { centre: Point, side: number } {
  return {
    centre: { x: (region.x + region.width / 2) * photo.width, y: (region.y + region.height / 2) * photo.height },
    side: region.width * photo.width
  }
}

/**
 * How to place the whole photo so that the region fills a square frame: position and size as
 * multiples of the frame's side. The proportions of the photo come out right without knowing them,
 * because the region is a square.
 */
export function regionCrop(region: MediaRegion): MediaRegion {
  return {
    x: -region.x / region.width,
    y: -region.y / region.height,
    width: 1 / region.width,
    height: 1 / region.height
  }
}

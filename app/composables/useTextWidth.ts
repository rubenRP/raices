import { estimateTextWidth, type MeasureText } from '#shared/utils/tree/view'

let context: CanvasRenderingContext2D | null = null
let family = 'sans-serif'
const fontReady = ref(false)

/**
 * Measures text in the UI font on a canvas, for SVG labels that cannot wrap or clip themselves.
 * Until the web font has loaded it returns the average-glyph estimate; the font loading is
 * reactive, so computed labels lay themselves out again once it is ready.
 */
export function useTextWidth(): MeasureText {
  if (!context) {
    context = document.createElement('canvas').getContext('2d')
    family = getComputedStyle(document.documentElement).getPropertyValue('--font-sans').trim() || family
    const probe = `600 12px ${family}`
    if (document.fonts.check(probe, 'Áá')) {
      fontReady.value = true
    } else {
      // If the font fails, SVG text falls back like the canvas does, so measure either way.
      const ready = () => {
        fontReady.value = true
      }
      document.fonts.load(probe, 'Áá').then(ready, ready)
    }
  }
  return (text, fontSize, fontWeight) => {
    if (!context || !fontReady.value) return estimateTextWidth(text, fontSize, fontWeight)
    context.font = `${fontWeight} ${fontSize}px ${family}`
    return context.measureText(text).width
  }
}

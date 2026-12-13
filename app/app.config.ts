export default defineAppConfig({
  ui: {
    colors: {
      primary: 'rubrica',
      secondary: 'ferrogalica',
      neutral: 'papel'
    },
    // "Registro" look: hairline rules on paper instead of floating cards.
    card: {
      slots: {
        root: 'rounded-sm',
        header: 'font-display'
      },
      variants: {
        variant: {
          outline: { root: 'bg-elevated ring ring-default divide-y divide-default' }
        }
      }
    },
    button: {
      slots: { base: 'font-semibold' }
    },
    badge: {
      slots: { base: 'font-semibold' }
    }
  }
})

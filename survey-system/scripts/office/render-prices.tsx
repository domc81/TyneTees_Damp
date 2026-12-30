/**
 * Static HTML of the admin Price book with draft changes, then with the confirm dialog open.
 *   npx tsx scripts/office/render-prices.tsx <out.html> [dark|light]
 * Replace <!--CSS--> with the app's compiled stylesheet to view it.
 */
import { props } from './prices-fixtures'
import { writeFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { PriceBookView } from '../../src/components/prices/PriceBookView'

const [out, theme = 'dark'] = process.argv.slice(2)
if (!out) throw new Error('usage: render-prices.tsx <out.html> [dark|light]')

const page = (confirmOpen: boolean) =>
  renderToStaticMarkup(<main className="p-4 lg:p-8">{PriceBookView(props({ confirmOpen }))}</main>)

// The dialog is position:fixed, so it gets its own frame below the page.
writeFileSync(
  out,
  `<!doctype html><html data-theme="${theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><!--CSS--></head><body>${page(false)}<div style="position:relative;height:100vh;transform:translateZ(0);overflow:hidden">${page(true)}</div></body></html>`
)
console.log(out)

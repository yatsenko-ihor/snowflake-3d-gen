import './style.css'
import { drawIcons } from './core/icons'
import { initThemes, theme } from './core/theme'
import { initLanguages } from './core/i18n'
import { startSnowfall } from './ui/snowfall'
import { canvas, ctx, clear, layout, sheetQuery } from './core/canvas'
import { createGrowth } from './ui/growth'
import { createHandles } from './ui/handles'
import { createPanel } from './ui/panel'
import snowflake from './methods/snowflake'
import { armReach, isGenerated, loopRing } from './core/geometry'
import { generateSCAD } from './core/openscad'
import { generatePolygons } from './core/polygons'
import { polygonsToStl } from './core/model3d'
import { generateSVG } from './core/svg'
import { serialize } from './core/share'
import { download } from './ui/download'
import { renderPNG } from './ui/png'
import { createMenu } from './ui/menu'
import { initOpenModel } from './ui/open-model'
import { createScreens } from './ui/screens'

drawIcons()
initThemes(document.getElementById('theme-switch'))
initLanguages(document.getElementById('lang-switch'))
startSnowfall(document.getElementById('snow'))

// shared by the panel and the drag handles
const state = {
    params: snowflake.params,
    selected: 0,
    tab: 'shape',
    collapsed: sheetQuery.matches, // on a small screen the snowflake comes first
    replace(params) {
        this.params = snowflake.params = params
        this.selected = 0
    },
    changed: () => renderPanel(),
}
const renderPanel = createPanel(document.getElementById('panel'), state)
const drawHandles = createHandles(state)
const growth = createGrowth(document.getElementById('grow'), canvas)

const screens = createScreens(state)

// what the canvas shows now: it is drawn again only when this changes
let drawn = ''

function frame() {
    requestAnimationFrame(frame)
    const progress = growth()
    // the other screens cover the canvas
    if (document.body.dataset.screen !== 'edit') return screens.grow(progress)
    const p = state.params
    const { area, key } = layout()
    const next = `${key} ${progress} ${state.selected} ${theme.loopColor} ${JSON.stringify(p)}`
    if (next === drawn) return
    drawn = next
    // the top of the loop or the end of the arm, whichever is farther
    const ring = loopRing(p)
    const reach = Math.max(armReach(p), ...(ring?.outer.map(([x, y]) => Math.hypot(x, y)) ?? []))
    clear(area, reach * 1.07)
    snowflake.draw(ctx, p, progress)
    if (progress === 1 && !isGenerated(p)) drawHandles(ctx)
}
frame()

initOpenModel(
    document.getElementById('open-model'),
    document.getElementById('model-file'),
    document.getElementById('notice'),
    (params) => {
        state.replace(params)
        state.changed()
        screens.refresh()
    }
)

const about = document.getElementById('about')
document.getElementById('open-about').addEventListener('click', () => about.showModal())
// a click on the dialog itself is a click on the backdrop around it
about.addEventListener('click', (e) => {
    if (e.target === about || e.target.closest('[data-close]')) about.close()
})

createMenu(document.getElementById('export'), document.getElementById('export-list'), {
    json: () =>
        download(`${snowflake.name}.json`, serialize(state.params), 'application/json'),
    stl: () =>
        download(`${snowflake.name}.stl`, polygonsToStl(generatePolygons(state.params), state.params.height)),
    scad: () => download(`${snowflake.name}.scad`, generateSCAD(state.params)),
    png: async () =>
        download(`${snowflake.name}.png`, await renderPNG(state.params), 'image/png'),
    svg: () =>
        download(`${snowflake.name}.svg`, generateSVG(state.params), 'image/svg+xml'),
})

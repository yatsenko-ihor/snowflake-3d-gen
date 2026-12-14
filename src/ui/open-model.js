// The "open" button: reads a model from a JSON file
import { t } from '../core/i18n.js'
import { parseModel } from '../core/share.js'

export function initOpenModel(button, input, notice, open) {
    let hide = 0

    function say(key) {
        notice.textContent = t(key)
        notice.hidden = false
        clearTimeout(hide)
        hide = setTimeout(() => (notice.hidden = true), 4000)
    }

    button.addEventListener('click', () => input.click())
    input.addEventListener('change', async () => {
        const [file] = input.files
        // the same file can be chosen again
        input.value = ''
        if (!file) return
        try {
            // a model is a few kilobytes
            if (file.size > 100_000) throw new RangeError('too large')
            open(parseModel(await file.text()))
            say('opened')
        } catch {
            say('openError')
        }
    })
}

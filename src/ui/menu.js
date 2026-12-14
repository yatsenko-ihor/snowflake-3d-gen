// A button that opens a list of actions; closes on choice, outside click, Escape
export function createMenu(button, list, actions) {
    const toggle = (open) => {
        list.hidden = !open
        button.setAttribute('aria-expanded', open)
    }
    button.addEventListener('click', () => toggle(list.hidden))
    list.addEventListener('click', (e) => {
        const name = e.target.closest('[data-action]')?.dataset.action
        if (!name) return
        toggle(false)
        actions[name]()
    })
    document.addEventListener('pointerdown', (e) => {
        if (!button.parentElement.contains(e.target)) toggle(false)
    })
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') toggle(false)
    })
}

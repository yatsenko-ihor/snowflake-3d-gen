// The "i" popup of the method 'photo': what the method is, and the photographs the
// crystals are traced from, as a slider. The button under the slider shows the
// crystals of the photograph that is on screen.
import { t } from '../core/i18n.js'
import { icon } from '../core/icons.js'
import { photoSets } from '../core/photo.js'

const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

// pictures: { name of a set: address of its photograph }
export function photoInfoHtml(pictures) {
    const names = Object.keys(photoSets).filter((name) => pictures[name])
    const slides = names.map((name, i) => `<figure data-slide="${name}">
            <img src="${escape(pictures[name])}" alt="${escape(t(`phset_${name}`))}" loading="lazy" draggable="false">
            <figcaption>${escape(t(`phset_${name}`))} · ${i + 1} / ${names.length}</figcaption></figure>`)
    return `<header><h2>${escape(t('photoInfoTitle'))}</h2>
            <button type="button" data-close aria-label="${t('close')}">${icon('close')}</button></header>
        <p>${escape(t('photoInfo1'))}</p>
        <div class="photo-slider" tabindex="0" aria-label="${escape(t('photoInfoPhotos'))}">${slides.join('')}</div>
        <div class="photo-nav">
            <button type="button" data-slide-step="-1" aria-label="${escape(t('photoInfoPrev'))}">${icon('chevronLeft')}</button>
            <button type="button" data-use>${escape(t('photoInfoUse'))}</button>
            <button type="button" data-slide-step="1" aria-label="${escape(t('photoInfoNext'))}">${icon('chevronRight')}</button>
        </div>
        <p>${escape(t('photoInfo2'))}</p>
        <p>${escape(t('photoInfo3'))}</p>
        <p><a href="${escape(t('photoWikiUrl'))}" target="_blank" rel="noopener noreferrer">${escape(t('photoWiki'))}</a></p>`
}

// `use(name)` is called with the set of the photograph on screen; `first` is the set to open on
export function openPhotoInfo(pictures, use, first) {
    const dialog = document.createElement('dialog')
    dialog.className = 'formula-help'
    dialog.innerHTML = photoInfoHtml(pictures)
    const slider = dialog.querySelector('.photo-slider')
    const slides = [...slider.children]
    // the photograph nearest to the middle of the slider
    const current = () => Math.min(slides.length - 1, Math.max(0, Math.round(slider.scrollLeft / (slider.clientWidth || 1))))
    const show = (i, smooth = true) =>
        slides[Math.min(slides.length - 1, Math.max(0, i))]?.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'nearest', inline: 'center' })
    dialog.addEventListener('click', (e) => {
        const step = e.target.closest('[data-slide-step]')
        if (step) return show(current() + Number(step.dataset.slideStep))
        const chosen = e.target.closest('[data-use]')
        if (chosen) use?.(slides[current()].dataset.slide)
        // a click on the dialog itself is a click on the backdrop around it
        if (chosen || e.target === dialog || e.target.closest('[data-close]')) dialog.close()
    })
    slider.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        show(current() + (e.key === 'ArrowRight' ? 1 : -1))
    })
    dialog.addEventListener('close', () => dialog.remove())
    document.body.append(dialog)
    dialog.showModal()
    show(slides.findIndex((slide) => slide.dataset.slide === first), false)
}

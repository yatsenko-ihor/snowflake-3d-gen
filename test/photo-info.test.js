import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dictionaries } from '../src/core/i18n.js'
import { photoSets } from '../src/core/photo.js'
import { photoInfoHtml } from '../src/ui/photo-info.js'

const names = Object.keys(photoSets)

test('the popup has a slide for every set and no missing texts', () => {
    const html = photoInfoHtml(Object.fromEntries(names.map((name) => [name, `${name}.jpg`])))
    for (const name of names) assert.ok(html.includes(`data-slide="${name}"`) && html.includes(`src="${name}.jpg"`), name)
    assert.equal((html.match(/<figure/g) ?? []).length, names.length)
    assert.match(html, /data-slide-step="-1"[\s\S]*data-use[\s\S]*data-slide-step="1"/)
    assert.doesNotMatch(html, /undefined|NaN|phset_|photoInfo[A-Z1-9]|photoWiki/)
})

test('a set without a photograph gets no slide', () => {
    const html = photoInfoHtml({ plate: 'a.jpg' })
    assert.equal((html.match(/<figure/g) ?? []).length, 1)
    assert.ok(html.includes('1 / 1'))
})

test('every set has a name in both languages and a photograph in the project', () => {
    const list = readFileSync(new URL('../src/ui/photo-pictures.js', import.meta.url), 'utf8')
    for (const name of names) {
        for (const language of ['uk', 'en']) assert.ok(dictionaries[language][`phset_${name}`], `${language} ${name}`)
        assert.ok(existsSync(new URL(`../src/assets/photos/${name}.jpg`, import.meta.url)), name)
        assert.ok(list.includes(`photos/${name}.jpg?inline`), name)
    }
})

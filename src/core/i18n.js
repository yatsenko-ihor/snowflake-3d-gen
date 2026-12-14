export const dictionaries = {
    uk: {
        subtitle: 'майстерня ялинкових прикрас',
        render: 'Рендер OpenSCAD',
        exportStl: 'Експорт STL',
        exportScad: 'Експорт SCAD',
        editor: 'Редактор',
        preview2d: '2D',
        preview3d: '3D',
        code: 'Код OpenSCAD',
        copy: 'Копіювати',
        copied: 'Скопійовано',
        noPreview: 'Немає що показати',
        theme: 'Тема',
        language: 'Мова',
        winter: 'Зимова ніч',
        christmas: 'Різдво',
        controls: 'Параметри',
        method: 'метод',
        parameters: 'Сніжинка',
        branches: 'Гілки',
        branch: 'Гілка',
        length: 'довжина',
        thickness: 'товщина',
        stemThickness: 'стовбур',
        branchCount: 'кількість гілок',
        rotationStep: 'крок повороту',
        loopEnabled: 'вушко',
        loopRadius: 'радіус вушка',
        loopOffset: 'відступ вушка',
        color: 'колір',
        angle: 'Кут',
        len: 'Довжина',
        dist: 'Позиція',
        branchThickness: 'Товщина',
        mode: 'Форма',
        line: 'пряма',
        formulaHint: 'param: "x, y" через t; y=f(x): вираз через x',
        moveUp: 'Підняти гілку',
        moveDown: 'Опустити гілку',
        scene: 'Сцена',
        sceneWinter: 'Зимова сцена',
        sceneStudio: 'Студія',
        material: 'Матеріал',
        materialSnow: 'Сніг',
        materialGold: 'Золото',
        materialIce: 'Крига',
        zoomIn: 'Наблизити (+)',
        zoomOut: 'Віддалити (−)',
        fit: 'Вмістити (0)',
        viewFront: 'Спереду',
        viewAngle: 'Під кутом',
        viewSide: 'Збоку',
        rotate: 'Обертання (R)',
        hintMouse: 'Ліва кнопка: обертати · колесо: масштаб · права: зсув · двічі: спереду',
        hintTouch: 'Один палець: обертати · два: масштаб і зсув',
    },
    en: {
        subtitle: 'christmas ornament workshop',
        render: 'OpenSCAD Render',
        exportStl: 'Export STL',
        exportScad: 'Export SCAD',
        editor: 'Editor',
        preview2d: '2D',
        preview3d: '3D',
        code: 'OpenSCAD code',
        copy: 'Copy code',
        copied: 'Copied',
        noPreview: 'No preview',
        theme: 'Theme',
        language: 'Language',
        winter: 'Winter night',
        christmas: 'Christmas',
        controls: 'Controls',
        method: 'method',
        parameters: 'Snowflake',
        branches: 'Branches',
        branch: 'Branch',
        length: 'length',
        thickness: 'thickness',
        stemThickness: 'stem thickness',
        branchCount: 'branch count',
        rotationStep: 'rotation step',
        loopEnabled: 'loop',
        loopRadius: 'loop radius',
        loopOffset: 'loop offset',
        color: 'color',
        angle: 'Angle',
        len: 'Length',
        dist: 'Offset',
        branchThickness: 'Thickness',
        mode: 'Mode',
        line: 'line',
        formulaHint: 'param: "x, y" using t; y=f(x): expression using x',
        moveUp: 'Move branch up',
        moveDown: 'Move branch down',
        scene: 'Scene',
        sceneWinter: 'Winter scene',
        sceneStudio: 'Studio',
        material: 'Material',
        materialSnow: 'Snow',
        materialGold: 'Gold',
        materialIce: 'Ice',
        zoomIn: 'Zoom in (+)',
        zoomOut: 'Zoom out (−)',
        fit: 'Fit (0)',
        viewFront: 'Front',
        viewAngle: 'Angled',
        viewSide: 'Side',
        rotate: 'Auto-rotate (R)',
        hintMouse: 'Left drag: rotate · wheel: zoom · right drag: pan · double-click: front',
        hintTouch: 'One finger: rotate · two: zoom and pan',
    },
}

const STORAGE_KEY = 'snowflake-lang'
let current = 'uk'

export const t = (key) => dictionaries[current][key] ?? key

// fills every [data-i18n] (text) and [data-i18n-label] (accessible name)
function applyLanguage(lang) {
    current = lang in dictionaries ? lang : 'en'
    document.documentElement.lang = current
    for (const el of document.querySelectorAll('[data-i18n]'))
        el.textContent = t(el.dataset.i18n)
    for (const el of document.querySelectorAll('[data-i18n-label]')) {
        el.setAttribute('aria-label', t(el.dataset.i18nLabel))
        el.title = t(el.dataset.i18nLabel)
    }
    for (const button of document.querySelectorAll('[data-set-lang]'))
        button.setAttribute('aria-pressed', button.dataset.setLang === current)
    localStorage.setItem(STORAGE_KEY, current)
    document.dispatchEvent(new Event('languagechange'))
}

export function initLanguages(switcher) {
    for (const [lang, label] of [['uk', 'УКР'], ['en', 'ENG']]) {
        const button = document.createElement('button')
        button.type = 'button'
        button.dataset.setLang = lang
        button.textContent = label
        button.addEventListener('click', () => applyLanguage(lang))
        switcher.append(button)
    }
    const saved = localStorage.getItem(STORAGE_KEY)
    applyLanguage(saved ?? (navigator.language.startsWith('uk') ? 'uk' : 'en'))
}

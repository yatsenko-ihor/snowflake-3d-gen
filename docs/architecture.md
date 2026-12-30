# Архітектура

## Потік даних

```
params ──► core/geometry.js ──► strokes [{ points, width }] + loopRing
                                   ├─► methods/snowflake.js   canvas
                                   ├─► core/polygons.js       2D/3D-прев'ю, STL
                                   └─► core/openscad.js       код SCAD
```

## Модель параметрів

`core/presets.js` → `makeParams(name)`:

```js
{
  length, thickness, stemThickness, rotationStep,   // промені; мм (length — половина діаметра)
  height,                                           // висота друку, мм
  stem: { len: 1, mode, formula },                  // крива променя; line = пряма
  loopEnabled, loopRadius, loopOffset,              // вушко
  color,                                            // лише екран
  branches: [{ angle, len, dist, thickness, mode, formula, drafts }]  // 1..12
}
```

- `angle` — градуси від променя; `len` — частка `length`; `dist` — позиція на промені 0…1; `thickness` — множник.
- `mode`: `line`, `param` (два вирази `x, y` через `t`), `y=f(x)` (доступні `x` та `t = x / blen`). Всюди є `L`, `blen`, `Math.*`.
- `drafts` — збережений текст формули для кожного режиму.

Координати екранні: `y` росте вниз, перший промінь дивиться вгору, вушко на ньому.

## Модулі

| Файл | Відповідальність |
| --- | --- |
| `src/main.js` | складання застосунку, спільний `state`, цикл кадрів, меню експорту |
| `src/ui/screens.js` | екрани «Редактор», «2D», «3D» під спільною шапкою |
| `src/ui/menu.js`, `download.js` | випадне меню та збереження файлу |
| `src/core/svg.js`, `union.js` | SVG для різання: об'єднання прямокутників в один контур |
| `src/ui/png.js` | картинка PNG на тлі теми |
| `src/core/highlight.js` | підсвітка коду OpenSCAD |
| `src/core/expression.js` | безпечний інтерпретатор формул |
| `src/core/share.js`, `src/ui/open-model.js` | модель у JSON: збереження, перевірка, відкриття |
| `src/ui/formula-help.js` | вікно «i» з поясненням формул і прикладами |
| `src/core/dla.js` | метод DLA: кристал як дерево коротких ліній; `params.method = 'dla'`, той самий `seed` дає той самий кристал |
| `src/core/koch.js` | метод «Фрактал»: замкнена лінія сніжинки Коха; `params.method = 'koch'`, `params.kochDepth` 1–4 |
| `src/core/reiter.js` | метод «Лід»: клітинний автомат Рейтера на шестикутній сітці, контури з клітин; `params.method = 'reiter'`, `reiterAlpha/Beta/Gamma/Grid` |
| `src/core/photo.js`, `photo-data.js` | метод «Справжні сніжинки»: 63 кристали в 9 наборах, обведені з фотографій (клин 30°: кільця контуру й отворів, ряд Фур'є, грані); відбір граней і перемички для друку одним шматком; `params.method = 'photo'`, `photoCrystal/Outline/Terms/Detail/Join/Fixed/Pattern` |
| `src/ui/photo-info.js`, `photo-pictures.js`, `src/assets/photos/` | вікно «i» методу: пояснення та слайдер фотографій; самі фото (JPEG 400 px), вбудовані в код через `?inline` |
| `src/core/holes.js` | `holesOf(polygon)`: отвір вушка (`.hole`) або отвори заповненої фігури (`.holes`) |
| `src/core/lsystem.js` | метод L-система: розбір правил, переписування з обмеженнями, «черепашка»; `params.method = 'lsystem'`, `params.lsystem` |
| `src/ui/info.js` | вікно «i» з поясненням і посиланням на Вікіпедію: тексти й посилання з `i18n.js` за ключами `<назва>Info1…`, `<назва>Wiki`, `<назва>WikiUrl` |
| `src/ui/growth.js` | кнопка «Ріст»; саму геометрію росту дає `grownStrokes` у `geometry.js` |
| `src/core/icons.js` | власні SVG-іконки; емодзі в інтерфейсі не використовуємо (перевіряє тест) |
| `src/core/geometry.js` | формули, лінії сніжинки, кільце вушка |
| `src/core/loop.js` | розміри та кріплення вушка |
| `src/core/editor.js` | операції редагування: гілки, режими, перетягування, випадкова форма |
| `src/core/presets.js` | готові форми та формули |
| `src/core/polygons.js` | прямокутники відрізків і кільце |
| `src/core/openscad.js` | генерація SCAD |
| `src/core/model3d.js` | three.js-форми та STL |
| `src/core/canvas.js`, `viewport.js` | canvas, масштаб під вільне місце, `view` |
| `src/core/theme.js`, `i18n.js` | теми та мови (вибір у `localStorage`) |
| `src/ui/panel.js` | панель із вкладками «Форми», «Гілки», «Деталі» |
| `src/ui/handles.js` | точки перетягування на canvas |
| `src/ui/viewer3d.js` | 3D-прев'ю: камера, світло, сцени |
| `src/ui/snowfall.js` | декоративний снігопад (картинки, які рухає CSS) |
| `index.html`, `src/style.css` | статична розмітка та стилі |

## Стан і перемальовування

`state` (`main.js`) тримає `params`, вибрану гілку, вкладку та згорнутість панелі. Canvas перемальовується щокадру, тому після зміни `params` нічого викликати не треба. Панель перебудовується через `state.changed()` або після кліку; під час набору формули й руху повзунка вона не перебудовується, щоб не губити фокус.

## Як додати

- **Готову форму чи формулу:** `presets.js` + назва в `i18n.js` обома мовами.
- **Параметр:** `makeParams`, `geometry.js`, поле в `panel.js` (`fields`, `minimum`), тексти в `i18n.js`, тест.

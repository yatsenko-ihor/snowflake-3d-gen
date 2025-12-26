import GUI from 'lil-gui'

export function buildGUI(engine, methods) {
  const gui = new GUI()
  const cfg = { method: Object.keys(methods)[0] }

  let paramsFolder

  gui.add(cfg, 'method', Object.keys(methods)).onChange((name) => {
    engine.setMethod(methods[name])
    rebuildParams(methods[name])
  })

  function rebuildParams(method) {
    if (paramsFolder) paramsFolder.destroy()
    paramsFolder = gui.addFolder('Parameters')

    Object.entries(method.params).forEach(([k, v]) => {
      paramsFolder
        .add(method.params, k)
        .onChange(() => engine.setMethod(method))
    })
  }

  engine.setMethod(methods[cfg.method])
  rebuildParams(methods[cfg.method])
}

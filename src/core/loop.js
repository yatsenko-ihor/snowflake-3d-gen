// Sizes of the hanger loop, shared by the canvas, the preview/STL and SCAD
export function loopGeometry(params, branchDefs) {
    const stemRatio = Number.isFinite(params.stemThickness)
        ? params.stemThickness
        : 1
    const maxWidth =
        params.thickness *
        Math.max(stemRatio, 1, ...branchDefs.map((d) => d.thicknessRatio ?? 1))
    const outerR = params.loopRadius || 6
    const innerR = Math.max(0.5, outerR - maxWidth / 2 - 0.5)
    const offset = params.loopOffset ?? 6
    // the stem ends in the middle of the ring wall, so the two always overlap
    const neck = Math.max(0, offset - (outerR + innerR) / 2)
    return { outerR, innerR, offset, stemLength: params.length + neck }
}

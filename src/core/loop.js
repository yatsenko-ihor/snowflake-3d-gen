// Sizes of the hanger loop
export function loopGeometry(params) {
    const widest = Math.max(
        params.stemThickness,
        1,
        ...params.branches.map((b) => b.thickness)
    )
    const outerR = params.loopRadius || 6
    const innerR = Math.max(0.5, outerR - (params.thickness * widest) / 2 - 0.5)
    const offset = params.loopOffset ?? 6
    // the stem ends in the middle of the ring wall, so the two always overlap
    const neck = Math.max(0, offset - (outerR + innerR) / 2)
    return { outerR, innerR, offset, stemLength: params.length + neck }
}

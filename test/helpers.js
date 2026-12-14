import { makeBranch, makeParams } from '../src/core/presets.js'

// one arm with one branch, unless the overrides say otherwise
export function params(overrides = {}, branch = {}) {
    return {
        ...makeParams(),
        length: 100,
        thickness: 4,
        rotationStep: 360,
        loopEnabled: false,
        loopRadius: 6,
        branches: [{ ...makeBranch([45, 0.5, 0.5]), ...branch }],
        ...overrides,
    }
}

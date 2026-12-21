// A polygon is a list of points. The loop of the hanger has one `.hole`; the
// filled shapes of a crystal may have many `.holes`.
export const holesOf = (polygon) => polygon.holes ?? (polygon.hole ? [polygon.hole] : [])

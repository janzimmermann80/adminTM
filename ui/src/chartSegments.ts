export function registrationSegmentHeights(
  total: number,
  active: number,
  trial: number,
  demo: number,
  height: number,
  inactiveFreeOffer = 0,
) {
  if (total === 0) return { paid: 0, trial: 0, demo: 0, inactiveFreeOffer: 0 }

  const rawDemo = demo / total * height
  const visibleDemo = demo > 0 ? Math.max(rawDemo, Math.min(8, height * 0.75)) : 0
  const scale = rawDemo < height ? (height - visibleDemo) / (height - rawDemo) : 1
  return {
    paid: (active - trial - demo) / total * height * scale,
    trial: trial / total * height * scale,
    demo: visibleDemo,
    inactiveFreeOffer: inactiveFreeOffer / total * height * scale,
  }
}

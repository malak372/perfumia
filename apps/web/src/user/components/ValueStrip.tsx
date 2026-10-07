import { Box, Gift, Sparkles, User } from '../../shared/Icons'
export function ValueStrip() {
  return <section className="value-strip" aria-label="PERFUMIA benefits">
    <article><Sparkles /><div><strong>Intelligently matched</strong><span>Three scents, chosen around them</span></div></article>
    <article><Gift /><div><strong>Beautifully personal</strong><span>Your words. Your voice. Their moment.</span></div></article>
    <article><Box /><div><strong>Thoughtfully prepared</strong><span>Smart preparation, elegant presentation</span></div></article>
    <article><User /><div><strong>Effortless for guests</strong><span>Browse, discover and order freely</span></div></article>
  </section>
}

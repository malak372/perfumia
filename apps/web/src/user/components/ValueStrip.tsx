import { Box, Gift, Qr, Sparkles } from '../../shared/Icons'

export function ValueStrip() {
  const items = [
    { icon: <Sparkles/>, title: 'AI Recommendations', copy: 'Personalized suggestions based on who they are' },
    { icon: <Gift/>, title: 'Luxury Packaging', copy: 'Elegant pink boxes with a personal touch' },
    { icon: <Qr/>, title: 'Unique QR Message', copy: 'A text or voice message for each gift' },
    { icon: <Box/>, title: 'Automated Preparation', copy: 'A smart system that prepares your gift' },
  ]
  return <section className="value-strip" aria-label="What makes PERFUMIA special">
    {items.map(item => <article key={item.title}><span className="value-icon">{item.icon}</span><div><strong>{item.title}</strong><span>{item.copy}</span></div></article>)}
  </section>
}

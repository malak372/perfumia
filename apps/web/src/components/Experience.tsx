import { Gift, Sparkles } from './Icons'

interface ExperienceProps { onOpenFinder: () => void }

export function Experience({ onOpenFinder }: ExperienceProps) {
  return (
    <section className="experience-section" id="experience">
      <div className="experience-intro">
        <span className="section-kicker">ONE BEAUTIFUL FLOW</span>
        <h2>From “I have no idea”<br />to <em>the perfect gift.</em></h2>
        <p>PERFUMIA turns a difficult perfume decision into a short, elegant experience — then connects that digital choice to the physical gifting machine.</p>
        <button className="primary-cta dark" onClick={onOpenFinder}><Sparkles /> Start gift finder</button>
      </div>

      <div className="experience-steps">
        <article><span>01</span><div className="step-symbol">✦</div><h3>Tell us about them</h3><p>Age, style, interests, favourite notes and your budget.</p></article>
        <article><span>02</span><div className="step-symbol ai-symbol">AI</div><h3>Get three smart matches</h3><p>Our recommendation engine filters live inventory and explains every match.</p></article>
        <article><span>03</span><div className="step-symbol"><Gift /></div><h3>Make it theirs</h3><p>Add a text or voice message. The recipient unlocks it later through the box QR.</p></article>
        <article><span>04</span><div className="step-symbol machine-symbol">↘</div><h3>We prepare the gift</h3><p>The order continues into automated retrieval, packaging and preparation.</p></article>
      </div>
    </section>
  )
}

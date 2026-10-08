import { ArrowRight, Box, BottleIcon, Gift, Qr, Sparkles } from '../../shared/Icons'

/** A conceptual illustration, not a live telemetry dashboard. */
export function AutomationStory() {
  return <section className="automation-section automation-refined" id="automation" aria-labelledby="automation-heading">
    <div className="automation-copy">
      <span className="section-kicker gold">BEHIND THE BEAUTIFUL MOMENT</span>
      <h2 id="automation-heading">A little magic.<br/><em>A lot of intelligence.</em></h2>
      <p>From choosing a perfume to presenting the finished gift, PERFUMIA brings thoughtful gifting and smart automation together — seamlessly.</p>
      <div className="automation-story-steps">
        <div><span className="automation-step-icon"><BottleIcon/></span><div><b>01</b><strong>Inventory-aware selection</strong><small>Discover fragrances from our current catalog.</small></div></div>
        <div><span className="automation-step-icon"><Box/></span><div><b>02</b><strong>Automated retrieval</strong><small>Our gantry mechanism collects the chosen perfume.</small></div></div>
        <div><span className="automation-step-icon"><Gift/></span><div><b>03</b><strong>Beautiful gift preparation</strong><small>A personalized message and QR complete the experience.</small></div></div>
      </div>
      <a href="#how-it-works" className="automation-story-link">See the gifting journey <ArrowRight/></a>
    </div>
    <div className="automation-scene" aria-label="Illustration of the PERFUMIA 4 by 4 perfume storage rack and a personalized gift box">
      <div className="automation-scene-top"><span><Sparkles/> THE PERFUMIA ATELIER</span><small>THE SYSTEM BEHIND THE GIFT</small></div>
      <div className="automation-scene-main">
        <div className="automation-shelf-wrap"><div className="automation-shelf-title">FRAGRANCE COLLECTION <span>4 × 4 STORAGE</span></div><div className="automation-shelf" aria-hidden="true">{Array.from({length:16}, (_, index) => <div className="automation-shelf-slot" key={index}><div className={`automation-mini-bottle bottle-variant-${index % 4}`}><i/><b/></div></div>)}</div><span className="automation-shelf-bottom">Stored with care, ready to be chosen.</span></div>
        <div className="automation-transfer" aria-hidden="true"><span>→</span></div>
        <div className="automation-gift-visual"><div className="automation-illustrated-box"><div className="automation-illustrated-lid"><Qr/><span>PERFUMIA</span></div><div className="automation-illustrated-base"/></div><span>A GIFT MADE PERSONAL</span></div>
      </div>
      <div className="automation-scene-bottom"><span><i/> DESIGN CONCEPT</span><span>Thoughtfully chosen · Beautifully prepared</span></div>
    </div>
  </section>
}

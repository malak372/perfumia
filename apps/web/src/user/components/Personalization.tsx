import { ArrowUpRight, Message, Qr } from '../../shared/Icons'
interface Props { onOpenFinder: () => void }
export function Personalization({ onOpenFinder }: Props) {
  return <section className="personalization-section" aria-labelledby="personalization-title">
    <div className="gift-art">
      <img className="gift-art-photo" src="/perfumia-lid-20.webp" alt="Gold-framed PERFUMIA gift box with its printed QR message" loading="lazy"/>
      <div className="gift-art-caption"><Qr/><div><strong>A message that's theirs alone.</strong><span>The QR becomes a doorway to your words or voice.</span></div></div>
    </div>
    <div className="personalization-copy"><span className="section-kicker">THE MOMENT AFTER THE UNBOXING</span><h2 id="personalization-title">A fragrance for them.<br/><em>A message from you.</em></h2><p>Make it more than a perfume: write a note or record your voice. When the gift is prepared, its unique QR code leads to the recipient's own message page.</p>
      <div className="message-card"><span><Message/> A written note</span><blockquote>“Some gifts stay with us long after the moment.”</blockquote><small>Your personal words, revealed with a scan</small></div>
      <div className="voice-card"><span className="voice-decor" aria-hidden="true">♪</span><div><strong>Or a voice they can hear</strong><span>A personal recording, saved for their moment.</span></div></div>
      <button className="button button-primary" type="button" onClick={onOpenFinder}>Create a personal gift <ArrowUpRight/></button>
    </div>
  </section>
}

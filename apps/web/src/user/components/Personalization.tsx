import { ArrowUpRight, Message, Play, Qr } from '../../shared/Icons'
interface Props { onOpenFinder: () => void }
export function Personalization({ onOpenFinder }: Props) {
  return <section className="personalization-section">
    <div className="gift-art" aria-hidden="true"><div className="gift-box-visual"><div className="gift-lid"/><div className="gift-base"/><div className="gift-ribbon-v"/><div className="gift-card-visual"><Qr/><span>SCAN YOUR<br/><b>SPECIAL GIFT</b></span></div></div><div className="gift-art-caption"><Qr/><div><strong>A little card. A lasting memory.</strong><span>Scan to reveal your personal message.</span></div></div></div>
    <div className="personalization-copy"><span className="section-kicker">✦ &nbsp; MORE THAN A PERFUME</span><h2>The scent is theirs. The sentiment is yours.</h2><p>Give your gift a voice. Add a heartfelt note or choose a voice message, then let the attached QR card turn the unboxing into a moment just for them.</p><div className="message-card"><span><Message/> Text Message</span><blockquote>“Your personal message appears here after you write it during checkout.”</blockquote><small>Personalized by the sender</small></div><div className="voice-card"><button type="button" aria-label="Voice message preview"><Play/></button><div><strong>Voice Message</strong><span className="waveform">|||||||||||||||||||||||||</span></div><small>Recorded by you</small></div><button className="button button-primary" type="button" onClick={onOpenFinder}>Create a Personal Gift <ArrowUpRight/></button></div>
  </section>
}

import { BrandMark } from '../../shared/BrandMark'
import { Qr } from '../../shared/Icons'

/** The decorative QR printed in these photos is a preview, not an active token. */
export function GiftPackaging() {
  return <section className="packaging-section" id="gift-box" aria-labelledby="packaging-title">
    <div className="packaging-intro">
      <div><span className="section-kicker">THE SIGNATURE PERFUMIA GIFT</span><h2 id="packaging-title">Beautiful on the outside.<br/><em>Meaningful on the inside.</em></h2></div>
      <p>A blush-pink gift box, a delicate gold border, our lotus mark, and a personal QR message. The rich red wax seal is the finishing touch — made for an unforgettable moment.</p>
    </div>
    <div className="packaging-gallery">
      <article className="packaging-card packaging-card-large"><div className="packaging-image"><img src="/perfumia-lid-20.webp" alt="PERFUMIA gift-box lid with lotus, delicate gold frame and QR artwork" loading="lazy"/></div><div className="packaging-card-caption"><span>THE SIGNATURE PRESENTATION</span><strong>Timeless Elegance</strong><small>A message worth keeping</small></div></article>
      <article className="packaging-card packaging-card-small"><div className="packaging-image"><img src="/perfumia-lid-15.webp" alt="Pink PERFUMIA gift box with gold lotus and a printed QR design" loading="lazy"/></div><div className="packaging-card-caption"><span>A PERSONAL MOMENT</span><strong>Made Just for Them</strong><small>Thoughtful in every detail</small></div></article>
      <article className="packaging-card packaging-wax-card"><div className="wax-image"><img src="/perfumia-wax-seal.webp" alt="A deep red wax seal with a delicate botanical emblem" loading="lazy"/></div><div className="wax-copy"><BrandMark/><span>THE FINISHING TOUCH</span><h3>Sealed with a little love.</h3><p>A beautiful red wax seal completes the PERFUMIA gift presentation.</p></div></article>
    </div>
    <p className="packaging-note"><Qr/> Images show packaging previews; the unique QR on a real gift is activated and linked by the PERFUMIA system.</p>
  </section>
}

import { BrandMark } from '../../shared/BrandMark'

const steps = [
  { image: '/perfumia-step-recipient.webp', alt: 'Elegant recipient profile card', title: 'Tell Us About Them', copy: 'Share their personality, interests and the occasion.' },
  { image: '/perfumia-step-ai.webp', alt: 'A curated selection of delicate perfume bottles', title: 'Get AI Recommendations', copy: 'We suggest three suitable perfumes from our live inventory.' },
  { image: '/perfumia-step-personalize.webp', alt: 'Pink gift box with a personal handwritten card', title: 'Choose & Customize', copy: 'Select a perfume and add a text or voice message.' },
  { image: '/perfumia-step-prepare.webp', alt: 'Signature PERFUMIA pink box with gold detailing and wax seal', title: 'We Prepare It', copy: 'Our automated system retrieves and prepares your gift.' },
  { image: '/perfumia-step-receive.webp', alt: 'Phone opening a heartfelt PERFUMIA message', title: 'They Receive It', copy: 'Your loved one scans the QR and opens their personal message.' },
]

export function HowItWorks() {
  return <section className="how-section" id="how-it-works" aria-labelledby="how-title">
    <div className="centered-heading">
      <span className="section-kicker">HOW IT WORKS</span>
      <h2 id="how-title">From Your Thought to Their Smile</h2>
      <span className="heading-ornament" aria-hidden="true"><i/><BrandMark/><i/></span>
    </div>
    <div className="steps-line">{steps.map((step, index) => <article key={step.title}>
      <div className="step-image"><img src={step.image} alt={step.alt} loading="lazy"/></div>
      <div className="step-card-copy"><span className="step-number">{String(index + 1).padStart(2, '0')}</span><h3>{step.title}</h3><p>{step.copy}</p></div>
    </article>)}</div>
  </section>
}

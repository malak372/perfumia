import { useState } from 'react'
import type { FormEvent } from 'react'
import { sendContactMessage } from '../../shared/api'
import { readSession } from '../../shared/auth'
import { ArrowRight, Check, Heart, Message } from '../../shared/Icons'

/** On-page contact form. POST /contact stores messages in the existing admin inbox. */
export function ContactSection() {
  const session = readSession()
  const [name, setName] = useState(session?.user.name ?? '')
  const [email, setEmail] = useState(session?.user.email ?? '')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await sendContactMessage({
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim(),
      })
      setSent(true)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not send your message. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="home-contact-section" id="contact" aria-labelledby="home-contact-title">
    <div className="home-contact-inner">
      <div className="home-contact-copy">
        <span className="section-kicker">LET'S TALK ABOUT YOUR GIFT</span>
        <h2 id="home-contact-title">A little question?<br/><em>We're here for you.</em></h2>
        <p>Wondering about a fragrance, your order, or a personal touch? Send our team a note right here — no extra page, no unnecessary steps.</p>
        <div className="home-contact-promise">
          <span className="home-contact-promise-icon"><Message aria-hidden="true"/></span>
          <div><strong>A personal response</strong><span>Your message goes directly to the PERFUMIA team.</span></div>
        </div>
        <div className="home-contact-promise">
          <span className="home-contact-promise-icon"><Heart aria-hidden="true"/></span>
          <div><strong>Made to feel effortless</strong><span>We're happy to help you plan something meaningful.</span></div>
        </div>
      </div>
      <div className="home-contact-form-wrap">
        {sent ? <div className="home-contact-success" role="status">
          <span className="home-contact-check"><Check aria-hidden="true"/></span>
          <span className="section-kicker">MESSAGE SENT</span>
          <h3>Thank you for reaching out.</h3>
          <p>Your message was received by PERFUMIA. Our team can review it from the admin inbox.</p>
          <button type="button" className="button button-ghost" onClick={() => { setSent(false); setSubject(''); setMessage('') }}>Send another message <ArrowRight/></button>
        </div> : <form className="home-contact-form" onSubmit={submit}>
          <div className="home-contact-form-header"><span className="section-kicker">SEND US A NOTE</span><h3>We'd love to hear from you.</h3></div>
          <div className="home-contact-row">
            <label>Your name<input required minLength={2} maxLength={80} autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="Your full name"/></label>
            <label>Email address<input required type="email" maxLength={254} autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>
          </div>
          <label>What can we help with?<input required minLength={3} maxLength={150} value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. A question about my gift"/></label>
          <label>Your message<textarea required minLength={5} maxLength={3000} rows={4} value={message} onChange={e => setMessage(e.target.value)} placeholder="Tell us a little more…"/></label>
          {error && <p className="home-contact-error" role="alert">{error}</p>}
          <div className="home-contact-submit"><span>Sent securely to our team.</span><button className="button button-primary" disabled={busy} type="submit">{busy ? 'Sending…' : 'Send message'} <ArrowRight/></button></div>
        </form>}
      </div>
    </div>
  </section>
}

import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { sendContactMessage } from '../../shared/api'
import { readSession } from '../../shared/auth'
import { ArrowUpRight, Message } from '../../shared/Icons'

export function ContactPage() {
  const session = readSession()
  const [name, setName] = useState(session?.user.name || '')
  const [email, setEmail] = useState(session?.user.email || '')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true);setError('')
    try { await sendContactMessage({name:name.trim(),email:email.trim(),subject:subject.trim(),message:message.trim()});setSent(true) }
    catch (e) {setError(e instanceof Error?e.message:'Unable to send your message right now.')}
    finally {setBusy(false)}
  }
  return <div className="account-page contact-page">
    <header className="simple-page-nav"><Link className="simple-wordmark" to="/">✧ PERFUMIA</Link><Link to="/">Back to collection <ArrowUpRight/></Link></header>
    <main className="contact-layout"><div className="contact-copy"><span className="section-kicker">WE'D LOVE TO HEAR FROM YOU</span><h1>Let's make it <em>personal.</em></h1><p>Need help with your gift or have a question? Leave a note and our team can find it in the PERFUMIA admin dashboard.</p><div className="contact-flower">✧</div></div>
      {sent ? <div className="contact-form contact-sent" role="status"><Message/><h2>Message received.</h2><p>Thank you for reaching out. Your message has been saved for our team.</p><Link className="button button-primary" to="/">Back to PERFUMIA <ArrowUpRight/></Link></div>
      : <form className="contact-form" onSubmit={submit}><span className="section-kicker">SEND A LITTLE NOTE</span><div className="field-grid two"><label><span>Your name</span><input required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/></label><label><span>Email address</span><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label></div><label><span>Subject</span><input required minLength={3} maxLength={150} value={subject} onChange={e=>setSubject(e.target.value)} placeholder="How can we help?"/></label><label><span>Message</span><textarea required minLength={5} maxLength={3000} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Tell us a little more…" rows={6}/></label>{error&&<p className="finder-error" role="alert">{error}</p>}<button className="button button-primary" disabled={busy}>{busy?'Sending…':'Send message'} <ArrowUpRight/></button></form>}
    </main>
  </div>
}

import { Outlet } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

export function AuthLayout() {
  return (
    <main className="auth-layout">
      <section className="auth-brand-panel">
        <div className="brand-mark brand-mark-large"><Sparkles size={24} /></div>
        <div>
          <p className="eyebrow light">PERFUMIA CONTROL CENTER</p>
          <h1>Elegant control for every gift, bottle, and automated step.</h1>
          <p>Manage inventory, perfume catalog, orders, QR batches, AI recommendations, and hardware operations from one place.</p>
        </div>
        <div className="auth-orbit orbit-one" />
        <div className="auth-orbit orbit-two" />
      </section>
      <section className="auth-form-panel"><Outlet /></section>
    </main>
  );
}

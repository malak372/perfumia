// @ts-nocheck
export function StatCard({ icon: Icon, label, value, hint, tone = 'purple' }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon stat-${tone}`}><Icon size={20} /></div>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        {hint ? <small>{hint}</small> : null}
      </div>
    </div>
  );
}

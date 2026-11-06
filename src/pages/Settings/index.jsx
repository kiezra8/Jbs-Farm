export default function Settings() {
  return (
    <div className="space-y-6 max-w-5xl">
      <div className="page-header">
        <div>
          <h1 className="page-title text-2xl font-bold text-white">System Settings</h1>
          <p className="text-slate-400 text-sm mt-1">System configuration and preferences.</p>
        </div>
      </div>

      <div className="glass-card p-12 text-center rounded-2xl border border-white/5 bg-slate-900/40">
        <p className="text-slate-400 text-sm">No configured settings at this time.</p>
        <p className="text-slate-500 text-xs mt-1">All farm, SACCO, and synchronization parameters are operating automatically in the background.</p>
      </div>
    </div>
  )
}

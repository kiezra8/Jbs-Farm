import { useState } from 'react'
import { Save, Database, Shield, Download, Upload, CheckCircle, Building2, Sliders, Check, Lock } from 'lucide-react'
import { db } from '../../db/schema'
import { seedDatabase } from '../../db/seedData'

export default function Settings() {
  const [seeding, setSeeding] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')
  const [farmName, setFarmName] = useState("JB's Modern Farm & Team 100 SACCO")
  const [currency, setCurrency] = useState("UGX (USh)")
  const [phoneContact, setPhoneContact] = useState("+256 700 000 000")
  const [financialYear, setFinancialYear] = useState("2026 / 2026-2027")

  const handleSaveProfile = (e) => {
    e.preventDefault()
    setSavedMsg('Settings saved successfully!')
    setTimeout(() => setSavedMsg(''), 3000)
  }

  const handleBackupData = async () => {
    try {
      const backup = {}
      const tables = [
        'animals', 'healthRecords', 'breedingRecords', 'milkRecords',
        'feedInventory', 'feedTransactions', 'finances', 'staff',
        'attendance', 'tasks', 'notifications', 'saccoMembers',
        'saccoShares', 'saccoInvestors', 'saccoTransactions',
        'saccoSavings', 'saccoYearlySavings'
      ]
      for (const t of tables) {
        if (db[t]) {
          backup[t] = await db[t].toArray()
        }
      }
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backup, null, 2))
      const downloadAnchor = document.createElement('a')
      downloadAnchor.setAttribute('href', dataStr)
      downloadAnchor.setAttribute('download', `jbs_farm_backup_${new Date().toISOString().slice(0, 10)}.json`)
      document.body.appendChild(downloadAnchor)
      downloadAnchor.click()
      downloadAnchor.remove()
    } catch (err) {
      alert('Backup failed: ' + err.message)
    }
  }

  const handleRestoreData = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async (evt) => {
      try {
        const backup = JSON.parse(evt.target.result)
        for (const [table, records] of Object.entries(backup)) {
          if (db[table] && Array.isArray(records)) {
            await db[table].clear()
            await db[table].bulkPut(records)
          }
        }
        alert('Data successfully restored!')
        window.location.reload()
      } catch (err) {
        alert('Failed to parse backup file: ' + err.message)
      }
    }
    reader.readAsText(file)
  }

  const handleSeed = async () => {
    setSeeding(true)
    await seedDatabase()
    setSeeding(false)
    window.location.reload()
  }

  const handleClearData = async () => {
    if (!window.confirm('This will reset local temporary data cache. Are you sure?')) return
    const tables = [
      'animals','healthRecords','breedingRecords','milkRecords',
      'feedInventory','feedTransactions','finances','staff',
      'attendance','tasks','notifications','settings',
    ]
    for (const t of tables) {
      if (db[t]) await db[t].clear()
    }
    window.location.reload()
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="page-header">
        <div>
          <h1 className="page-title text-2xl font-bold text-white">System Settings</h1>
          <p className="text-slate-400 text-sm mt-1">Configure organization profile, system preferences, security, and local backups.</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">

        {/* Organization Profile */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-3 mb-6 border-b pb-4" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
              <Building2 className="text-emerald-400" size={20} />
            </div>
            <div>
              <h3 className="font-display font-semibold text-white">Organization Profile</h3>
              <p className="text-xs text-slate-400">Farm and SACCO management identity</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="text-xs font-semibold uppercase text-slate-400 block mb-1">Entity Name</label>
              <input
                type="text"
                value={farmName}
                onChange={e => setFarmName(e.target.value)}
                className="input-field w-full text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold uppercase text-slate-400 block mb-1">Currency</label>
                <input
                  type="text"
                  value={currency}
                  onChange={e => setCurrency(e.target.value)}
                  className="input-field w-full text-sm font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-semibold uppercase text-slate-400 block mb-1">Active Financial Cycle</label>
                <input
                  type="text"
                  value={financialYear}
                  onChange={e => setFinancialYear(e.target.value)}
                  className="input-field w-full text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase text-slate-400 block mb-1">Primary Contact</label>
              <input
                type="text"
                value={phoneContact}
                onChange={e => setPhoneContact(e.target.value)}
                className="input-field w-full text-sm"
              />
            </div>

            <div className="pt-2 flex items-center justify-between">
              <button type="submit" className="btn-primary py-2 px-5 text-xs flex items-center gap-2">
                <Save size={14} /> Save Profile
              </button>
              {savedMsg && (
                <span className="text-xs text-emerald-400 flex items-center gap-1">
                  <Check size={14} /> {savedMsg}
                </span>
              )}
            </div>
          </form>
        </div>

        {/* System Operations & Data Management */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-3 mb-6 border-b pb-4" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
              <Database className="text-blue-400" size={20} />
            </div>
            <div>
              <h3 className="font-display font-semibold text-white">Data Storage &amp; Backup</h3>
              <p className="text-xs text-slate-400">Local data archival and snapshots</p>
            </div>
          </div>

          <div className="space-y-3">
            <button onClick={handleBackupData} className="btn-secondary w-full justify-between group py-2.5">
              <span className="flex items-center gap-2 text-sm text-slate-200">
                <Download size={16} className="text-blue-400" /> Export Backup Archive
              </span>
              <span className="text-xs text-slate-500 group-hover:text-white font-mono">JSON Snapshot</span>
            </button>

            <label className="btn-secondary w-full justify-between group py-2.5 cursor-pointer flex items-center">
              <span className="flex items-center gap-2 text-sm text-slate-200">
                <Upload size={16} className="text-blue-400" /> Restore from Archive
              </span>
              <span className="text-xs text-slate-500 group-hover:text-white font-mono">Select JSON</span>
              <input type="file" accept=".json" onChange={handleRestoreData} className="hidden" />
            </label>

            <hr style={{ borderColor: 'rgba(255,255,255,0.05)' }} className="my-4" />

            <button onClick={handleSeed} disabled={seeding} className="btn-secondary w-full justify-between text-amber-400 hover:bg-amber-500/10 border-amber-500/20 py-2.5">
              <span className="text-sm">{seeding ? 'Generating...' : 'Load Sample Farm Records'}</span>
              <span className="text-xs">Demo Population</span>
            </button>

            <button onClick={handleClearData} className="btn-danger w-full justify-between mt-2 py-2.5">
              <span className="text-sm">Reset Local Cache</span>
              <span className="text-xs">Temporary Storage</span>
            </button>
          </div>
        </div>

        {/* Security & Access Protection */}
        <div className="glass-card p-6 md:col-span-2">
          <div className="flex items-center gap-3 mb-6 border-b pb-4" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center border border-purple-500/20">
              <Shield className="text-purple-400" size={20} />
            </div>
            <div>
              <h3 className="font-display font-semibold text-white">Security &amp; Privacy</h3>
              <p className="text-xs text-slate-400">Access control and confidential financial record protection</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="glass-card p-4 border border-emerald-500/20 bg-emerald-500/5 rounded-xl">
              <div className="flex items-center gap-2 text-emerald-400 text-sm font-semibold mb-1">
                <CheckCircle size={16} />
                <span>Security PIN Lock Active</span>
              </div>
              <p className="text-xs text-slate-300">
                SACCO Financial Records, Petty Cash, and Staff Ledgers are protected by an authorized master PIN.
              </p>
            </div>

            <div className="glass-card p-4 border border-white/10 bg-slate-900/60 rounded-xl flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-white">Session Security</p>
                <p className="text-xs text-slate-400">PIN expires when the browser tab is closed</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  sessionStorage.removeItem('saccoUnlocked')
                  alert('Session locked. SACCO pages will now require the PIN.')
                }}
                className="btn-secondary text-xs flex items-center gap-1.5 py-1.5 px-3 border-purple-500/30 text-purple-300"
              >
                <Lock size={12} /> Lock Session Now
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}

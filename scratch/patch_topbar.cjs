const fs = require('fs');

let topbarPath = 'c:/Users/israe/Documents/Jbs-Farm/src/components/layout/Topbar.jsx';
let topbar = fs.readFileSync(topbarPath, 'utf8');

// 1. Remove the word "Synced" in green from topbar (the status pill showing "Synced HH:mm" / "Offline" / "Backing up...")
// Let's replace the whole sync status div and notifications button
const targetSyncPill = `{/* Sync Status */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs"
          style={{
        background: darkMode ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
        border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #e2e8f0',
        color: darkMode ? '#cbd5e1' : '#475569'
      }}
          title={isSyncing ? 'Data is saved locally. Cloud backup in progress...' : syncError ? 'Sync failed — data saved locally, will retry automatically' : isOnline ? \`Last cloud sync at \${lastSynced ? format(new Date(lastSynced), 'HH:mm') : '—'}\` : 'Offline — changes saved locally and will sync when reconnected'}
        >
          {isSyncing ? (
            <RefreshCw size={13} className="animate-spin text-slate-400" />
          ) : isOnline ? (
            <Wifi size={13} className="text-green-400" />
          ) : (
            <WifiOff size={13} className="text-red-400" />
          )}
          <span className={syncError ? 'text-red-500 font-bold' : isSyncing ? 'text-slate-400' : isOnline ? 'text-green-400' : 'text-red-400'}>
            {syncError ? 'Sync error' : isSyncing ? 'Backing up...' : isOnline ? lastSyncText : 'Offline'}
          </span>
          {queueCount > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-slate-500/20 text-slate-400 text-[10px]">
              {queueCount} queued
            </span>
          )}
        </div>`;

// Remove the sync pill completely
if (topbar.includes(targetSyncPill)) {
  topbar = topbar.replace(targetSyncPill, '');
  console.log('Removed topbar sync status pill');
}

// 2. Remove notifications button from topbar
const targetNotifBtn = `{/* Notifications */}
        <button onClick={() => navigate('/notifications')}
          className="relative p-2 rounded-xl hover:bg-white/10 transition-colors text-slate-400 hover:text-white">
          <Bell size={17} />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] flex items-center justify-center font-bold">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>`;

if (topbar.includes(targetNotifBtn)) {
  topbar = topbar.replace(targetNotifBtn, '');
  console.log('Removed topbar notifications button');
}

fs.writeFileSync(topbarPath, topbar, 'utf8');
console.log('Topbar updated!');


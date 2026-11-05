const fs = require('fs');

// ─── 1. Patch Topbar.jsx for dark/light mode ──────────────────────────────────
let topbar = fs.readFileSync('src/components/layout/Topbar.jsx', 'utf8');

// Replace header inline style
topbar = topbar.replace(
  `      style={{
        background: 'rgba(2,6,23,0.85)',
        borderColor: 'rgba(255,255,255,0.06)',
        backdropFilter: 'blur(20px)',
      }}`,
  `      style={{
        background: darkMode ? 'rgba(2,6,23,0.85)' : 'rgba(255,255,255,0.95)',
        borderColor: darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)',
        backdropFilter: 'blur(20px)',
      }}`
);

// Replace sync status inline style
topbar = topbar.replace(
  `style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}`,
  `style={{
        background: darkMode ? 'rgba(255,255,255,0.06)' : '#f1f5f9',
        border: darkMode ? '1px solid rgba(255,255,255,0.08)' : '1px solid #e2e8f0',
        color: darkMode ? '#cbd5e1' : '#475569'
      }}`
);

// Title text color
topbar = topbar.replace(
  `text-base text-white leading-none`,
  `text-base font-bold leading-none \${darkMode ? 'text-white' : 'text-slate-900'}`
);

fs.writeFileSync('src/components/layout/Topbar.jsx', topbar, 'utf8');
console.log('✅ Topbar.jsx updated for dynamic light mode');


// ─── 2. Patch Sidebar.jsx for dark/light mode ────────────────────────────────
let sidebar = fs.readFileSync('src/components/layout/Sidebar.jsx', 'utf8');

// Ensure darkMode is in useUIStore destructuring
if (!sidebar.includes('const { darkMode,')) {
  sidebar = sidebar.replace(
    'const { sidebarCollapsed, toggleSidebar, mobileMenuOpen, setMobileMenu } = useUIStore()',
    'const { darkMode, sidebarCollapsed, toggleSidebar, mobileMenuOpen, setMobileMenu } = useUIStore()'
  );
}

// Replace sidebar background & border inline style
sidebar = sidebar.replace(
  `        style={{
          background: 'linear-gradient(180deg, #0f172a 0%, #020617 100%)',
          borderColor: 'rgba(255,255,255,0.06)',
        }}`,
  `        style={{
          background: darkMode ? 'linear-gradient(180deg, #0f172a 0%, #020617 100%)' : '#ffffff',
          borderColor: darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)',
        }}`
);

// Header border
sidebar = sidebar.replace(
  `style={{ borderColor: 'rgba(255,255,255,0.06)' }}`,
  `style={{ borderColor: darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)' }}`
);

// JBS Farm text color in header
sidebar = sidebar.replace(
  `<p className="font-display font-bold text-sm text-white leading-none">JBS Farm</p>`,
  `<p className={\`font-display font-bold text-sm leading-none \${darkMode ? 'text-white' : 'text-slate-900'}\`}>JBS Farm</p>`
);

// User info box background at bottom
sidebar = sidebar.replace(
  `style={{ background: 'rgba(255,255,255,0.05)' }}`,
  `style={{ background: darkMode ? 'rgba(255,255,255,0.05)' : '#f8fafc', border: darkMode ? 'none' : '1px solid #e2e8f0' }}`
);

// User name text color
sidebar = sidebar.replace(
  `<p className="text-xs font-medium text-white truncate">{user?.name || 'Admin'}</p>`,
  `<p className={\`text-xs font-medium truncate \${darkMode ? 'text-white' : 'text-slate-900'}\`}>{user?.name || 'Admin'}</p>`
);

// Footer border
sidebar = sidebar.replace(
  `style={{ borderColor: 'rgba(255,255,255,0.06)' }}>\n          {!sidebarCollapsed && (`,
  `style={{ borderColor: darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)' }}>\n          {!sidebarCollapsed && (`
);

fs.writeFileSync('src/components/layout/Sidebar.jsx', sidebar, 'utf8');
console.log('✅ Sidebar.jsx updated for dynamic light mode');


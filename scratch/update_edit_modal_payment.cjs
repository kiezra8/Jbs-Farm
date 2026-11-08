const fs = require('fs');

let raw = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');
let isCRLF = raw.includes('\r\n');
let code = raw.replace(/\r\n/g, '\n');

// 1. Update handleRecordInvestmentPayment to sync back to investorForm if editingInvestor is open
const oldHandlerSuccess = `    if (res?.success) {
      setIsAddPaymentModalOpen(false)
      setSelectedInvestorForPayment(null)
      alert(\`Payment of \${formatUGX(amountNum)} for \${invObj.name} recorded and posted to the Income Ledger!\`)
    }`;

const newHandlerSuccess = `    if (res?.success) {
      setIsAddPaymentModalOpen(false)
      if (editingInvestor && editingInvestor.id === invId) {
        const fresh = useSaccoStore.getState().investors.find(i => i.id === invId)
        if (fresh) {
          setEditingInvestor(fresh)
          setInvestorForm(p => ({
            ...p,
            investmentAmount: fresh.investmentAmount,
            balance: fresh.balance,
            status: fresh.status
          }))
        }
      }
      setSelectedInvestorForPayment(null)
      alert(\`Payment of \${formatUGX(amountNum)} for \${invObj.name} recorded and posted to the Income Ledger!\`)
    }`;

if (code.includes(oldHandlerSuccess)) {
  code = code.replace(oldHandlerSuccess, newHandlerSuccess);
  console.log('Updated handleRecordInvestmentPayment to refresh investorForm');
} else {
  console.log('oldHandlerSuccess not matched, checking if already updated');
}

// 2. Add "Add Payment" button next to AMOUNT PAID (UGX) in Edit Investor Modal
const paidFieldTarget = `          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">AMOUNT PAID (UGX) *</label>
            <input
              required
              type="number"`;

const paidFieldReplacement = `          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-400">AMOUNT PAID (UGX) *</label>
              {editingInvestor && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedInvestorForPayment(editingInvestor)
                    setInvestmentPaymentForm({
                      investorId: editingInvestor.id,
                      amount: '',
                      date: format(new Date(), 'yyyy-MM-dd'),
                      paymentMethod: 'Cash',
                      isBanked: false,
                      description: \`Investment Club payment from \${editingInvestor.name}\`
                    })
                    setIsAddPaymentModalOpen(true)
                  }}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 px-2 py-0.5 rounded-lg border border-emerald-500/30 transition-colors"
                >
                  <CreditCard size={12} /> Add Payment
                </button>
              )}
            </div>
            <input
              required
              type="number"`;

if (code.includes(paidFieldTarget)) {
  code = code.replace(paidFieldTarget, paidFieldReplacement);
  console.log('Added Add Payment button next to AMOUNT PAID');
} else {
  console.log('paidFieldTarget not matched');
}

// 3. Add Add Payment button in Edit Investor Modal footer
const footerTarget = `          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setIsInvestorModalOpen(false)} className="btn-secondary py-2 px-4 text-xs">
              Cancel
            </button>
            <button type="submit" className="btn-primary py-2 px-5 text-xs">
              {editingInvestor ? 'Save Changes' : 'Add Investor'}
            </button>
          </div>`;

const footerReplacement = `          <div className="pt-2 flex items-center justify-between gap-2">
            {editingInvestor ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedInvestorForPayment(editingInvestor)
                  setInvestmentPaymentForm({
                    investorId: editingInvestor.id,
                    amount: '',
                    date: format(new Date(), 'yyyy-MM-dd'),
                    paymentMethod: 'Cash',
                    isBanked: false,
                    description: \`Investment Club payment from \${editingInvestor.name}\`
                  })
                  setIsAddPaymentModalOpen(true)
                }}
                className="btn-secondary text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/10 py-2 px-3 text-xs flex items-center gap-1.5"
              >
                <CreditCard size={13} /> Add Payment
              </button>
            ) : <div />}
            <div className="flex gap-2">
              <button type="button" onClick={() => setIsInvestorModalOpen(false)} className="btn-secondary py-2 px-4 text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-primary py-2 px-5 text-xs">
                {editingInvestor ? 'Save Changes' : 'Add Investor'}
              </button>
            </div>
          </div>`;

if (code.includes(footerTarget)) {
  code = code.replace(footerTarget, footerReplacement);
  console.log('Added Add Payment button in Edit Investor Modal footer');
} else {
  console.log('footerTarget not matched');
}

if (isCRLF) {
  code = code.replace(/\n/g, '\r\n');
}

fs.writeFileSync('src/pages/Sacco/index.jsx', code, 'utf8');
console.log('Finished updating Edit Investor modal');


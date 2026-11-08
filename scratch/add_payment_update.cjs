const fs = require('fs');

let raw = fs.readFileSync('src/pages/Sacco/index.jsx', 'utf8');
// Normalize to LF for easy manipulation
let isCRLF = raw.includes('\r\n');
let code = raw.replace(/\r\n/g, '\n');

// 3. Add handleRecordInvestmentPayment
if (!code.includes('handleRecordInvestmentPayment')) {
  const saveInvestorTarget = "setInvestorForm(initialInvestorForm)\n  }";
  const paymentHandler = `

  const handleRecordInvestmentPayment = async (e) => {
    e.preventDefault()
    const amountNum = Number(investmentPaymentForm.amount) || 0
    if (amountNum <= 0) {
      alert('Please enter a valid payment amount.')
      return
    }
    const invId = investmentPaymentForm.investorId || selectedInvestorForPayment?.id
    if (!invId) {
      alert('Please select an investor.')
      return
    }
    const invObj = investors.find(i => i.id === invId)
    if (!invObj) {
      alert('Investor not found.')
      return
    }

    const res = await recordInvestorPayment(invId, amountNum, {
      date: investmentPaymentForm.date || format(new Date(), 'yyyy-MM-dd'),
      paymentMethod: investmentPaymentForm.paymentMethod || 'Cash',
      isBanked: Boolean(investmentPaymentForm.isBanked),
      category: 'Investment Club',
      description: investmentPaymentForm.description || \`Investment Club payment from \${invObj.name}\`
    })

    if (res?.success) {
      setIsAddPaymentModalOpen(false)
      setSelectedInvestorForPayment(null)
      alert(\`Payment of \${formatUGX(amountNum)} for \${invObj.name} recorded and posted to the Income Ledger!\`)
    } else {
      alert(res?.error || 'Failed to record payment.')
    }
  }`;

  const idx = code.indexOf(saveInvestorTarget);
  if (idx !== -1) {
    code = code.slice(0, idx + saveInvestorTarget.length) + paymentHandler + code.slice(idx + saveInvestorTarget.length);
    console.log('Added handleRecordInvestmentPayment');
  } else {
    console.error('saveInvestorTarget not found');
  }
}

// 4. Add action button to investorColumns
if (!code.includes('title="Add Payment"')) {
  const actionsSearch = `{ key: 'actions', label: 'ACTIONS', sortable: false, render: (_, row) => (
      <div className="flex items-center gap-1.5">
        <button onClick={() => {
          setEditingInvestor(row)`;
  const actionsReplace = `{ key: 'actions', label: 'ACTIONS', sortable: false, render: (_, row) => (
      <div className="flex items-center gap-1.5">
        <button onClick={() => {
          setSelectedInvestorForPayment(row)
          setInvestmentPaymentForm({
            investorId: row.id,
            amount: '',
            date: format(new Date(), 'yyyy-MM-dd'),
            paymentMethod: 'Cash',
            isBanked: false,
            description: \`Investment Club payment from \${row.name}\`
          })
          setIsAddPaymentModalOpen(true)
        }} className="p-1 rounded-lg hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 transition-colors" title="Add Payment">
          <CreditCard size={13} />
        </button>
        <button onClick={() => {
          setEditingInvestor(row)`;
  if (code.includes(actionsSearch)) {
    code = code.replace(actionsSearch, actionsReplace);
    console.log('Added action button to investorColumns');
  } else {
    console.error('actionsSearch not found');
  }
}

// 5. Add button in tab header
if (!code.includes('Add Payment\n                  </button>')) {
  const headerSearch = `<button onClick={() => { setEditingInvestor(null); setInvestorForm(initialInvestorForm); setIsInvestorModalOpen(true) }} className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5">
                    <Plus size={13} /> Add Investor
                  </button>`;
  const headerReplace = `<button onClick={() => {
                    setSelectedInvestorForPayment(null)
                    setInvestmentPaymentForm({
                      investorId: investors[0]?.id || '',
                      amount: '',
                      date: format(new Date(), 'yyyy-MM-dd'),
                      paymentMethod: 'Cash',
                      isBanked: false,
                      description: ''
                    })
                    setIsAddPaymentModalOpen(true)
                  }} className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 border border-emerald-500/30">
                    <CreditCard size={13} /> Add Payment
                  </button>
                  <button onClick={() => { setEditingInvestor(null); setInvestorForm(initialInvestorForm); setIsInvestorModalOpen(true) }} className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5">
                    <Plus size={13} /> Add Investor
                  </button>`;
  if (code.includes(headerSearch)) {
    code = code.replace(headerSearch, headerReplace);
    console.log('Added button in tab header');
  } else {
    console.error('headerSearch not found');
  }
}

// 6. Add modal JSX
if (!code.includes('title="Add Investment Club Payment"')) {
  const modalTarget = `            <button type="submit" className="btn-primary py-2 px-5 text-xs">
              {editingInvestor ? 'Save Changes' : 'Add Investor'}
            </button>
          </div>
        </form>
      </Modal>`;

  const modalJSX = `

      {/* ─── MODAL: ADD INVESTMENT CLUB PAYMENT ─────────────────────────────── */}
      <Modal
        isOpen={isAddPaymentModalOpen}
        onClose={() => { setIsAddPaymentModalOpen(false); setSelectedInvestorForPayment(null) }}
        title="Add Investment Club Payment"
      >
        <form onSubmit={handleRecordInvestmentPayment} className="space-y-4">
          <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-xs text-purple-300 flex items-center justify-between">
            <span className="font-semibold">POST TO INCOME LEDGER</span>
            <span className="text-[11px] text-slate-400">Updates investor balance &amp; daily accounts</span>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Select Investor *</label>
            <select
              required
              className="input-field w-full text-xs font-semibold bg-slate-900 text-white"
              value={investmentPaymentForm.investorId || selectedInvestorForPayment?.id || ''}
              onChange={(e) => {
                const found = investors.find(i => i.id === e.target.value)
                setSelectedInvestorForPayment(found || null)
                setInvestmentPaymentForm(p => ({
                  ...p,
                  investorId: e.target.value,
                  description: found ? \`Investment Club payment from \${found.name}\` : ''
                }))
              }}
            >
              <option value="">-- Select Investor --</option>
              {investors.map(inv => (
                <option key={inv.id} value={inv.id}>
                  {inv.name} (Paid: {formatUGX(inv.investmentAmount || 0)} / Bal: {formatUGX(inv.balance || 0)})
                </option>
              ))}
            </select>
          </div>

          {(() => {
            const activeInv = selectedInvestorForPayment || investors.find(i => i.id === investmentPaymentForm.investorId)
            if (!activeInv) return null
            return (
              <div className="grid grid-cols-3 gap-2 p-3 bg-white/5 border border-white/10 rounded-xl text-center">
                <div>
                  <span className="text-[10px] text-slate-400 block">Program</span>
                  <span className="text-xs font-bold text-purple-300">{formatUGX(activeInv.programAmount || 8000000)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Already Paid</span>
                  <span className="text-xs font-bold text-emerald-400">{formatUGX(activeInv.investmentAmount || 0)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Remaining</span>
                  <span className="text-xs font-bold text-amber-400">{formatUGX(activeInv.balance || 0)}</span>
                </div>
              </div>
            )
          })()}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Payment Amount (UGX) *</label>
              <input
                required
                type="number"
                min="1000"
                step="1000"
                placeholder="e.g. 500000"
                className="input-field w-full font-mono font-bold text-emerald-400"
                value={investmentPaymentForm.amount}
                onChange={e => setInvestmentPaymentForm(p => ({ ...p, amount: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Payment Date *</label>
              <input
                required
                type="date"
                className="input-field w-full text-xs bg-slate-900 text-white"
                value={investmentPaymentForm.date}
                onChange={e => setInvestmentPaymentForm(p => ({ ...p, date: e.target.value }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Payment Module / Method *</label>
              <select
                className="input-field w-full text-xs bg-slate-900 text-white"
                value={investmentPaymentForm.paymentMethod}
                onChange={e => setInvestmentPaymentForm(p => ({ ...p, paymentMethod: e.target.value }))}
              >
                <option value="Cash">Cash</option>
                <option value="Bank">Direct Bank</option>
                <option value="MTN MM">MTN Mobile Money</option>
                <option value="Airtel MM">Airtel Money</option>
              </select>
            </div>
            <div className="flex items-center gap-2 pt-6">
              <input
                type="checkbox"
                id="inv-payment-banked"
                className="w-4 h-4 rounded accent-emerald-500"
                checked={investmentPaymentForm.isBanked}
                onChange={e => setInvestmentPaymentForm(p => ({ ...p, isBanked: e.target.checked }))}
              />
              <label htmlFor="inv-payment-banked" className="text-xs font-semibold text-slate-300 cursor-pointer">
                Already in Bank?
              </label>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Description / Notes</label>
            <input
              type="text"
              placeholder="e.g. Investment payment for Phase 1"
              className="input-field w-full text-xs"
              value={investmentPaymentForm.description}
              onChange={e => setInvestmentPaymentForm(p => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => { setIsAddPaymentModalOpen(false); setSelectedInvestorForPayment(null) }}
              className="btn-secondary py-2 px-4 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary py-2 px-4 text-xs flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 font-bold"
            >
              <Check size={14} /> Record &amp; Post to Income Ledger
            </button>
          </div>
        </form>
      </Modal>`;

  const idxModal = code.indexOf(modalTarget);
  if (idxModal !== -1) {
    code = code.slice(0, idxModal + modalTarget.length) + modalJSX + code.slice(idxModal + modalTarget.length);
    console.log('Added modal JSX');
  } else {
    console.error('modalTarget not found');
  }
}

// Convert back to CRLF if needed
if (isCRLF) {
  code = code.replace(/\n/g, '\r\n');
}

fs.writeFileSync('src/pages/Sacco/index.jsx', code, 'utf8');
console.log('All updates applied successfully!');

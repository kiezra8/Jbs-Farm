import { useState, useEffect } from 'react'
import Modal from '../../components/ui/Modal'
import { Users, Coins, PiggyBank, TrendingUp, Save, List, Plus, Edit2, AlertCircle, Trash2, RotateCcw } from 'lucide-react'
import { formatUGX } from '../../utils/formatters'
import { useSaccoStore } from '../../store/useSaccoStore'
import { format } from 'date-fns'
import { FileDown } from 'lucide-react'
import { generateMemberStatementPDF } from '../../utils/memberStatementPdf'

const cleanStr = (str) => {
  if (!str) return ''
  return String(str)
    .replace(/[\u200B-\u200D\uFEFF\u2060\u00A0]/g, '')
    .trim()
    .toLowerCase()
}

export default function MemberDetailsModal({ isOpen, onClose, memberId }) {
  const { 
    members, shares, savings, investors, 
    updateMember, updateShares, updateSavings, convertSavingsToShares, updateInvestor, getMemberTransactions, addTransaction, deleteTransaction, toggleBankedStatus
  } = useSaccoStore()

  const [activeTab, setActiveTab] = useState('biodata')
  
  // Local state for forms
  const [biodata, setBiodata] = useState({ 
    name: '', phone: '', nin: '', category: 'Saving Member', photo: '',
    correctBalance: 0, jan: 0, feb: 0, mar: 0, apr: 0, may: 0, jun: 0,
    jul: 0, aug: 0, sep: 0, oct: 0, nov: 0, dec: 0, total: 0, shares: 0,
    admin: 0, savings: 0, mandatory: 0, withdrawable: 0, requested: 0, difference: 0, noOfShares: 0
  })
  const [shareCount, setShareCount] = useState('1')
  const [savingsAmt, setSavingsAmt] = useState('0')
  const [savingsMode, setSavingsMode] = useState('deposit')
  const [convertAmt, setConvertAmt] = useState('1')
  
  // Investor states
  const [investorData, setInvestorData] = useState({ category: 'Money Maker', investorType: 'Money Maker', investmentPhase: 'Initial', marketingStrategy: false })
  const [investorUnits, setInvestorUnits] = useState('1') // 1 unit = 8M
  const [investorPaid, setInvestorPaid] = useState(0)
  const [editingPaid, setEditingPaid] = useState(false)
  const [editPaidValue, setEditPaidValue] = useState('')
  
  // Add payment states (used for both Savings and Investor in their respective tabs)
  const [paymentMethod, setPaymentMethod] = useState('Cash')
  const [isBanked, setIsBanked] = useState(false)
  const [investorAddPayment, setInvestorAddPayment] = useState('')

  // Resolve member: match by ID, or match by investor record, or fallback
  const resolvedInvestor = investors.find(i => i.id === memberId || i.memberId === memberId)
  const rawMember = members.find(m => m.id === memberId) ||
    (resolvedInvestor?.memberId ? members.find(m => m.id === resolvedInvestor.memberId) : null) ||
    (resolvedInvestor?.name ? members.find(m => cleanStr(m.name) === cleanStr(resolvedInvestor.name)) : null) ||
    (resolvedInvestor ? {
      id: resolvedInvestor.memberId || resolvedInvestor.id,
      name: resolvedInvestor.name || 'Investor',
      category: ['Saving Member', 'Investor', resolvedInvestor.investorType || 'Money Maker'],
      total: Number(resolvedInvestor.investmentAmount) || 0,
      noOfShares: 1,
      admin: 50000
    } : null)

  const member = rawMember
  const memberShares = shares.find(s => s.memberId === member?.id)
  const memberSavings = savings.find(s => s.memberId === member?.id)
  const memberInvestor = resolvedInvestor || investors.find(i => i.memberId === member?.id || (member?.name && i.name && cleanStr(i.name) === cleanStr(member.name)))
  const memberTransactions = member?.id ? getMemberTransactions(member.id) : []

  // Auto-compute total whenever monthly fields change
  const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
  const autoTotal = months.reduce((sum, m) => sum + (Number(biodata[m]) || 0), 0)

  const handleMonthChange = (field, value) => {
    const updated = { ...biodata, [field]: value }
    const newTotal = months.reduce((sum, m) => sum + (Number(updated[m]) || 0), 0)
    setBiodata({ ...updated, total: newTotal })
  }

  useEffect(() => {
    if (member) {
      const cats = member.category
      const categoryArray = Array.isArray(cats) ? cats : (cats ? [cats] : ['Saving Member'])
      setBiodata({
        name: member.name || '', phone: member.phone || '', nin: member.nin || '', 
        category: categoryArray,
        photo: member.photo || '',
        correctBalance: member.correctBalance || 0, jan: member.jan || 0, feb: member.feb || 0, mar: member.mar || 0, apr: member.apr || 0, may: member.may || 0, jun: member.jun || 0,
        jul: member.jul || 0, aug: member.aug || 0, sep: member.sep || 0, oct: member.oct || 0, nov: member.nov || 0, dec: member.dec || 0, total: member.total || 0,
        shares: member.shares || 0, admin: member.admin || 0, savings: member.savings || 0, mandatory: member.mandatory || 0, withdrawable: member.withdrawable || 0,
        requested: member.requested || 0, difference: member.difference || 0, noOfShares: member.noOfShares || 0
      })
      setShareCount(String(memberShares?.shareCount || 1))
      setSavingsAmt('')
      setConvertAmt('1')
      setPaymentMethod('Cash')
      setIsBanked(false)
      setInvestorAddPayment('')

      if (memberInvestor) {
        setInvestorData({
          category: memberInvestor.investorType || memberInvestor.category || 'Money Maker',
          investorType: memberInvestor.investorType || memberInvestor.category || 'Money Maker',
          investmentPhase: memberInvestor.investmentPhase || 'Initial',
          marketingStrategy: memberInvestor.marketingStrategy || false,
          pairedWith: memberInvestor.pairedWith || ''
        })
        const target = memberInvestor.programAmount || memberInvestor.investmentAmount || 8000000
        setInvestorUnits(String(Math.ceil(target / 8000000) || 1))
        setInvestorPaid(Number(memberInvestor.investmentAmount) || 0)
      } else {
        setInvestorUnits('1')
        setInvestorPaid(0)
        setInvestorData(prev => ({ ...prev, pairedWith: '' }))
      }
    }
  }, [member, memberShares, memberSavings, memberInvestor, isOpen])

  if (!member) {
    if (!isOpen) return null
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="Member Details">
        <div className="p-8 text-center space-y-3">
          <AlertCircle className="w-12 h-12 text-amber-400 mx-auto opacity-70" />
          <p className="text-white font-semibold">Member Record Not Found</p>
          <p className="text-xs text-slate-400">Could not locate member details for the requested ID.</p>
          <button onClick={onClose} className="btn-secondary text-xs px-4 py-1.5 mt-2">Close</button>
        </div>
      </Modal>
    )
  }

  const isInvestor = (Array.isArray(biodata.category) ? biodata.category : [biodata.category]).some(c => ['Investor', 'Money Maker', 'New Farmer', 'Phase 3'].includes(c)) || !!memberInvestor || (Number(memberInvestor?.investmentAmount) || 0) > 0;

  const handlePhotoUpload = (e) => {
    const file = e.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => setBiodata(prev => ({ ...prev, photo: reader.result }))
      reader.readAsDataURL(file)
    }
  }

  const handleSaveBiodata = async (e) => {
    e.preventDefault()
    const oldTotal = member.total || 0
    const newTotal = Number(biodata.total) || 0
    const oldAdmin = Number(member.admin) || 0
    const newAdmin = Number(biodata.admin) || 0
    const oldShares = Number(member.shares) || 0
    const newShares = Number(biodata.shares) || 0

    await updateMember(member.id, biodata)

    // Log transaction for monthly contribution changes
    if (newTotal !== oldTotal) {
      const diff = newTotal - oldTotal
      await addTransaction({
        memberId: member.id,
        date: format(new Date(), 'yyyy-MM-dd'),
        type: diff > 0 ? 'Income' : 'Expense',
        source: 'Bank',
        category: 'Monthly Contribution Update',
        amount: Math.abs(diff),
        paymentMethod: 'Manual Edit',
        isBanked: false,
        description: `Monthly contributions updated for ${member.name} (total: ${oldTotal.toLocaleString()} to ${newTotal.toLocaleString()})`
      })
    }

    // Log transaction for admin fee changes
    if (newAdmin !== oldAdmin) {
      const diff = newAdmin - oldAdmin
      await addTransaction({
        memberId: member.id,
        date: format(new Date(), 'yyyy-MM-dd'),
        type: diff > 0 ? 'Income' : 'Expense',
        source: 'Cash',
        category: 'Admin Fee',
        amount: Math.abs(diff),
        paymentMethod: 'Manual Edit',
        isBanked: false,
        description: `Membership fee updated for ${member.name} (${oldAdmin.toLocaleString()} to ${newAdmin.toLocaleString()})`
      })
    }

    // Log transaction for shares amount changes
    if (newShares !== oldShares) {
      const diff = newShares - oldShares
      await addTransaction({
        memberId: member.id,
        date: format(new Date(), 'yyyy-MM-dd'),
        type: diff > 0 ? 'Income' : 'Expense',
        source: 'Cash',
        category: 'Shares Amount Update',
        amount: Math.abs(diff),
        paymentMethod: 'Manual Edit',
        isBanked: false,
        description: `Shares amount updated for ${member.name} (${oldShares.toLocaleString()} to ${newShares.toLocaleString()})`
      })
    }

    alert('Biodata updated successfully!')
  }

  const handleSaveShares = async (e) => {
    e.preventDefault()
    const newCount = Number(shareCount) || 1
    const oldCount = memberShares?.shareCount || 1
    await updateShares(member.id, newCount)
    
    if (newCount > oldCount) {
      await addTransaction({
        memberId: member.id,
        date: format(new Date(), 'yyyy-MM-dd'),
        type: 'Income',
        source: 'Cash',
        category: 'Share Purchase',
        amount: (newCount - oldCount) * 100000,
        paymentMethod: 'Cash',
        isBanked: false,
        description: `Share purchase for ${member.name} (${oldCount} to ${newCount} shares)`
      })
    } else if (newCount < oldCount) {
      await addTransaction({
        memberId: member.id,
        date: format(new Date(), 'yyyy-MM-dd'),
        type: 'Expense',
        source: 'Cash',
        category: 'Share Reduction',
        amount: (oldCount - newCount) * 100000,
        paymentMethod: 'Cash',
        isBanked: false,
        description: `Share reduction for ${member.name} (${oldCount} to ${newCount} shares)`
      })
    }
    alert('Shares updated successfully!')
  }

  const handleSaveSavings = async (e) => {
    e.preventDefault()
    const current = memberSavings?.savingAmount || 0
    const delta = Number(savingsAmt) || 0
    if (delta <= 0) return alert('Enter a valid amount')

    const finalAmount = savingsMode === 'deposit' ? current + delta : Math.max(0, current - delta)
    await updateSavings(member.id, finalAmount)
    
    await addTransaction({
      memberId: member.id,
      date: format(new Date(), 'yyyy-MM-dd'),
      type: savingsMode === 'deposit' ? 'Income' : 'Expense',
      source: isBanked ? 'Bank' : paymentMethod,
      category: 'Savings',
      amount: delta,
      paymentMethod,
      isBanked,
      description: `${savingsMode === 'deposit' ? 'Deposited' : 'Withdrew'} savings for ${member.name}`
    })

    alert(`Savings ${savingsMode === 'deposit' ? 'deposited' : 'withdrawn'} successfully!`)
    setSavingsAmt('')
  }

  const handleConvert = async (e) => {
    e.preventDefault()
    const res = await convertSavingsToShares(member.id, convertAmt)
    if (res.success) {
      alert('Conversion successful!')
      setConvertAmt('1')
    } else {
      alert(res.error || 'Conversion failed.')
    }
  }

  const handleSaveInvestorConfig = async (e) => {
    e.preventDefault()
    const isPaired = !!investorData.pairedWith
    const units = 1
    const rawTarget = 8000000
    const targetAmount = isPaired ? rawTarget / 2 : rawTarget
    
    if (memberInvestor) {
      await updateInvestor(memberInvestor.id, {
        ...investorData,
        programAmount: targetAmount,
        investmentAmount: investorPaid,
        pairedWith: investorData.pairedWith || '',
        memberId: member.id
      })
    } else {
      await updateInvestor(crypto.randomUUID(), {
        memberId: member.id,
        ...investorData,
        programAmount: targetAmount,
        investmentAmount: investorPaid,
        pairedWith: investorData.pairedWith || ''
      })
    }
    alert('Investor config saved!')
  }

  const handleAddInvestorPayment = async (e) => {
    e.preventDefault()
    const amountToAdd = Number(investorAddPayment) || 0
    if (amountToAdd <= 0) return alert('Enter a valid payment amount')

    let invId = memberInvestor?.id
    if (!memberInvestor) {
      invId = crypto.randomUUID()
      await updateInvestor(invId, {
        memberId: member.id,
        ...investorData,
        programAmount: (Number(investorUnits) || 1) * 8000000,
        investmentAmount: 0
      })
    }

    await useSaccoStore.getState().recordInvestorPayment(invId, amountToAdd, {
      paymentMethod,
      isBanked
    })

    // Refresh display value
    const updatedInv = useSaccoStore.getState().investors.find(i => i.memberId === member.id)
    if (updatedInv) {
      setInvestorPaid(Number(updatedInv.investmentAmount) || 0)
    }
    setInvestorAddPayment('')
    alert('Investment payment recorded successfully!')
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Member Details: ${member.name}`} size="lg">
      <div className="flex items-center justify-between border-b border-white/10 mb-4 pb-1 gap-2 flex-wrap">
        <div className="flex overflow-x-auto scrollbar-none">
        <button type="button" onClick={() => setActiveTab('biodata')} className={`px-4 py-2 text-sm font-semibold border-b-2 flex items-center gap-2 ${activeTab === 'biodata' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-white'}`}><Users size={16}/> Biodata</button>
        <button type="button" onClick={() => setActiveTab('shares')} className={`px-4 py-2 text-sm font-semibold border-b-2 flex items-center gap-2 ${activeTab === 'shares' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-white'}`}><Coins size={16}/> Shares</button>
        <button type="button" onClick={() => setActiveTab('savings')} className={`px-4 py-2 text-sm font-semibold border-b-2 flex items-center gap-2 ${activeTab === 'savings' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-white'}`}><PiggyBank size={16}/> Savings</button>
        {isInvestor && (
          <button type="button" onClick={() => setActiveTab('investor')} className={`px-4 py-2 text-sm font-semibold border-b-2 flex items-center gap-2 ${activeTab === 'investor' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-white'}`}><TrendingUp size={16}/> Investor</button>
        )}
        <button type="button" onClick={() => setActiveTab('history')} className={`px-4 py-2 text-sm font-semibold border-b-2 flex items-center gap-2 ${activeTab === 'history' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-slate-400 hover:text-white'}`}><List size={16}/> History</button>
        </div>
        <button type="button" onClick={() => generateMemberStatementPDF({ member, shares: memberShares, savings: memberSavings, investor: memberInvestor, transactions: memberTransactions })} className="btn-secondary text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10 text-xs py-1.5 px-3 flex items-center gap-1.5 shrink-0 mb-1">
          <FileDown size={14} /> Print Statement PDF
        </button>
      </div>

      <div className="max-h-[60vh] overflow-y-auto pr-2">
        {activeTab === 'biodata' && (
          <form onSubmit={handleSaveBiodata} className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="col-span-2 md:col-span-4 flex flex-col items-center pb-2 border-b border-white/5">
                <div className="relative group">
                  <div className="w-20 h-20 rounded-2xl overflow-hidden bg-white/5 border border-white/10 flex items-center justify-center">
                    {biodata.photo ? <img src={biodata.photo} alt="Preview" className="w-full h-full object-cover" /> : <Users size={32} className="text-slate-500" />}
                  </div>
                  <input type="file" accept="image/*" id="photo-upload-detail" onChange={handlePhotoUpload} className="hidden" />
                  <label htmlFor="photo-upload-detail" className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[10px] text-white font-medium rounded-2xl cursor-pointer transition-opacity">Upload</label>
                </div>
              </div>
              <div className="col-span-2 md:col-span-4 grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="col-span-2"><label className="block text-xs font-medium text-slate-400 mb-1">Full Name</label><input required type="text" className="input-field" value={biodata.name} onChange={e => setBiodata({...biodata, name: e.target.value})} /></div>
                <div><label className="block text-xs font-medium text-slate-400 mb-1">Phone</label><input type="tel" className="input-field" value={biodata.phone} onChange={e => setBiodata({...biodata, phone: e.target.value})} /></div>
                <div><label className="block text-xs font-medium text-slate-400 mb-1">NIN</label><input type="text" className="input-field" value={biodata.nin} onChange={e => setBiodata({...biodata, nin: e.target.value})} /></div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-2">Category (All members are Saving Members; select additional categories)</label>
                  <div className="flex flex-wrap gap-2">
                    {['Saving Member', 'Pioneer', 'Investor'].map(cat => {
                      const catArr = Array.isArray(biodata.category) ? biodata.category : [biodata.category || 'Saving Member']
                      const isSaving = cat === 'Saving Member'
                      const selected = isSaving || (cat === 'Investor'
                        ? catArr.some(c => ['Investor', 'Money Maker', 'New Farmer'].includes(c))
                        : catArr.includes(cat))

                      return (
                        <button key={cat} type="button" onClick={() => {
                          if (isSaving) return // Always mandatory for all members
                          let updated
                          if (selected) {
                            if (cat === 'Investor') {
                              updated = catArr.filter(c => !['Investor', 'Money Maker', 'New Farmer', 'Phase 3'].includes(c))
                            } else {
                              updated = catArr.filter(c => c !== cat)
                            }
                          } else {
                            if (cat === 'Investor') {
                              updated = [...catArr.filter(c => !['Investor', 'Money Maker', 'New Farmer', 'Phase 3'].includes(c)), 'Investor', 'Money Maker']
                            } else {
                              updated = [...catArr, cat]
                            }
                          }
                          // Ensure 'Saving Member' is always included
                          if (!updated.includes('Saving Member')) updated.unshift('Saving Member')
                          setBiodata({...biodata, category: updated})
                        }} className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                          selected 
                            ? cat === 'Investor' ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 shadow-sm' 
                              : cat === 'Pioneer' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm'
                              : 'bg-blue-500/20 text-blue-300 border-blue-500/40 cursor-default'
                            : 'bg-slate-800 text-slate-400 border-white/5 hover:bg-slate-700 hover:text-white'
                        }`}>
                          {cat} {isSaving && '(Core)'}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Monthly Breakdown with Color Marks */}
              <div className="col-span-2 md:col-span-4 mt-4 mb-2">
                <div className="flex justify-between items-center border-b border-white/10 pb-2">
                  <h4 className="text-sm font-semibold text-emerald-400">Monthly Contributions (2026)</h4>
                  <span className="text-xs text-slate-400">Auto-total: <span className="text-emerald-400 font-bold">{autoTotal.toLocaleString()}</span></span>
                </div>
              </div>
              <div className="col-span-2 md:col-span-4">
                <label className="block text-[10px] font-medium text-slate-400 mb-1">Correct Balance (Jan 30)</label>
                <input type="number" className="input-field bg-slate-800" value={biodata.correctBalance} onChange={e => setBiodata({...biodata, correctBalance: e.target.value})} />
              </div>
              {[
                { key: 'jan', label: 'Jan' }, { key: 'feb', label: 'Feb' }, { key: 'mar', label: 'Mar' },
                { key: 'apr', label: 'Apr' }, { key: 'may', label: 'May' }, { key: 'jun', label: 'Jun' },
                { key: 'jul', label: 'Jul' }, { key: 'aug', label: 'Aug' }, { key: 'sep', label: 'Sep' },
                { key: 'oct', label: 'Oct' }, { key: 'nov', label: 'Nov' }, { key: 'dec', label: 'Dec' },
              ].map(({ key, label }) => {
                const paid = Number(biodata[key]) > 0
                return (
                  <div key={key} className={`relative rounded-xl border p-2 transition-all ${paid ? 'PAID' : 'DUE'}`}>
                    <div className="flex items-center justify-between mb-1">
                      <label className={`block text-[10px] font-semibold ${paid ? 'PAID' : 'DUE'}`}>{label}</label>
                      <span className={`text-[8px] font-bold px-1 rounded ${paid ? 'PAID' : 'DUE'}`}>{paid ? 'PAID' : 'DUE'}</span>
                    </div>
                    <input type="number" className="w-full bg-transparent text-xs text-white outline-none border-none" value={biodata[key]} onChange={e => handleMonthChange(key, e.target.value)} />
                  </div>
                )
              })}
              
              <div className="col-span-2 md:col-span-4 mt-4 mb-2">
                <h4 className="text-sm font-semibold text-emerald-400 border-b border-white/10 pb-2">Financial Breakdown</h4>
              </div>
              <div className="col-span-2 md:col-span-4">
                <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <span className="text-xs font-medium text-emerald-400">Auto-computed Total</span>
                  <span className="text-lg font-bold text-white">{autoTotal.toLocaleString()}</span>
                </div>
              </div>
              <div><label className="block text-[10px] font-medium text-slate-400 mb-1">Shares Amount</label><input type="number" className="input-field" value={biodata.shares} onChange={e => setBiodata({...biodata, shares: e.target.value})} /></div>
              <div><label className="block text-[10px] font-medium text-slate-400 mb-1">No. Of Shares</label><input type="number" className="input-field" value={biodata.noOfShares} onChange={e => setBiodata({...biodata, noOfShares: e.target.value})} /></div>
              <div><label className="block text-[10px] font-medium text-slate-400 mb-1">Membership fee</label><input type="number" className="input-field" value={biodata.admin} onChange={e => setBiodata({...biodata, admin: e.target.value})} /></div>
              <div><label className="block text-[10px] font-medium text-slate-400 mb-1">Savings</label><input type="number" className="input-field" value={biodata.savings} onChange={e => setBiodata({...biodata, savings: e.target.value})} /></div>
              <div><label className="block text-[10px] font-medium text-slate-400 mb-1">Mandatory</label><input type="number" className="input-field" value={biodata.mandatory} onChange={e => setBiodata({...biodata, mandatory: e.target.value})} /></div>
              <div><label className="block text-[10px] font-medium text-slate-400 mb-1">Withdrawable</label><input type="number" className="input-field bg-blue-500/10" value={biodata.withdrawable} onChange={e => setBiodata({...biodata, withdrawable: e.target.value})} /></div>
              <div><label className="block text-[10px] font-medium text-slate-400 mb-1">Requested</label><input type="number" className="input-field bg-orange-500/10" value={biodata.requested} onChange={e => setBiodata({...biodata, requested: e.target.value})} /></div>
              <div><label className="block text-[10px] font-medium text-slate-400 mb-1">Difference</label><input type="number" className="input-field bg-red-500/10" value={biodata.difference} onChange={e => setBiodata({...biodata, difference: e.target.value})} /></div>
            </div>
            <div className="flex justify-end pt-4"><button type="submit" className="btn-primary flex gap-2 items-center"><Save size={16}/> Save Biodata</button></div>
          </form>
        )}

        {activeTab === 'shares' && (
          <form onSubmit={handleSaveShares} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Current Shares</label>
              <input required type="number" min="1" className="input-field font-bold text-lg" value={shareCount} onChange={e => setShareCount(e.target.value)} />
            </div>
            <div className="bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-xl flex items-center justify-between">
              <span className="text-xs font-medium text-emerald-400">Total Value:</span>
              <span className="text-sm font-bold text-white">{formatUGX((Number(shareCount) || 1) * 100000)}</span>
            </div>
            <div className="flex justify-end pt-4"><button type="submit" className="btn-primary flex gap-2 items-center"><Save size={16}/> Update Shares</button></div>
          </form>
        )}

        {activeTab === 'savings' && (
          <div className="space-y-6">
            <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl flex flex-col items-center">
              <p className="text-xs text-blue-400 mb-1">Current Savings Balance</p>
              <p className="text-2xl font-bold text-white">{formatUGX(memberSavings?.savingAmount || 0)}</p>
            </div>

            <form onSubmit={handleSaveSavings} className="space-y-4 p-4 border border-white/10 rounded-xl">
              <h4 className="font-semibold text-white mb-2">Deposit / Withdraw</h4>
              <div className="flex gap-2">
                <button type="button" onClick={() => setSavingsMode('deposit')} className={`flex-1 py-2 rounded-xl border text-sm font-semibold transition-colors ${savingsMode === 'deposit' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-white/5 text-slate-400 border-transparent hover:bg-white/10'}`}>Deposit</button>
                <button type="button" onClick={() => setSavingsMode('withdraw')} className={`flex-1 py-2 rounded-xl border text-sm font-semibold transition-colors ${savingsMode === 'withdraw' ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-white/5 text-slate-400 border-transparent hover:bg-white/10'}`}>Withdraw</button>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-1">Amount (UGX)</label>
                  <input required type="number" min="1" className="input-field" value={savingsAmt} onChange={e => setSavingsAmt(e.target.value)} />
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Payment Method</label>
                  <select className="input-field text-xs" value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                    <option value="Cash">Cash</option><option value="Bank">Bank</option><option value="MTN MM">MTN MM</option><option value="Airtel MM">Airtel MM</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 mt-6">
                  <input type="checkbox" id="banked-toggle" className="w-4 h-4" checked={isBanked} onChange={e => setIsBanked(e.target.checked)} />
                  <label htmlFor="banked-toggle" className="text-xs text-slate-400">Already in Bank?</label>
                </div>
              </div>
              <div className="flex justify-end"><button type="submit" className="btn-secondary flex gap-2 items-center"><Save size={16}/> Apply Amount</button></div>
            </form>

            <form onSubmit={handleConvert} className="space-y-4 p-4 border border-white/10 rounded-xl">
              <h4 className="font-semibold text-purple-400 mb-2">Convert Savings to Shares</h4>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Number of Shares to Buy</label>
                <input required type="number" min="1" max={Math.floor((memberSavings?.savingAmount || 0) / 100000)} className="input-field" value={convertAmt} onChange={e => setConvertAmt(e.target.value)} />
              </div>
              <p className="text-xs text-slate-500">Cost: {(Number(convertAmt) * 100000).toLocaleString()} UGX</p>
              <div className="flex justify-end"><button type="submit" className="btn-secondary text-purple-400 flex gap-2 items-center border-purple-500/30 hover:bg-purple-500/20"><Coins size={16}/> Convert</button></div>
            </form>
          </div>
        )}

        {activeTab === 'investor' && isInvestor && (() => {
          const isPaired = !!investorData.pairedWith
          const units = Number(investorUnits) || 1
          const targetAmt = isPaired ? (units * 8000000) / 2 : (units * 8000000)
          const remBal = Math.max(0, targetAmt - investorPaid)
          const isCleared = memberInvestor?.status === 'CLEARED' || investorPaid >= targetAmt || remBal === 0
          const isBankedVerified = Boolean(
            memberInvestor?.isBanked || 
            memberInvestor?.status === 'BANKED'
          )

          return (
          <div className="space-y-6">
            <div className="bg-purple-500/10 border border-purple-500/20 p-4 rounded-xl">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 items-center">
                <div>
                  <p className="text-xs text-purple-400 mb-1">Target Amount</p>
                  <p className="text-xl font-bold text-white">{formatUGX(targetAmt)}</p>
                  <p className="text-[10px] text-slate-400">{units} Unit(s) {isPaired ? '(50% Paired Share)' : '(Full Share)'}</p>
                </div>
                <div>
                  <p className="text-xs text-emerald-400 mb-1">Total Paid</p>
                  {editingPaid ? (
                    <div className="flex gap-2 items-center">
                      <input
                        type="number" min="0"
                        className="input-field text-sm font-bold w-32"
                        value={editPaidValue}
                        onChange={e => setEditPaidValue(e.target.value)}
                        autoFocus
                      />
                      <button type="button" className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold" onClick={async () => {
                        const newAmt = Number(editPaidValue) || 0
                        const oldAmt = investorPaid || 0
                        const invId = memberInvestor?.id
                        if (invId) {
                          await updateInvestor(invId, { ...memberInvestor, investmentAmount: newAmt, memberId: member.id })
                          setInvestorPaid(newAmt)
                          if (newAmt !== oldAmt) {
                            const diff = newAmt - oldAmt
                            await addTransaction({
                              memberId: member.id,
                              date: format(new Date(), 'yyyy-MM-dd'),
                              type: diff > 0 ? 'Income' : 'Expense',
                              source: 'Bank',
                              category: 'Investment Adjustment',
                              amount: Math.abs(diff),
                              paymentMethod: 'Manual Edit',
                              isBanked: false,
                              description: `Investment paid amount adjusted for ${member.name} (${oldAmt.toLocaleString()} to ${newAmt.toLocaleString()})`
                            })
                          }
                        }
                        setEditingPaid(false)
                      }}>Save</button>
                      <button type="button" className="text-xs text-slate-400 hover:text-slate-300" onClick={() => setEditingPaid(false)}>Cancel</button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <p className="text-xl font-bold text-white">{formatUGX(investorPaid)}</p>
                      <button type="button" title="Edit paid amount" className="text-slate-500 hover:text-emerald-400 transition-colors" onClick={() => { setEditPaidValue(String(investorPaid)); setEditingPaid(true) }}>
                        <Edit2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-1">Remaining Balance</p>
                  <p className="text-xl font-bold min-h-[28px]">
                    {isBankedVerified || remBal <= 0 ? (
                      <span></span>
                    ) : (
                      <span className="text-red-400 font-bold">{formatUGX(remBal)}</span>
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-1">Banking Verification</p>
                  <button
                    type="button"
                    onClick={async () => {
                      const newBanked = !isBankedVerified
                      if (memberInvestor?.id) {
                        await updateInvestor(memberInvestor.id, {
                          ...memberInvestor,
                          isBanked: newBanked,
                          status: newBanked ? 'BANKED' : (remBal <= 0 ? 'CLEARED' : 'PENDING'),
                          memberId: member.id
                        })
                      } else {
                        await updateInvestor(crypto.randomUUID(), {
                          memberId: member.id,
                          ...investorData,
                          programAmount: targetAmt,
                          investmentAmount: investorPaid,
                          isBanked: newBanked,
                          status: newBanked ? 'BANKED' : (remBal <= 0 ? 'CLEARED' : 'PENDING')
                        })
                      }
                      // Synchronize member transactions related to investment
                      const invTxs = memberTransactions.filter(t => 
                        (t.category || '').toLowerCase().includes('invest') || 
                        (t.description || '').toLowerCase().includes('invest')
                      )
                      for (const t of invTxs) {
                        if (Boolean(t.isBanked) !== newBanked) {
                          await toggleBankedStatus(t.id)
                        }
                      }
                    }}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-lg border w-full flex items-center justify-center gap-1.5 transition-all ${
                      isBankedVerified
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                        : 'bg-orange-500/20 text-orange-300 border-orange-500/40 hover:bg-orange-500/30'
                    }`}
                    title="Click to toggle banking verification"
                  >
                    {isBankedVerified ? 'Banked' : 'Bank'}
                  </button>
                </div>
              </div>
            </div>

            <form onSubmit={handleAddInvestorPayment} className="space-y-4 p-4 border border-white/10 rounded-xl">
              <h4 className="font-semibold text-emerald-400 mb-2 flex items-center gap-2"><Plus size={16}/> Add Payment</h4>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-1">Amount to Add (UGX)</label>
                  <input required type="number" min="1" className="input-field" value={investorAddPayment} onChange={e => setInvestorAddPayment(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Payment Method</label>
                  <select className="input-field text-xs" value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                    <option value="Cash">Cash</option><option value="Bank">Bank</option><option value="MTN MM">MTN MM</option><option value="Airtel MM">Airtel MM</option><option value="Cheque">Cheque</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 mt-6">
                  <input type="checkbox" id="inv-banked-toggle" className="w-4 h-4" checked={isBanked} onChange={e => setIsBanked(e.target.checked)} />
                  <label htmlFor="inv-banked-toggle" className="text-xs text-slate-400">Already in Bank?</label>
                </div>
              </div>
              <div className="flex justify-end"><button type="submit" className="btn-primary flex gap-2 items-center"><Save size={16}/> Record Payment</button></div>
            </form>

            <form onSubmit={handleSaveInvestorConfig} className="space-y-4 pt-4 border-t border-white/10">
              <h4 className="font-semibold text-slate-300">Investor Configuration</h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Investor Type</label>
                  <select className="input-field bg-slate-900 text-white" value={investorData.investorType || investorData.category || 'Money Maker'} onChange={e => setInvestorData({...investorData, investorType: e.target.value, category: e.target.value})}>
                    <option value="Money Maker" className="bg-slate-900 text-white"> Money Maker</option>
                    <option value="New Farmer" className="bg-slate-900 text-white"> New Farmer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">Investment Phase</label>
                  <select className="input-field bg-slate-900 text-white" value={investorData.investmentPhase || 'Phase 1'} onChange={e => setInvestorData({...investorData, investmentPhase: e.target.value})}>
                    <option value="Phase 1" className="bg-slate-900 text-white">Phase 1</option>
                    <option value="Phase 2" className="bg-slate-900 text-white">Phase 2</option>
                    <option value="Phase 3" className="bg-slate-900 text-white">Phase 3</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-1">Program Unit</label>
                  <div className="input-field bg-slate-900 text-purple-200 font-mono flex items-center justify-between">
                    <span>8,000,000 UGX</span>
                    <span className="text-xs text-purple-400 font-bold">1 Unit</span>
                  </div>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-1">Pairing Status</label>
                  <select className="input-field" value={investorData.pairedWith || ''} onChange={e => setInvestorData({...investorData, pairedWith: e.target.value})}>
                    <option value="">Alone (Single Investor)</option>
                    {members
                      .filter(m => m.id !== member.id && (Array.isArray(m.category) ? m.category : [m.category]).some(c => ['Investor', 'Money Maker', 'New Farmer'].includes(c)))
                      .map(m => (
                        <option key={m.id} value={m.id}>Paired with {m.name}</option>
                      ))
                    }
                  </select>
                  <p className="text-[10px] text-slate-500 mt-1">Paired investors pay 50% of the total unit cost (e.g. 4M for 1 unit).</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-xl border border-yellow-500/20 bg-yellow-500/5">
                <input type="checkbox" id="mkt-toggle-detail" className="w-4 h-4 rounded accent-yellow-500" checked={investorData.marketingStrategy || false} onChange={e => setInvestorData({...investorData, marketingStrategy: e.target.checked})} />
                <label htmlFor="mkt-toggle-detail" className="text-sm font-semibold text-yellow-400 cursor-pointer">Marketing Strategy <span className="text-[10px] text-slate-500 font-normal">(number shown but money NOT counted)</span></label>
              </div>
              <div className="flex justify-end pt-4"><button type="submit" className="btn-secondary flex gap-2 items-center border-slate-500"><Save size={16}/> Save Configuration</button></div>
            </form>

            {/* Investor Payment Transaction History */}
            <div className="space-y-3 pt-4 border-t border-white/10">
              <h4 className="font-semibold text-slate-300 text-sm">Investor Payment History</h4>
              {memberTransactions.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No transaction records found for this member.</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {memberTransactions.map(tx => (
                    <div key={tx.id} className="p-2.5 rounded-xl border border-white/10 flex justify-between items-center bg-white/5 text-xs gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] text-slate-400 font-medium">{(() => { try { return format(new Date(tx.date), 'dd MMM yyyy') } catch { return tx.date } })()}</p>
                        <p className="font-semibold text-white truncate">{tx.category}</p>
                        <p className="text-[10px] text-slate-400 truncate">{tx.description}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <p className={`font-bold ${tx.type === 'Income' ? 'text-emerald-400' : 'text-red-400'}`}>
                            {tx.type === 'Income' ? '+' : '-'}{formatUGX(tx.amount)}
                          </p>
                          <p className="text-[9px] text-slate-500">{tx.paymentMethod}</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            if (window.confirm(`Reverse and delete this transaction of ${formatUGX(tx.amount)}? This will sync immediately across all devices.`)) {
                              await deleteTransaction(tx.id)
                            }
                          }}
                          className="p-1 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-colors"
                          title="Reverse / Delete Transaction"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          )})()}

        {activeTab === 'history' && (
          <div className="space-y-4">
            <h4 className="font-semibold text-slate-300 border-b border-white/10 pb-2">Transaction History</h4>
            {memberTransactions.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                <List size={48} className="mx-auto mb-3 opacity-20" />
                <p>No transactions recorded yet.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {memberTransactions.map(tx => (
                  <div key={tx.id} className="p-3 rounded-xl border border-white/10 flex justify-between items-center bg-white/5 hover:bg-white/10 transition-colors gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-400 font-medium">{(() => { try { return format(new Date(tx.date), 'dd MMM yyyy') } catch { return tx.date } })()}</p>
                      <p className="font-semibold text-white truncate">{tx.category}</p>
                      <p className="text-[10px] text-slate-400 truncate">{tx.description}</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <p className={`font-bold ${tx.type === 'Income' ? 'text-emerald-400' : 'text-red-400'}`}>
                          {tx.type === 'Income' ? '+' : '-'}{formatUGX(tx.amount)}
                        </p>
                        <p className="text-[10px] text-slate-500">{tx.paymentMethod}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (window.confirm(`Reverse and delete this transaction of ${formatUGX(tx.amount)}? This will sync immediately across all devices.`)) {
                            await deleteTransaction(tx.id)
                          }
                        }}
                        className="p-1.5 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-colors"
                        title="Reverse / Delete Transaction"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}

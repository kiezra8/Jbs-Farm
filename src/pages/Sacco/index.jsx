import { useEffect, useState, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search, Filter, Calendar, Check, AlertTriangle, ArrowRight, Upload, Edit2, Trash2, Building2, Users, Coins, TrendingUp, Wallet, PiggyBank, DollarSign, Download, FileText, FileSpreadsheet, CheckCircle2, Clock, ArrowRightLeft, Sprout, Banknote, Loader2, AlertCircle, CreditCard } from 'lucide-react'
import { useSaccoStore, matchTwoFamiliarNames } from '../../store/useSaccoStore'
import DataTable from '../../components/ui/DataTable'
import Modal from '../../components/ui/Modal'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { formatUGX } from '../../utils/formatters'
import { format } from 'date-fns'
import * as XLSX from 'xlsx'
import MemberDetailsModal from './MemberDetailsModal'
import BankLedger from './BankLedger'
import Finance from '../Finance'
import { BANK_OPENING, isNonCash } from '../../utils/bankLedger'
import { exportToPDF, exportToExcel } from '../../utils/exporters'

export default function Sacco() {
  const { 
    members, 
    shares, 
    investors, 
    transactions, 
    savings,
    loading, 
    loadSaccoData, 
    addMember, 
    updateMember, 
    deleteMember, 
    updateShares, 
    updateSavings,
    convertSavingsToShares,
    updateInvestor, 
    addTransaction, 
    updateTransaction,
    deleteTransaction,
    toggleBankedStatus,
    bankAirtelTransactions,
    recordInvestorPayment,
    getFinancials,
    selectedYear,
    setSelectedYear,
    addYear1Member,
    updateYear1Member,
    addYear2Member,
    updateYear2Member,
    addInvestorRecord,
    updateInvestorRecord,
    deleteInvestorRecord,
    importSmartExcel,
    restoreCleanDatabase,
    clearDatabase,
    toggleInvestorType
  } = useSaccoStore()

  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') || 'year1'
  const setActiveTab = (tab) => setSearchParams({ tab })
  
  // Modals state
  const [isYear1ModalOpen, setIsYear1ModalOpen] = useState(false)
  const [isYear2ModalOpen, setIsYear2ModalOpen] = useState(false)
  const [isInvestorModalOpen, setIsInvestorModalOpen] = useState(false)
  const [isAddPaymentModalOpen, setIsAddPaymentModalOpen] = useState(false)
  const [selectedInvestorForPayment, setSelectedInvestorForPayment] = useState(null)
  const [investmentPaymentForm, setInvestmentPaymentForm] = useState({
    investorId: '',
    amount: '',
    date: format(new Date(), 'yyyy-MM-dd'),
    paymentMethod: 'Cash',
    isBanked: false,
    description: ''
  })
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false)
  const [isSharesModalOpen, setIsSharesModalOpen] = useState(false)
  const [isSavingsModalOpen, setIsSavingsModalOpen] = useState(false)
  const [isConvertModalOpen, setIsConvertModalOpen] = useState(false)
  const [isTxModalOpen, setIsTxModalOpen] = useState(false)
  
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false)
  const [detailedMemberId, setDetailedMemberId] = useState(null)

  const [editingMember, setEditingMember] = useState(null)
  const [editingSharesMember, setEditingSharesMember] = useState(null)
  const [editingSavingsMember, setEditingSavingsMember] = useState(null)
  const [editingConvertMember, setEditingConvertMember] = useState(null)
  const [editingInvestor, setEditingInvestor] = useState(null)
  
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isTxDeleteOpen, setIsTxDeleteOpen] = useState(false)
  const [isClearAllOpen, setIsClearAllOpen] = useState(false)
  const [selectedItem, setSelectedItem] = useState(null)
  
  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [ledgerDateFilter, setLedgerDateFilter] = useState('')
  const [ledgerMethodFilter, setLedgerMethodFilter] = useState('All')
  const [ledgerBankedFilter, setLedgerBankedFilter] = useState('All')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [investorStatusFilter, setInvestorStatusFilter] = useState('')
  const [investorTypeFilter, setInvestorTypeFilter] = useState('')

  // Form states for Year 1
  const initialYear1Form = {
    name: '', correctBalance: 0,
    jan: 0, feb: 0, mar: 0, apr: 0, may: 0, jun: 0,
    jul: 0, aug: 0, sep: 0, oct: 0, nov: 0, dec: 0,
    total: 0, shares: 0, admin: 50000, savings: 0,
    mandatory: 0, withdrawable: 0, requested: 0, difference: 0, noOfShares: 0
  }
  const [year1Form, setYear1Form] = useState(initialYear1Form)

  // Form states for Year 2
  const initialYear2Form = {
    name: '',
    jan: 0, feb: 0, mar: 0, apr: 0, may: 0, jun: 0,
    jul: 0, aug: 0, sep: 0, oct: 0, nov: 0, dec: 0,
    total: 0, shares: 0, admin: 50000, savings: 0,
    mandatory: 0, withdrawable: 0, difference: 0, requested: 0, noOfShares: 0
  }
  const [year2Form, setYear2Form] = useState(initialYear2Form)

  // Investor Form states
  const initialInvestorForm = {
    name: '',
    category: 'Money Maker',
    investorType: 'Money Maker',
    programAmount: 8000000,
    investmentAmount: 0,
    balance: 8000000,
    status: 'PENDING',
    moneyMakerAmount: 1,
    cowsPerYear: 0
  }
  const [investorForm, setInvestorForm] = useState(initialInvestorForm)

  // General Member Form
  const initialMemberForm = { 
    name: '', phone: '', nin: '', category: ['Saving Member'], photo: '',
    correctBalance: 0, jan: 0, feb: 0, mar: 0, apr: 0, may: 0, jun: 0,
    jul: 0, aug: 0, sep: 0, oct: 0, nov: 0, dec: 0, total: 0, shares: 0,
    admin: 0, savings: 0, mandatory: 0, withdrawable: 0, requested: 0, difference: 0, noOfShares: 0
  }
  const [memberForm, setMemberForm] = useState(initialMemberForm)
  const [shareCountInput, setShareCountInput] = useState('1')
  
  // Savings states
  const [savingsInput, setSavingsInput] = useState('0')
  const [savingsMode, setSavingsMode] = useState('deposit')
  const [paymentMethod, setPaymentMethod] = useState('Cash')
  const [isBanked, setIsBanked] = useState(false)
  
  // Convert states
  const [convertSharesInput, setConvertSharesInput] = useState('1')
  
  const initialTxForm = { date: format(new Date(), 'yyyy-MM-dd'), type: 'Income', category: 'Share Purchase', amount: '', description: '', paymentMethod: 'Cash', isBanked: false }
  const [txForm, setTxForm] = useState(initialTxForm)
  const [importModal, setImportModal] = useState({ isOpen: false, loading: false, fileName: '', step: '', result: null, error: null })

  const universalExcelRef = useRef(null)
  const year1ExcelRef = useRef(null)
  const year2ExcelRef = useRef(null)
  const investorExcelRef = useRef(null)
  const expenseExcelInputRef = useRef(null)

  const [isUnlocked, setIsUnlocked] = useState(() => sessionStorage.getItem('saccoUnlocked') === 'true')
  const [pinInput, setPinInput] = useState('')

  useEffect(() => {
    loadSaccoData()
  }, [])

  const financials = getFinancials()

  // ─── Photo Upload handler ──────────────────────────────────────────────────
  const handlePhotoUpload = (e) => {
    const file = e.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        setMemberForm(prev => ({ ...prev, photo: reader.result }))
      }
      reader.readAsDataURL(file)
    }
  }

  // ─── Smart Excel Import Handler with Strict Per-Tab Modes ─────────────────
  const handleImportWithMode = (e, mode = 'auto') => {
    const file = e.target.files[0]
    if (!file) return

    const modeLabels = {
      year1: 'Financial Year 1',
      year2: 'Financial Year 2',
      investors: 'Investment Club',
      auto: 'Universal Workbook'
    }

    setImportModal({
      isOpen: true,
      loading: true,
      fileName: file.name,
      step: `Reading ${modeLabels[mode] || ''} Excel file...`,
      result: null,
      error: null,
      mode
    })

    const reader = new FileReader()
    reader.onload = async (evt) => {
      try {
        setImportModal(prev => ({ ...prev, step: `Processing ${modeLabels[mode] || ''} records strictly...` }))
        await new Promise(r => setTimeout(r, 60))
        const res = await importSmartExcel(evt.target.result, mode)
        setImportModal({
          isOpen: true,
          loading: false,
          fileName: file.name,
          step: 'Import complete!',
          result: res,
          error: null,
          mode
        })
      } catch (err) {
        console.error('Import error:', err)
        setImportModal({
          isOpen: true,
          loading: false,
          fileName: file.name,
          step: 'Error importing file',
          result: null,
          error: err.message || 'Failed to parse Excel file',
          mode
        })
      }
      e.target.value = null
    }
    reader.onerror = () => {
      setImportModal({
        isOpen: true,
        loading: false,
        fileName: file.name,
        step: 'Error',
        result: null,
        error: 'Could not read file from disk',
        mode
      })
      e.target.value = null
    }
    reader.readAsArrayBuffer(file)
  }

  const handleUniversalImport = (e) => handleImportWithMode(e, 'auto')

  // ─── Expense Excel Import handler (Petty cash / Ledgers) ────────────────────
  const handleExpenseExcelImport = (e) => {
    const file = e.target.files[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = async (evt) => {
      try {
        const bstr = evt.target.result
        const wb = XLSX.read(bstr, { type: 'binary' })
        let importedCount = 0

        for (const sheetName of wb.SheetNames) {
          const ws = wb.Sheets[sheetName]
          const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '', header: 1 })
          if (rawRows.length === 0) continue

          let headerIndex = -1
          for (let idx = 0; idx < Math.min(10, rawRows.length); idx++) {
            const r = rawRows[idx]
            if (r && (r.includes('Particulars') || r.includes('Exepense Particulars') || r.includes('Recipeint') || r.includes('Client Name'))) {
              headerIndex = idx
              break
            }
          }

          if (headerIndex !== -1) {
            for (let i = headerIndex + 1; i < rawRows.length; i++) {
              const row = rawRows[i]
              if (!row || row.length === 0) continue
              // Income / Receipt
              const rAmt = Number(row[4]) || 0
              if (rAmt > 0) {
                await addTransaction({
                  date: format(new Date(), 'yyyy-MM-dd'),
                  type: 'Income',
                  source: 'Petty Cash',
                  category: String(row[1] || 'General Receipt').trim(),
                  amount: rAmt,
                  paymentMethod: 'Cash',
                  isBanked: false,
                  description: String(row[2] || row[1] || 'Petty cash receipt').trim()
                })
                importedCount++
              }
              // Expense / Payment
              const pAmt = Number(row[12]) || 0
              if (pAmt > 0) {
                await addTransaction({
                  date: format(new Date(), 'yyyy-MM-dd'),
                  type: 'Expense',
                  source: 'Petty Cash',
                  category: String(row[9] || 'General Expense').trim(),
                  amount: pAmt,
                  paymentMethod: 'Cash',
                  isBanked: false,
                  description: String(row[10] || row[9] || 'Petty cash expense').trim()
                })
                importedCount++
              }
            }
          }
        }
        alert(`Successfully imported ${importedCount} transactions.`)
      } catch (err) {
        console.error(err)
        alert('Failed to parse Expense Excel file')
      }
      e.target.value = null
    }
    reader.readAsBinaryString(file)
  }

  // ─── Real-Time Year 1 Form Calculators ───────────────────────────────────────
  const updateYear1Field = (field, val) => {
    setYear1Form(prev => {
      const updated = { ...prev, [field]: val }
      const bal = Number(field === 'correctBalance' ? val : updated.correctBalance) || 0
      const monthsSum = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].reduce((sum, m) => {
        return sum + (Number(field === m ? val : updated[m]) || 0)
      }, 0)
      const total = bal + monthsSum
      const shares = Number(field === 'shares' ? val : updated.shares) || 0
      const admin = Number(field === 'admin' ? val : updated.admin) || 0
      const savings = Number(field === 'savings' ? val : updated.savings) || 0
      const withdrawable = Number(field === 'withdrawable' ? val : updated.withdrawable) || 0
      const mandatory = Math.max(0, savings - withdrawable)
      const diff = total - (shares + admin + savings)
      const noOfShares = Math.max(1, Math.floor(shares / 100000))

      return {
        ...updated,
        total,
        mandatory,
        difference: diff,
        noOfShares
      }
    })
  }

  // ─── Real-Time Year 2 Form Calculators ───────────────────────────────────────
  const updateYear2Field = (field, val) => {
    setYear2Form(prev => {
      const updated = { ...prev, [field]: val }
      const monthsSum = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].reduce((sum, m) => {
        return sum + (Number(field === m ? val : updated[m]) || 0)
      }, 0)
      const total = monthsSum
      const shares = Number(field === 'shares' ? val : updated.shares) || 0
      const admin = Number(field === 'admin' ? val : updated.admin) || 0
      const savings = Number(field === 'savings' ? val : updated.savings) || 0
      const withdrawable = Number(field === 'withdrawable' ? val : updated.withdrawable) || 0
      const mandatory = Math.max(0, savings - withdrawable)
      const diff = total - (shares + admin + savings)
      const noOfShares = Math.max(1, Math.floor(shares / 100000))

      return {
        ...updated,
        total,
        mandatory,
        difference: diff,
        noOfShares
      }
    })
  }

  // ─── Real-Time Investor Form Calculators ────────────────────────────────────
  const updateInvestorField = (field, val) => {
    setInvestorForm(prev => {
      const updated = { ...prev, [field]: val }
      const prog = Number(field === 'programAmount' ? val : updated.programAmount) || 8000000
      const paid = Number(field === 'investmentAmount' ? val : updated.investmentAmount) || 0
      const bal = Math.max(0, prog - paid)
      const status = (bal === 0 && paid > 0) ? 'CLEARED' : (field === 'status' ? val : (updated.status || 'PENDING'))

      return {
        ...updated,
        programAmount: prog,
        balance: bal,
        status
      }
    })
  }

  // ─── Save Handlers (Real-time Cloud Persistence) ───────────────────────────
  const handleSaveYear1 = async (e) => {
    e.preventDefault()
    if (editingMember) {
      await updateYear1Member(editingMember.id, year1Form)
    } else {
      await addYear1Member(year1Form)
    }
    setIsYear1ModalOpen(false)
    setEditingMember(null)
    setYear1Form(initialYear1Form)
  }

  const handleSaveYear2 = async (e) => {
    e.preventDefault()
    if (editingMember) {
      await updateYear2Member(editingMember.id, year2Form)
    } else if (isYear3) {
      await addYear2Member(year2Form, 'Financial Year 3', '2027')
    } else {
      await addYear2Member(year2Form)
    }
    setIsYear2ModalOpen(false)
    setEditingMember(null)
    setYear2Form(initialYear2Form)
  }

  const handleSaveInvestorRecord = async (e) => {
    e.preventDefault()
    if (editingInvestor) {
      await updateInvestorRecord(editingInvestor.id, investorForm)
    } else {
      await addInvestorRecord(investorForm)
    }
    setIsInvestorModalOpen(false)
    setEditingInvestor(null)
    setInvestorForm(initialInvestorForm)
  }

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
      description: investmentPaymentForm.description || `Investment Club payment from ${invObj.name}`
    })

    if (res?.success) {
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
      alert(`Payment of ${formatUGX(amountNum)} for ${invObj.name} recorded and posted to the Income Ledger!`)
    } else {
      alert(res?.error || 'Failed to record payment.')
    }
  }

  const handleSaveMember = async (e) => {
    e.preventDefault()
    if (editingMember) {
      await updateMember(editingMember.id, memberForm, selectedYear)
    } else {
      await addMember(memberForm, selectedYear)
    }
    setIsMemberModalOpen(false)
    setEditingMember(null)
    setMemberForm(initialMemberForm)
  }

  const handleSaveTx = async (e) => {
    e.preventDefault()
    await addTransaction(txForm)
    setIsTxModalOpen(false)
    setTxForm(initialTxForm)
  }

  // ─── Data Slicing per Module ───────────────────────────────────────────────
  const year1Members = members.filter(m => m.sheetSource === 'Financial Year 1' || m.sheetSource === 'GENERAL MEMBERSHIP' || m.sheetSource === 'Both Years')
  const year2Members = members.filter(m => m.sheetSource === 'Financial Year 2' || m.sheetSource === 'JUNE MEMBERSHIP' || (m.sheetSource === 'Both Years' && yearlySavings.some(y => y.memberId === m.id && y.year === '2026-2027')))

  const year3Members = members.filter(m => m.sheetSource === 'Financial Year 3')
  const isYear3 = activeTab === 'year3'
  const lateYearMembers = isYear3 ? year3Members : year2Members
  const lateYearLabel = isYear3 ? 'Financial Year 3' : 'Financial Year 2'

  // ─── Helper to identify if any member is an investor (uses 2-familiar-name matching) ─
  const getInvestorForMember = (row) => {
    if (!row) return null
    // Try direct memberId match first
    let inv = investors.find(i => row.id && i.memberId === row.id)
    if (inv) return inv
    // Try exact name match
    inv = investors.find(i => row.name && i.name && i.name.trim().toLowerCase() === row.name.trim().toLowerCase())
    if (inv) return inv
    // Try 2-familiar-name match
    inv = investors.find(i => {
      if (!i.name || !row.name) return false
      const subNames = i.name.includes('&') ? i.name.split('&').map(s => s.trim()) : [i.name]
      return subNames.some(part => matchTwoFamiliarNames(part, row.name))
    })
    return inv || null
  }

  const getInvestorTypeForMember = (row) => {
    const inv = getInvestorForMember(row)
    if (inv) return inv.category || inv.investorType || 'Money Maker'
    const cats = Array.isArray(row.category) ? row.category : [row.category || '']
    if (cats.includes('Money & Farmer')) return 'Money & Farmer'
    if (cats.includes('New Farmer')) return 'New Farmer'
    if (cats.includes('Money Maker')) return 'Money Maker'
    return null
  }

  // Filtered lists
  const filteredYear1 = year1Members.filter(m => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return true
    const nameMatch = (m.name || '').toLowerCase().includes(q)
    const invType = (getInvestorTypeForMember(m) || '').toLowerCase()
    const invMatch = invType.includes(q) || (q === 'investor' && !!invType)
    return nameMatch || invMatch
  })
  const filteredYear2 = lateYearMembers.filter(m => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return true
    const nameMatch = (m.name || '').toLowerCase().includes(q)
    const invType = (getInvestorTypeForMember(m) || '').toLowerCase()
    const invMatch = invType.includes(q) || (q === 'investor' && !!invType)
    return nameMatch || invMatch
  })
  const filteredInvestors = investors.filter(i => {
    const matchesSearch = (i.name || '').toLowerCase().includes(searchQuery.toLowerCase().trim())
    const matchesStatus = investorStatusFilter ? i.status === investorStatusFilter : true
    const cat = (i.category || i.investorType || '').toLowerCase()
    let matchesType = true
    if (investorTypeFilter === 'Money Maker') matchesType = cat === 'money maker'
    else if (investorTypeFilter === 'New Farmer') matchesType = cat === 'new farmer'
    else if (investorTypeFilter === 'Money & Farmer') matchesType = cat === 'money & farmer'
    else if (investorTypeFilter === 'Goat Project') matchesType = cat === 'goat project'
    else matchesType = true
    return matchesSearch && matchesStatus && matchesType
  })

  // Directory all unique members
  const filteredDirectory = members.filter(m => {
    const q = searchQuery.toLowerCase().trim()
    const matchesSearch = (m.name || '').toLowerCase().includes(q) || (m.phone || '').includes(q) || (m.nin || '').toLowerCase().includes(q)
    const cats = Array.isArray(m.category) ? m.category : [m.category || 'Saving Member']
    const matchesCat = categoryFilter ? cats.includes(categoryFilter) : true
    return matchesSearch && matchesCat
  })

  // ─── Summary KPI Stats Calculations ────────────────────────────────────────
  // Year 1 Stats
  const y1TotalPaid = year1Members.reduce((sum, m) => sum + (Number(m.total) || 0), 0)
  const y1CorrectBal = year1Members.reduce((sum, m) => sum + (Number(m.correctBalance) || 0), 0)
  const y1Shares = year1Members.reduce((sum, m) => sum + (Number(m.shares) || 0), 0)
  const y1Admin = year1Members.reduce((sum, m) => sum + (Number(m.admin) || 0), 0)
  const y1Savings = year1Members.reduce((sum, m) => sum + (Number(m.savings) || 0), 0)
  const y1Withdrawable = year1Members.reduce((sum, m) => sum + (Number(m.withdrawable) || 0), 0)

  // Year 2 Stats
  const y2TotalPaid = lateYearMembers.reduce((sum, m) => sum + (Number(m.total) || 0), 0)
  const y2Shares = lateYearMembers.reduce((sum, m) => sum + (Number(m.shares) || 0), 0)
  const y2Admin = lateYearMembers.reduce((sum, m) => sum + (Number(m.admin) || 0), 0)
  const y2Savings = lateYearMembers.reduce((sum, m) => sum + (Number(m.savings) || 0), 0)
  const y2Mandatory = lateYearMembers.reduce((sum, m) => sum + (Number(m.mandatory) || 0), 0)
  const y2Difference = lateYearMembers.reduce((sum, m) => sum + (Number(m.difference) || 0), 0)

  // Investors Stats
  const invTotalPaid = investors.reduce((sum, i) => sum + (Number(i.investmentAmount) || 0), 0)
  const invTotalProgram = investors.reduce((sum, i) => sum + (Number(i.programAmount) || 0), 0)
  const invTotalBalance = investors.reduce((sum, i) => sum + (Number(i.balance) || 0), 0)
  const invClearedCount = investors.filter(i => i.status === 'CLEARED').length
  const invPendingCount = investors.filter(i => i.status !== 'CLEARED').length
  const invMoneyMakerCount = investors.filter(i => (i.category || i.investorType || '').toLowerCase().includes('money') && !(i.category || i.investorType || '').toLowerCase().includes('farmer')).length
  const invNewFarmerCount = investors.filter(i => (i.category || i.investorType || '').toLowerCase().includes('farmer') && !(i.category || i.investorType || '').toLowerCase().includes('money')).length
  const invMoneyFarmerCount = investors.filter(i => (i.category || i.investorType || '').toLowerCase().includes('money') && (i.category || i.investorType || '').toLowerCase().includes('farmer')).length
  const invTotalMM = investors.reduce((sum, i) => sum + (Number(i.moneyMakerAmount) || 0), 0)
  const invTotalNF = investors.reduce((sum, i) => sum + (Number(i.cowsPerYear) || 0), 0)

  // ─── Column Definitions matching Excel EXACTLY ─────────────────────────────
  
  // Year 1 Columns
  const year1Columns = [
    { key: 'index', label: '#', render: (_, row, i) => <span className="text-slate-500 font-medium text-xs">{row.no || (i + 1)}</span> },
    { key: 'name', label: 'NAMES', render: (val, row) => {
      const invType = getInvestorTypeForMember(row)
      let badgeCls = 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
      if (invType === 'New Farmer') badgeCls = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
      if (invType === 'Money & Farmer') badgeCls = 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
      return (
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => { setDetailedMemberId(row.id); setIsDetailsModalOpen(true) }} className="font-semibold text-emerald-400 hover:text-emerald-300 text-left underline decoration-emerald-500/30">
            {val}
          </button>
          {invType ? (
            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide uppercase ${badgeCls}`} title={`JBS Investment Club: ${invType}`}>
              {invType}
            </span>
          ) : null}
        </div>
      )
    }},
    { key: 'correctBalance', label: 'CORRECT BALANCE AS AT 30TH JAN 2026', render: (v) => <span className="font-mono text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'jan', label: 'JAN', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'feb', label: 'FEB', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'mar', label: 'MARCH', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'apr', label: 'APRIL', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'may', label: 'MAY', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'jun', label: 'JUNE', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'jul', label: 'JULY', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'aug', label: 'AUG', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'sep', label: 'SEP', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'oct', label: 'OCT', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'nov', label: 'NOV', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'dec', label: 'DEC', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'total', label: 'TOTAL', render: (v) => <span className="font-bold text-emerald-400">{formatUGX(v)}</span> },
    { key: 'shares', label: 'SHARES', render: (v) => <span className="text-xs text-purple-300 font-medium">{formatUGX(v)}</span> },
    { key: 'admin', label: 'ADMIN', render: (v) => <span className="text-xs text-slate-300">{formatUGX(v)}</span> },
    { key: 'savings', label: 'SAVINGS', render: (v) => <span className="text-xs text-blue-300">{formatUGX(v)}</span> },
    { key: 'mandatory', label: 'MANDATORY', render: (v) => <span className="text-xs">{formatUGX(v)}</span> },
    { key: 'withdrawable', label: 'WITHDRAWABLE SAVING', render: (v) => <span className="text-xs">{formatUGX(v)}</span> },
    { key: 'requested', label: 'REQUESTED', render: (v) => <span className="text-xs text-amber-400">{v ? formatUGX(v) : '0'}</span> },
    { key: 'difference', label: 'DIFFERENCE', render: (v) => <span className="text-xs">{formatUGX(v)}</span> },
    { key: 'noOfShares', label: 'NO OF SHARE', render: (v) => <span className="font-bold text-white text-center block">{v}</span> },
    { key: 'actions', label: 'ACTIONS', sortable: false, render: (_, row) => (
      <div className="flex items-center gap-1.5">
        <button onClick={() => {
          setEditingMember(row)
          setYear1Form({
            name: row.name || '',
            correctBalance: row.correctBalance || 0,
            jan: row.jan || 0, feb: row.feb || 0, mar: row.mar || 0,
            apr: row.apr || 0, may: row.may || 0, jun: row.jun || 0,
            jul: row.jul || 0, aug: row.aug || 0, sep: row.sep || 0,
            oct: row.oct || 0, nov: row.nov || 0, dec: row.dec || 0,
            total: row.total || 0, shares: row.shares || 0, admin: row.admin || 50000,
            savings: row.savings || 0, mandatory: row.mandatory || 0,
            withdrawable: row.withdrawable || 0, requested: row.requested || 0,
            difference: row.difference || 0, noOfShares: row.noOfShares || 0
          })
          setIsYear1ModalOpen(true)
        }} className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white" title="Edit Record">
          <Edit2 size={13} />
        </button>
        <button onClick={() => { setSelectedItem(row); setIsDeleteOpen(true) }} className="p-1 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400" title="Delete">
          <Trash2 size={13} />
        </button>
      </div>
    )}
  ]

  // Year 2 Columns
  const year2Columns = [
    { key: 'index', label: '#', render: (_, row, i) => <span className="text-slate-500 font-medium text-xs">{row.no || (i + 1)}</span> },
    { key: 'name', label: 'NAMES', render: (val, row) => {
      const invType = getInvestorTypeForMember(row)
      let badgeCls = 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
      if (invType === 'New Farmer') badgeCls = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
      if (invType === 'Money & Farmer') badgeCls = 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
      return (
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => { setDetailedMemberId(row.id); setIsDetailsModalOpen(true) }} className="font-semibold text-emerald-400 hover:text-emerald-300 text-left underline decoration-emerald-500/30">
            {val}
          </button>
          {invType ? (
            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide uppercase ${badgeCls}`} title={`JBS Investment Club: ${invType}`}>
              {invType}
            </span>
          ) : null}
        </div>
      )
    }},
    { key: 'jan', label: 'JAN', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'feb', label: 'FEB', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'mar', label: 'MARCH', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'apr', label: 'APRIL', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'may', label: 'MAY', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'jun', label: 'JUNE', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'jul', label: 'JULY', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'aug', label: 'AUG', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'sep', label: 'SEP', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'oct', label: 'OCT', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'nov', label: 'NOV', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'dec', label: 'DEC', render: (v) => <span className="text-xs">{v ? formatUGX(v) : '—'}</span> },
    { key: 'total', label: 'TOTAL', render: (v) => <span className="font-bold text-emerald-400">{formatUGX(v)}</span> },
    { key: 'shares', label: 'SHARES', render: (v) => <span className="text-xs text-purple-300 font-medium">{formatUGX(v)}</span> },
    { key: 'admin', label: 'ADMIN', render: (v) => <span className="text-xs text-slate-300">{formatUGX(v)}</span> },
    { key: 'savings', label: 'SAVINGS', render: (v) => <span className="text-xs text-blue-300">{formatUGX(v)}</span> },
    { key: 'mandatory', label: 'MANDATORY', render: (v) => <span className="text-xs">{formatUGX(v)}</span> },
    { key: 'withdrawable', label: 'WITHDRAWABLE SAVING', render: (v) => <span className="text-xs">{formatUGX(v)}</span> },
    { key: 'difference', label: 'DIFFERENCE', render: (v) => <span className="text-xs">{formatUGX(v)}</span> },
    { key: 'requested', label: 'REQUESTED', render: (v) => <span className="text-xs text-amber-400">{v ? formatUGX(v) : '0'}</span> },
    { key: 'noOfShares', label: 'NO OF SHARE', render: (v) => <span className="font-bold text-white text-center block">{v}</span> },
    { key: 'actions', label: 'ACTIONS', sortable: false, render: (_, row) => (
      <div className="flex items-center gap-1.5">
        <button onClick={() => {
          setEditingMember(row)
          setYear2Form({
            name: row.name || '',
            jan: row.jan || 0, feb: row.feb || 0, mar: row.mar || 0,
            apr: row.apr || 0, may: row.may || 0, jun: row.jun || 0,
            jul: row.jul || 0, aug: row.aug || 0, sep: row.sep || 0,
            oct: row.oct || 0, nov: row.nov || 0, dec: row.dec || 0,
            total: row.total || 0, shares: row.shares || 0, admin: row.admin || 50000,
            savings: row.savings || 0, mandatory: row.mandatory || 0,
            withdrawable: row.withdrawable || 0, requested: row.requested || 0,
            difference: row.difference || 0, noOfShares: row.noOfShares || 0
          })
          setIsYear2ModalOpen(true)
        }} className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white" title="Edit Record">
          <Edit2 size={13} />
        </button>
        <button onClick={() => { setSelectedItem(row); setIsDeleteOpen(true) }} className="p-1 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400" title="Delete">
          <Trash2 size={13} />
        </button>
      </div>
    )}
  ]

  // Investment Club Columns — structured exactly like INVESTOR FILE.xlsx
  const investorColumns = [
    { key: 'no', label: 'NO', render: (v, _, i) => <span className="text-slate-500 font-medium text-xs">{v || (i + 1)}</span> },
    { key: 'name', label: 'NAME', render: (val, row) => {
      const saccoMember = members.find(m => (m.id && row.memberId && m.id === row.memberId) || matchTwoFamiliarNames(val, m.name))
      const yearBadge = saccoMember
        ? (saccoMember.sheetSource === 'Financial Year 1' || saccoMember.sheetSource === 'GENERAL MEMBERSHIP')
          ? <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">Year 1</span>
          : (saccoMember.sheetSource === 'Financial Year 2' || saccoMember.sheetSource === 'JUNE MEMBERSHIP')
            ? <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-teal-500/15 text-teal-400 border border-teal-500/25">Year 2</span>
            : saccoMember.sheetSource === 'Financial Year 3'
              ? <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/25">Year 3</span>
              : null
        : null
      return (
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-semibold text-white text-sm">{val}</span>
          {yearBadge}
          <span className="text-[10px] text-slate-400">{row.investmentPhase}</span>
        </div>
      )
    }},
    { key: 'category', label: 'CATEGORY', render: (v, row) => {
      const cat = row.category || row.investorType || v || 'Money Maker'
      if (cat === 'Goat Project') return <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-blue-500/20 text-blue-400 border-blue-500/30">Goat Project</span>
      const isMM = cat.toLowerCase().includes('money')
      const isNF = cat.toLowerCase().includes('farmer')
      let label = 'Money Maker'
      let colorCls = 'bg-amber-500/20 text-amber-300 border-amber-500/30'
      if (isMM && isNF) {
        label = 'Money & Farmer'
        colorCls = 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
      } else if (isNF) {
        label = 'New Farmer'
        colorCls = 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
      }
      return (
        <button
          onClick={() => toggleInvestorType(row.id)}
          className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide flex items-center gap-1.5 w-fit cursor-pointer transition-all hover:scale-105 border ${colorCls}`}
          title="Click to cycle: Money Maker → New Farmer → Money & Farmer"
        >
          {isMM && isNF ? <ArrowRightLeft size={10} /> : isNF ? <Sprout size={10} /> : <Banknote size={10} />}
          {label}
        </button>
      )
    }},
    { key: 'programAmount', label: 'AMOUNT', render: (v) => <span className="font-mono text-purple-300 font-semibold text-xs">{formatUGX(v)}</span> },
    { key: 'investmentAmount', label: 'PAID', render: (v) => <span className="font-bold text-emerald-400 text-xs">{formatUGX(v)}</span> },
    { key: 'balance', label: 'BAL.', render: (v) => <span className={`font-mono text-xs ${!v || v === 0 ? 'text-slate-500' : 'text-amber-400 font-semibold'}`}>{formatUGX(v)}</span> },
    { key: 'moneyMakerAmount', label: 'MM', render: (v) => <span className="text-center block font-bold text-amber-300 text-xs">{v || 0}</span> },
    { key: 'cowsPerYear', label: 'NF', render: (v) => <span className="text-center block font-bold text-emerald-300 text-xs">{v || 0}</span> },
    { key: 'status', label: 'STATUS', render: (v) => (
      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide flex items-center gap-1 w-fit ${
        v === 'CLEARED' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
      }`}>
        {v === 'CLEARED' ? <CheckCircle2 size={11} /> : <Clock size={11} />}
        {v}
      </span>
    )},
    { key: 'actions', label: 'ACTIONS', sortable: false, render: (_, row) => (
      <div className="flex items-center gap-1.5">
        <button onClick={() => {
          setSelectedInvestorForPayment(row)
          setInvestmentPaymentForm({
            investorId: row.id,
            amount: '',
            date: format(new Date(), 'yyyy-MM-dd'),
            paymentMethod: 'Cash',
            isBanked: false,
            description: `Investment Club payment from ${row.name}`
          })
          setIsAddPaymentModalOpen(true)
        }} className="p-1 rounded-lg hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 transition-colors" title="Add Payment">
          <CreditCard size={13} />
        </button>
        <button onClick={() => {
          setEditingInvestor(row)
          setInvestorForm({
            name: row.name || '',
            category: row.category || row.investorType || 'Money Maker',
            investorType: row.category || row.investorType || 'Money Maker',
            programAmount: row.programAmount || 8000000,
            investmentAmount: row.investmentAmount || 0,
            balance: row.balance || 0,
            status: row.status || 'PENDING',
            moneyMakerAmount: row.moneyMakerAmount || 0,
            cowsPerYear: row.cowsPerYear || 0,
          })
          setIsInvestorModalOpen(true)
        }} className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white" title="Edit Investor">
          <Edit2 size={13} />
        </button>
        <button onClick={() => { setSelectedItem(row); setIsDeleteOpen(true) }} className="p-1 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400" title="Delete">
          <Trash2 size={13} />
        </button>
      </div>
    )}
  ]

  // Directory Columns
  const directoryColumns = [
    { key: 'index', label: '#', render: (_, __, i) => <span className="text-slate-500 font-medium text-xs">{i + 1}</span> },
    { key: 'name', label: 'Member Name', render: (val, row) => (
      <button onClick={() => { setDetailedMemberId(row.id); setIsDetailsModalOpen(true) }} className="font-semibold text-emerald-400 hover:text-emerald-300 text-left underline decoration-emerald-500/30">
        {val}
      </button>
    )},
    { key: 'sheetSource', label: 'Module Participation', render: (v, row) => {
      const source = v || 'Member'
      if (source === 'Both Years') {
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/15 text-indigo-400 border border-indigo-500/25">Year 1 & Year 2</span>
      }
      if (source === 'Financial Year 1' || source === 'GENERAL MEMBERSHIP') {
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">Financial Year 1</span>
      }
      if (source === 'Financial Year 2' || source === 'JUNE MEMBERSHIP') {
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-500/15 text-teal-400 border border-teal-500/25">Financial Year 2</span>
      }
      if (source === 'Financial Year 3') {
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/15 text-blue-400 border border-blue-500/25">Financial Year 3</span>
      }
      if (source === 'INVESTMENT PHASE' || source === 'Investment Club') {
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/15 text-purple-400 border border-purple-500/25">Investment Club</span>
      }
      return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/20">{source}</span>
    }},
    { key: 'total', label: 'Total Contribution', render: (v) => <span className="font-bold text-emerald-400">{formatUGX(v)}</span> },
    { key: 'shares', label: 'Shares Value', render: (v) => <span className="text-xs text-purple-300">{formatUGX(v)}</span> },
    { key: 'noOfShares', label: 'Shares', render: (v) => <span className="font-bold text-white">{v}</span> },
    { key: 'admin', label: 'Admin Fee', render: (v) => <span className="text-xs text-slate-400">{formatUGX(v)}</span> },
    { key: 'savings', label: 'Savings', render: (v) => <span className="text-xs text-blue-400">{formatUGX(v)}</span> },
    { key: 'category', label: 'Category', render: (val) => {
      const cats = Array.isArray(val) ? val : [val || 'Saving Member']
      const badgeColor = (c) => {
        if (c === 'New Farmer') return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25'
        if (c === 'Money Maker') return 'bg-amber-500/15 text-amber-300 border-amber-500/25'
        if (c === 'Investor') return 'bg-purple-500/15 text-purple-400 border-purple-500/25'
        if (c === 'Saving Member') return 'bg-blue-500/10 text-blue-400 border-blue-500/20'
        return 'bg-slate-500/10 text-slate-400 border-slate-500/20'
      }
      const badgeIcon = (c) => {
        if (c === 'New Farmer') return ' '
        if (c === 'Money Maker') return ' '
        if (c === 'Investor') return ' '
        return ''
      }
      return (
        <div className="flex gap-1 flex-wrap">
          {cats.filter(c => c !== 'Investor').map(c => (
            <span key={c} className={`px-2 py-0.5 rounded-full text-[9px] font-medium border ${badgeColor(c)}`}>{c}</span>
          ))}
        </div>
      )
    }},
    { key: 'actions', label: 'Actions', sortable: false, render: (_, row) => (
      <div className="flex items-center gap-1.5">
        <button onClick={() => { setDetailedMemberId(row.id); setIsDetailsModalOpen(true) }} className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white" title="View Profile">
          <Users size={13} />
        </button>
        <button onClick={() => { setSelectedItem(row); setIsDeleteOpen(true) }} className="p-1 rounded-lg hover:bg-red-500/20 text-slate-400 hover:text-red-400" title="Delete">
          <Trash2 size={13} />
        </button>
      </div>
    )}
  ]

  // ─── PIN Protection Screen ─────────────────────────────────────────────────
  if (!isUnlocked) {
    return (
      <div className="max-w-md mx-auto mt-20 glass-card p-8 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto text-emerald-400">
          <Building2 size={32} />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white">Enter SACCO Access PIN</h2>
          <p className="text-xs text-slate-400 mt-1">Authorized personnel only. Enter master PIN to continue.</p>
        </div>
        <form onSubmit={e => {
          e.preventDefault()
          if (pinInput === '1234' || pinInput === '0000') {
            sessionStorage.setItem('saccoUnlocked', 'true')
            setIsUnlocked(true)
          } else {
            alert('Incorrect PIN. Please try again.')
            setPinInput('')
          }
        }} className="space-y-4">
          <input
            type="password"
            maxLength={6}
            placeholder="••••"
            className="input-field text-center font-mono tracking-[0.3em] text-lg w-full"
            value={pinInput}
            onChange={e => setPinInput(e.target.value)}
            autoFocus
          />
          <button type="submit" className="btn-primary w-full py-2.5">Unlock SACCO</button>
        </form>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Universal Hidden File Pickers */}
      <input type="file" ref={universalExcelRef} onChange={handleUniversalImport} accept=".xlsx,.xls,.csv" className="hidden" />
      <input type="file" ref={year1ExcelRef} onChange={e => handleImportWithMode(e, 'year1')} accept=".xlsx,.xls,.csv" className="hidden" />
      <input type="file" ref={year2ExcelRef} onChange={e => handleImportWithMode(e, 'year2')} accept=".xlsx,.xls,.csv" className="hidden" />
      <input type="file" ref={investorExcelRef} onChange={e => handleImportWithMode(e, 'investors')} accept=".xlsx,.xls,.csv" className="hidden" />
      <input type="file" ref={expenseExcelInputRef} onChange={handleExpenseExcelImport} accept=".xlsx,.xls,.csv" className="hidden" />

      {/* Top Banner and Navigation Bar */}
      <div className="page-header flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
            <Building2 className="text-emerald-400" size={24} />
          </div>
          <div>
            <h1 className="page-title text-2xl font-bold text-white">SACCO Management</h1>
            
          </div>
        </div>

        {/* Global Import and Quick Actions */}
        <div className="flex gap-2 w-full sm:w-auto flex-wrap items-center">
          
          
          <button 
            onClick={() => setIsClearAllOpen(true)} 
            className="btn-secondary text-rose-400 border border-rose-500/40 hover:bg-rose-500/10 flex items-center gap-1.5 py-1.5 px-3 text-xs font-medium"
            title="Completely delete all SACCO data locally and in cloud to start from scratch"
          >
            <Trash2 size={14} className="text-rose-400" /> Delete All SACCO Data
          </button>
        </div>
      </div>

      {/* Navigation Tabs Header */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-white/10">
        {[
          { id: 'year1', label: `Financial Year 1 (${year1Members.length})`, icon: Coins },
          { id: 'year2', label: `Financial Year 2 (${year2Members.length})`, icon: TrendingUp },
          { id: 'year3', label: `Financial Year 3 (${year3Members.length})`, icon: TrendingUp },
          { id: 'investors', label: `Investment Club (${investors.length})`, icon: Wallet },
          { id: 'members', label: `Members Directory (${members.length})`, icon: Users },
          { id: 'accounts', label: 'Accounts Ledger', icon: PiggyBank },
          { id: 'finance', label: 'Petty Cash Utilization', icon: DollarSign },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`whitespace-nowrap px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
              activeTab === id
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 shadow-sm shadow-emerald-950/40'
                : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 border border-transparent'
            }`}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>

      {/* Search and Action Toolbar (for Year 1, Year 2, Investors, Directory) */}
      {activeTab !== 'finance' && activeTab !== 'accounts' && (
        <div className="glass-card p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex-1 max-w-md flex items-center gap-2 bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2">
              <Search size={16} className="text-slate-400 flex-shrink-0" />
              <input 
                type="text" 
                placeholder="Search by member name, phone or NIN..." 
                className="bg-transparent border-none outline-none w-full text-white text-sm placeholder:text-slate-500" 
                value={searchQuery} 
                onChange={(e) => setSearchQuery(e.target.value)} 
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="text-xs text-slate-400 hover:text-white font-medium">Clear</button>
              )}
            </div>

            {/* Actions per tab */}
            <div className="flex items-center gap-2 flex-wrap">
              {activeTab === 'year1' && (
                <>
                  <button onClick={() => year1ExcelRef.current?.click()} className="btn-secondary text-white flex items-center gap-1.5 py-1.5 px-3 text-xs">
                    <Upload size={13} /> Import Year 1 Excel
                  </button>
                  <button onClick={() => exportToExcel({ title: 'SACCO Financial Year 1', columns: year1Columns, rows: filteredYear1, filename: 'SACCO_Financial_Year_1' })} className="btn-secondary text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 py-1.5 px-3 text-xs">
                    <FileSpreadsheet size={13} /> Export Excel
                  </button>
                  <button onClick={() => exportToPDF({ title: 'SACCO Financial Year 1', columns: year1Columns, rows: filteredYear1, filename: 'SACCO_Financial_Year_1' })} className="btn-secondary text-red-400 border border-red-500/30 flex items-center gap-1.5 py-1.5 px-3 text-xs">
                    <FileText size={13} /> Export PDF
                  </button>
                  <button onClick={() => { setEditingMember(null); setYear1Form(initialYear1Form); setIsYear1ModalOpen(true) }} className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5">
                    <Plus size={13} /> Add Year 1 Member
                  </button>
                </>
              )}

              {(activeTab === 'year2' || isYear3) && (
                <>
                  {!isYear3 && <button onClick={() => year2ExcelRef.current?.click()} className="btn-secondary text-white flex items-center gap-1.5 py-1.5 px-3 text-xs">
                    <Upload size={13} /> Import Year 2 Excel
                  </button>}
                  <button onClick={() => exportToExcel({ title: `SACCO ${lateYearLabel}`, columns: year2Columns, rows: filteredYear2, filename: `SACCO_${lateYearLabel.replace(/ /g, '_')}` })} className="btn-secondary text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 py-1.5 px-3 text-xs">
                    <FileSpreadsheet size={13} /> Export Excel
                  </button>
                  <button onClick={() => exportToPDF({ title: `SACCO ${lateYearLabel}`, columns: year2Columns, rows: filteredYear2, filename: `SACCO_${lateYearLabel.replace(/ /g, '_')}` })} className="btn-secondary text-red-400 border border-red-500/30 flex items-center gap-1.5 py-1.5 px-3 text-xs">
                    <FileText size={13} /> Export PDF
                  </button>
                  <button onClick={() => { setEditingMember(null); setYear2Form(initialYear2Form); setIsYear2ModalOpen(true) }} className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5">
                    <Plus size={13} /> Add {isYear3 ? 'Year 3' : 'Year 2'} Member
                  </button>
                </>
              )}

              {activeTab === 'investors' && (
                <>
                  <div className="flex items-center gap-1.5 mr-2">
                    <button 
                      type="button" 
                      onClick={() => setInvestorStatusFilter('')} 
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${investorStatusFilter === '' ? 'bg-purple-500/30 text-purple-200 border border-purple-500/40' : 'bg-white/5 text-slate-400'}`}
                    >
                      All ({investors.length})
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setInvestorStatusFilter('CLEARED')} 
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${investorStatusFilter === 'CLEARED' ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-500/40' : 'bg-white/5 text-slate-400'}`}
                    >
                      Cleared ({invClearedCount})
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setInvestorStatusFilter('PENDING')} 
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${investorStatusFilter === 'PENDING' ? 'bg-amber-500/30 text-amber-200 border border-amber-500/40' : 'bg-white/5 text-slate-400'}`}
                    >
                      Pending ({invPendingCount})
                    </button>
                  </div>
                  <button onClick={() => investorExcelRef.current?.click()} className="btn-secondary text-white flex items-center gap-1.5 py-1.5 px-3 text-xs">
                    <Upload size={13} /> Import Investment Excel
                  </button>
                  <button onClick={() => exportToExcel({ title: 'JBS Investment Club', columns: investorColumns, rows: filteredInvestors, filename: 'JBS_Investment_Club' })} className="btn-secondary text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 py-1.5 px-3 text-xs">
                    <FileSpreadsheet size={13} /> Export Excel
                  </button>
                  <button onClick={() => {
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
                  </button>
                </>
              )}

              {activeTab === 'members' && (
                <>
                  <button onClick={() => exportToExcel({ title: 'SACCO Members Directory', columns: directoryColumns, rows: filteredDirectory, filename: 'SACCO_Members_Directory' })} className="btn-secondary text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 py-1.5 px-3 text-xs">
                    <FileSpreadsheet size={13} /> Export Excel
                  </button>
                  <button onClick={() => exportToPDF({ title: 'SACCO Members Directory', columns: directoryColumns, rows: filteredDirectory, filename: 'SACCO_Members_Directory' })} className="btn-secondary text-red-400 border border-red-500/30 flex items-center gap-1.5 py-1.5 px-3 text-xs">
                    <FileText size={13} /> Export PDF
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 1: FINANCIAL YEAR 1 ────────────────────────────────────────── */}
      {activeTab === 'year1' && (
        <div className="space-y-4">
          {/* Banner Card */}
          <div className="glass-card p-4 border-l-4 border-emerald-500 bg-gradient-to-r from-emerald-950/30 to-slate-900/60 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                MODULE 1
              </span>
              <h2 className="text-base font-bold text-white mt-1">JB'S TEAM 100 MODERN FARMERS SACCO FULLY PAID SACCO MEMBERS.</h2>
              <p className="text-xs text-slate-400">Financial Year 1: January 2026 – December 2026</p>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-400">Members Count:</span>
              <span className="text-lg font-bold text-emerald-400 ml-2">{year1Members.length}</span>
            </div>
          </div>

          {/* Stats KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="glass-card p-3 border-l-2 border-emerald-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Paid</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(y1TotalPaid)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-blue-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Correct Balance</p>
              <p className="text-sm font-bold text-blue-300 mt-1">{formatUGX(y1CorrectBal)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-purple-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Shares Value</p>
              <p className="text-sm font-bold text-purple-300 mt-1">{formatUGX(y1Shares)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-amber-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Admin Fees</p>
              <p className="text-sm font-bold text-amber-300 mt-1">{formatUGX(y1Admin)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-teal-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Savings</p>
              <p className="text-sm font-bold text-teal-300 mt-1">{formatUGX(y1Savings)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-indigo-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Withdrawable</p>
              <p className="text-sm font-bold text-indigo-300 mt-1">{formatUGX(y1Withdrawable)}</p>
            </div>
          </div>

          {/* Full Grid Table */}
          <div className="overflow-x-auto">
            <DataTable columns={year1Columns} data={filteredYear1} pageSize={15} />
          </div>
        </div>
      )}

      {/* ─── TAB 2: FINANCIAL YEAR 2 ────────────────────────────────────────── */}
      {(activeTab === 'year2' || isYear3) && (
        <div className="space-y-4">
          {/* Banner Card */}
          <div className="glass-card p-4 border-l-4 border-blue-500 bg-gradient-to-r from-blue-950/30 to-slate-900/60 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400 bg-blue-500/10 px-2.5 py-0.5 rounded-full border border-blue-500/20">
                {isYear3 ? 'YEAR 3' : 'MODULE 2'}
              </span>
              <h2 className="text-base font-bold text-white mt-1">JB'S TEAM 100 MODERN FARMERS SACCO {isYear3 ? 'F/Y JULY 26 - DEC 27' : 'F/Y JUNE 26 - JUNE 27'} MEMBERS.</h2>
              <p className="text-xs text-slate-400">{isYear3 ? 'Financial Year 3: July 2026 – December 2027' : 'Financial Year 2: June 2026 – June 2027'}</p>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-400">Members Count:</span>
              <span className="text-lg font-bold text-blue-400 ml-2">{lateYearMembers.length}</span>
            </div>
          </div>

          {/* Stats KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="glass-card p-3 border-l-2 border-emerald-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Collections</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(y2TotalPaid)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-purple-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Shares</p>
              <p className="text-sm font-bold text-purple-300 mt-1">{formatUGX(y2Shares)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-amber-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Admin Fees</p>
              <p className="text-sm font-bold text-amber-300 mt-1">{formatUGX(y2Admin)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-teal-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Savings</p>
              <p className="text-sm font-bold text-teal-300 mt-1">{formatUGX(y2Savings)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-blue-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Mandatory</p>
              <p className="text-sm font-bold text-blue-300 mt-1">{formatUGX(y2Mandatory)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-orange-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Difference</p>
              <p className="text-sm font-bold text-orange-300 mt-1">{formatUGX(y2Difference)}</p>
            </div>
          </div>

          {/* Full Grid Table */}
          <div className="overflow-x-auto">
            <DataTable key={activeTab} columns={year2Columns} data={filteredYear2} pageSize={15} />
          </div>
        </div>
      )}

      {/* ─── TAB 3: INVESTMENT CLUB ─────────────────────────────────────────── */}
      {activeTab === 'investors' && (
        <div className="space-y-4">
          {/* Banner Card */}
          <div className="glass-card p-4 border-l-4 border-purple-500 bg-gradient-to-r from-purple-950/30 to-slate-900/60 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400 bg-purple-500/10 px-2.5 py-0.5 rounded-full border border-purple-500/20">
                MODULE 3
              </span>
              <h2 className="text-base font-bold text-white mt-1">JBS INVESTMENT CLUB</h2>
              <p className="text-xs text-slate-400">Investment Club Phase 3 and Phase 4 (goats) Investor Portfolio</p>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-400">Investors Count:</span>
              <span className="text-lg font-bold text-purple-400 ml-2">{investors.length}</span>
            </div>
          </div>

          {/* Stats KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="glass-card p-3 border-l-2 border-emerald-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Paid</p>
              <p className="text-base font-bold text-emerald-400 mt-1">{formatUGX(invTotalPaid)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-purple-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Program Value</p>
              <p className="text-base font-bold text-purple-300 mt-1">{formatUGX(invTotalProgram)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-amber-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Outstanding Balance</p>
              <p className="text-base font-bold text-amber-300 mt-1">{formatUGX(invTotalBalance)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-emerald-400">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Cleared / Pending</p>
              <p className="text-base font-bold text-white mt-1">{invClearedCount} <span className="text-slate-500 font-normal">/</span> <span className="text-orange-300">{invPendingCount}</span></p>
            </div>
          </div>

          {/* Category breakdown row */}
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            <div className="glass-card p-2.5 border border-amber-500/20 rounded-xl text-center">
              <p className="text-[9px] uppercase tracking-wider text-amber-400 font-semibold">Money Maker</p>
              <p className="text-sm font-bold text-amber-300 mt-0.5">{invMoneyMakerCount}</p>
            </div>
            <div className="glass-card p-2.5 border border-emerald-500/20 rounded-xl text-center">
              <p className="text-[9px] uppercase tracking-wider text-emerald-400 font-semibold">New Farmer</p>
              <p className="text-sm font-bold text-emerald-300 mt-0.5">{invNewFarmerCount}</p>
            </div>
            <div className="glass-card p-2.5 border border-indigo-500/20 rounded-xl text-center">
              <p className="text-[9px] uppercase tracking-wider text-indigo-400 font-semibold">Money & Farmer</p>
              <p className="text-sm font-bold text-indigo-300 mt-0.5">{invMoneyFarmerCount}</p>
            </div>
            <div className="glass-card p-2.5 border border-amber-500/10 rounded-xl text-center">
              <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">Total MM Units</p>
              <p className="text-sm font-bold text-amber-200 mt-0.5">{invTotalMM}</p>
            </div>
            <div className="glass-card p-2.5 border border-emerald-500/10 rounded-xl text-center">
              <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold">Total NF Cows</p>
              <p className="text-sm font-bold text-emerald-200 mt-0.5">{invTotalNF}</p>
            </div>
          </div>

          {/* Investor Type Filter Pills */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Filter by Category:</span>
            {[
              { label: 'All', value: '', count: investors.length, color: 'purple' },
              { label: 'Money Maker', value: 'Money Maker', count: invMoneyMakerCount, color: 'amber' },
              { label: 'New Farmer', value: 'New Farmer', count: invNewFarmerCount, color: 'emerald' },
              { label: 'Money & Farmer', value: 'Money & Farmer', count: invMoneyFarmerCount, color: 'indigo' },
              { label: 'Phase 4 Goats', value: 'Goat Project', count: investors.filter(i => i.category === 'Goat Project').length, color: 'purple' },
              { label: 'Cleared', value: '__CLEARED__', count: invClearedCount, color: 'green' },
              { label: 'Pending', value: '__PENDING__', count: invPendingCount, color: 'orange' },
            ].map(f => {
              const isActive = investorTypeFilter === f.value && (f.value !== '' || (investorStatusFilter === '' && investorTypeFilter === ''))
              const statusActive = (f.value === '__CLEARED__' && investorStatusFilter === 'CLEARED') || (f.value === '__PENDING__' && investorStatusFilter === 'PENDING')
              const active = f.value.startsWith('__') ? statusActive : (investorTypeFilter === f.value)
              const colorMap = {
                purple: 'bg-purple-500/30 text-purple-300 border-purple-500/40',
                amber: 'bg-amber-500/25 text-amber-300 border-amber-500/40',
                emerald: 'bg-emerald-500/25 text-emerald-300 border-emerald-500/40',
                indigo: 'bg-indigo-500/25 text-indigo-300 border-indigo-500/40',
                green: 'bg-green-500/25 text-green-300 border-green-500/40',
                orange: 'bg-orange-500/25 text-orange-300 border-orange-500/40',
              }
              return (
                <button
                  key={f.value}
                  onClick={() => {
                    if (f.value === '__CLEARED__') { setInvestorStatusFilter('CLEARED'); setInvestorTypeFilter('') }
                    else if (f.value === '__PENDING__') { setInvestorStatusFilter('PENDING'); setInvestorTypeFilter('') }
                    else { setInvestorTypeFilter(f.value); setInvestorStatusFilter('') }
                  }}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all flex items-center gap-1.5 border ${
                    active
                      ? colorMap[f.color]
                      : 'bg-white/5 text-slate-400 border-white/10 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {f.label}
                  <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${active ? 'bg-white/20' : 'bg-white/10 text-slate-500'}`}>{f.count}</span>
                </button>
              )
            })}
          </div>

          {/* Investment Table */}
          <DataTable columns={investorColumns} data={filteredInvestors} pageSize={100} />
        </div>
      )}

      {/* ─── TAB 4: MEMBERS DIRECTORY ───────────────────────────────────────── */}
      {activeTab === 'members' && (
        <div className="space-y-4">
          <DataTable columns={directoryColumns} data={filteredDirectory} pageSize={15} />
        </div>
      )}

      {/* ─── TAB 5: ACCOUNTS LEDGER ─────────────────────────────────────────── */}
      {activeTab === 'accounts' && (
        <div className="space-y-6">
          <BankLedger transactions={transactions} members={members} addTransaction={addTransaction} updateTransaction={updateTransaction} />

          {/* Cumulative Common Banking Status (All Collections Banked vs Not Banked) */}
          {(() => {
            const allIncomeTxs = transactions.filter(t => t.type === 'Income' && !isNonCash(t) && t.category !== BANK_OPENING)
            const cumulativeTotal = allIncomeTxs.reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const cumulativeBanked = allIncomeTxs.filter(t => t.isBanked).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const cumulativeUnbanked = cumulativeTotal - cumulativeBanked
            const bankedPct = cumulativeTotal > 0 ? Math.round((cumulativeBanked / cumulativeTotal) * 100) : 0

            return (
              <div className="glass-card p-4 rounded-2xl border border-white/10 bg-slate-900/60 shadow-lg">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-3 border-b border-white/10 gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">Common Collections &amp; Banking Summary</h3>
                    <p className="text-xs text-slate-400">Total verified funds sent to the bank versus funds pending / not banked</p>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 self-start sm:self-auto">
                    {bankedPct}% Banked
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-white/5 border border-white/5">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Total Collections</p>
                    <p className="text-lg font-bold text-white mt-1">{formatUGX(cumulativeTotal)}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">{allIncomeTxs.length} total transaction(s)</p>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <p className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">Total Banked</p>
                    <p className="text-lg font-bold text-emerald-400 mt-1">{formatUGX(cumulativeBanked)}</p>
                    <p className="text-[10px] text-emerald-400/70 mt-0.5">Verified &amp; secured in bank</p>
                  </div>
                  <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/20">
                    <p className="text-[10px] uppercase tracking-wider text-orange-400 font-semibold">What Wasn't Banked (Pending)</p>
                    <p className="text-lg font-bold text-orange-400 mt-1">{formatUGX(cumulativeUnbanked)}</p>
                    <p className="text-[10px] text-orange-400/70 mt-0.5">Cash in hand / mobile money</p>
                  </div>
                </div>
              </div>
            )
          })()}

          {/* Top Macro Financial Status */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <div className="glass-card p-3 border-l-2 border-emerald-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Money in Bank</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(financials.moneyInBank)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-amber-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Petty Cash</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(financials.pettyCash)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-purple-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Shares Value</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(financials.totalSharesValue)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-indigo-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Savings</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(financials.totalSavings)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-red-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Total Used</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(financials.totalUsed)}</p>
            </div>
            <div className="glass-card p-3 border-l-2 border-blue-500">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Net Balance</p>
              <p className="text-sm font-bold text-white mt-1">{formatUGX(financials.netBalance)}</p>
            </div>
          </div>

          {/* Daily Ledger & Module Breakdown Card */}
          {(() => {
            const todayStr = format(new Date(), 'yyyy-MM-dd')
            const activeDate = ledgerDateFilter || todayStr
            const isToday = activeDate === todayStr

            // Day's transactions
            const dayTxs = transactions.filter(t => (t.date || '').startsWith(activeDate) && !isNonCash(t) && t.category !== BANK_OPENING)
            const dayIncome = dayTxs.filter(t => t.type === 'Income').reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const dayExpense = dayTxs.filter(t => t.type === 'Expense').reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const dayNet = dayIncome - dayExpense

            // Module breakdown for this specific day
            const mtnTotal = dayTxs.filter(t => t.type === 'Income' && (t.paymentMethod === 'MTN MM' || t.paymentMethod === 'MTN')).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const bankTotal = dayTxs.filter(t => t.type === 'Income' && (t.paymentMethod === 'Bank' || t.source === 'Bank')).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const bankBanked = dayTxs.filter(t => (t.paymentMethod === 'Bank' || t.source === 'Bank') && t.isBanked).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const bankPending = bankTotal - bankBanked
            const cashTotal = dayTxs.filter(t => t.type === 'Income' && (t.paymentMethod === 'Cash' || (!t.paymentMethod && t.source === 'Cash'))).reduce((s, t) => s + (Number(t.amount) || 0), 0)

            // Banked status for day's modules
            const mtnBanked = dayTxs.filter(t => (t.paymentMethod === 'MTN MM' || t.paymentMethod === 'MTN') && t.isBanked).reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const cashBanked = dayTxs.filter(t => (t.paymentMethod === 'Cash' || (!t.paymentMethod && t.source === 'Cash')) && t.isBanked).reduce((s, t) => s + (Number(t.amount) || 0), 0)

            // Airtel Money cumulative holding logic:
            // Unbanked Airtel adds up day to day, carrying over from yesterday until Monday release
            const airtelPrevHolding = transactions
              .filter(t => (t.paymentMethod === 'Airtel MM' || t.paymentMethod === 'Airtel') && t.type === 'Income' && !t.isBanked && (t.date || '') < activeDate)
              .reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const airtelTodayIncome = dayTxs
              .filter(t => t.type === 'Income' && (t.paymentMethod === 'Airtel MM' || t.paymentMethod === 'Airtel'))
              .reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const airtelTodayBanked = dayTxs
              .filter(t => (t.paymentMethod === 'Airtel MM' || t.paymentMethod === 'Airtel') && t.isBanked)
              .reduce((s, t) => s + (Number(t.amount) || 0), 0)
            const airtelAccumulatedHolding = airtelPrevHolding + airtelTodayIncome
            const airtelPendingRelease = Math.max(0, airtelAccumulatedHolding - airtelTodayBanked)

            // Unbanked amounts for each payment module
            const mtnUnbanked = Math.max(0, mtnTotal - mtnBanked)
            const airtelUnbanked = airtelPendingRelease
            const bankUnbanked = Math.max(0, bankTotal - bankBanked)
            const cashUnbanked = Math.max(0, cashTotal - cashBanked)

            // Total amount to be banked that day (separate card)
            const totalToBeBanked = mtnUnbanked + airtelUnbanked + bankUnbanked + cashUnbanked

            // Cumulative pending airtel across all days
            const allPendingAirtel = transactions.filter(t => (t.paymentMethod === 'Airtel MM' || t.paymentMethod === 'Airtel') && t.type === 'Income' && !t.isBanked).reduce((s, t) => s + (Number(t.amount) || 0), 0)

            const isMonday = new Date().getDay() === 1

            const handleEmptyAirtelToBank = async () => {
              if (!isMonday) {
                alert('Airtel Money can ONLY be emptied to the bank on Mondays as per SACCO regulations. Today is not Monday.')
                return
              }
              if (allPendingAirtel <= 0) {
                alert('No unbanked Airtel Money funds to transfer.')
                return
              }
              if (confirm(`Are you sure you want to transfer ${formatUGX(allPendingAirtel)} of Airtel Money to the Bank?`)) {
                const count = await bankAirtelTransactions()
                alert(`Successfully verified and transferred ${count} Airtel transactions (${formatUGX(allPendingAirtel)}) into the bank!`)
              }
            }

            return (
              <div className="space-y-4">
                {/* Daily Control Bar with Calendar */}
                <div className="glass-card p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 border border-emerald-500/20 bg-emerald-500/5">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400">
                      <Calendar size={20} />
                    </div>
                    <div>
                      <h4 className="text-base font-bold text-white flex items-center gap-2">
                        Daily Accounts Ledger & Net Income
                        {isToday && <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-semibold px-2 py-0.5 rounded-full border border-emerald-500/30">TODAY</span>}
                      </h4>
                      <p className="text-xs text-slate-400">
                        {(() => { try { return format(new Date(activeDate), 'EEEE, dd MMMM yyyy') } catch { return activeDate } })()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <label className="text-xs font-medium text-slate-300">Select Date:</label>
                    <input
                      type="date"
                      value={activeDate}
                      onChange={(e) => setLedgerDateFilter(e.target.value)}
                      className="input-field text-xs py-1.5 px-3 w-40 bg-slate-900 border-white/20 text-white"
                    />
                    {ledgerDateFilter && (
                      <button
                        onClick={() => setLedgerDateFilter('')}
                        className="btn-secondary text-xs py-1.5 px-2.5 hover:text-white"
                      >
                        Reset to Today
                      </button>
                    )}
                  </div>
                </div>

                {/* Daily Net Income & Payment Module Breakdown */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="glass-card p-3 rounded-xl border-l-4 border-emerald-500 bg-emerald-500/10">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Net Income for Day</p>
                    <p className="text-xl font-bold text-white mt-1">{formatUGX(dayNet)}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">In: {formatUGX(dayIncome)} | Out: {formatUGX(dayExpense)}</p>
                  </div>

                  <div className="glass-card p-3 rounded-xl border-l-4 border-amber-500 bg-amber-500/10">
                    <p className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold">Total to be Banked</p>
                    <p className="text-xl font-bold text-white mt-1">{formatUGX(totalToBeBanked)}</p>
                  </div>

                  <div className="glass-card p-3 rounded-xl border border-yellow-500/20 bg-yellow-500/5">
                    <p className="text-[10px] uppercase tracking-wider text-yellow-400 font-semibold">MTN Mobile Money</p>
                    <p className="text-xl font-bold text-white mt-1">{formatUGX(mtnUnbanked)}</p>
                  </div>

                  <div className="glass-card p-3 rounded-xl border border-red-500/20 bg-red-500/5">
                    <p className="text-[10px] uppercase tracking-wider text-red-400 font-semibold">Airtel Money</p>
                    <p className="text-xl font-bold text-white mt-1">{formatUGX(airtelUnbanked)}</p>
                  </div>

                  <div className="glass-card p-3 rounded-xl border border-blue-500/20 bg-blue-500/5">
                    <p className="text-[10px] uppercase tracking-wider text-blue-400 font-semibold">Direct Bank</p>
                    <p className="text-xl font-bold text-white mt-1">{formatUGX(bankUnbanked)}</p>
                  </div>

                  <div className="glass-card p-3 rounded-xl border border-purple-500/20 bg-purple-500/5">
                    <p className="text-[10px] uppercase tracking-wider text-purple-400 font-semibold">Cash</p>
                    <p className="text-xl font-bold text-white mt-1">{formatUGX(cashUnbanked)}</p>
                  </div>
                </div>

                {/* Airtel Weekly Clearing Banner - Only rendered when there is unbanked Airtel money */}
                {allPendingAirtel > 0 && (
                  <div className="glass-card p-3 rounded-xl border border-red-500/20 bg-red-500/5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <p className="text-xs text-slate-300">
                        Airtel Money Accumulated Holding: <strong className="text-red-400 font-bold">{formatUGX(allPendingAirtel)}</strong>
                        {isMonday ? ' — Monday release authorized! You can now transfer funds into the bank.' : ' — Retained & accumulating daily until Monday bank release.'}
                      </p>
                    </div>
                    {isMonday && (
                      <button
                        onClick={handleEmptyAirtelToBank}
                        className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 shrink-0 bg-red-600 hover:bg-red-700"
                      >
                        <Check size={13} /> Release to Bank
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })()}

          {/* Ledger Table Controls & Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2">
            <div>
              <h3 className="text-base font-bold text-white">Accounts Transaction Ledger</h3>
              <p className="text-xs text-slate-400">Every member transaction automatically reflects here with verify & banking verification status</p>
            </div>
            <div className="flex gap-2 flex-wrap items-center">
              <select
                value={ledgerMethodFilter}
                onChange={(e) => setLedgerMethodFilter(e.target.value)}
                className="input-field text-xs py-1.5 px-2.5 w-32 bg-slate-900 border-white/20 text-white"
              >
                <option value="All">All Methods</option>
                <option value="MTN MM">MTN MM</option>
                <option value="Airtel MM">Airtel MM</option>
                <option value="Bank">Bank</option>
                <option value="Cash">Cash</option>
              </select>

              <select
                value={ledgerBankedFilter}
                onChange={(e) => setLedgerBankedFilter(e.target.value)}
                className="input-field text-xs py-1.5 px-2.5 w-32 bg-slate-900 border-white/20 text-white"
              >
                <option value="All">All Status</option>
                <option value="Banked">Banked Only</option>
                <option value="Unbanked">Not Banked</option>
              </select>

              <button onClick={() => expenseExcelInputRef.current?.click()} className="btn-secondary text-indigo-400 py-1.5 px-3 text-xs flex items-center gap-1.5">
                <Upload size={13} /> Import Expenses
              </button>
              <button onClick={() => { setTxForm(initialTxForm); setIsTxModalOpen(true) }} className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5">
                <Plus size={13} /> Add Transaction
              </button>
            </div>
          </div>

          {/* Transaction Ledger Table with Banking Toggle Verification */}
          {(() => {
            let filteredTx = transactions.map(t => ({
              ...t,
              memberName: members.find(m => m.id === t.memberId)?.name || t.description || '—'
            }))

            // Strictly show history for that day only (defaults to today; tap calendar to see other days)
            const activeLedgerDay = ledgerDateFilter || format(new Date(), 'yyyy-MM-dd')
            filteredTx = filteredTx.filter(t => (t.date || '').startsWith(activeLedgerDay))
            if (ledgerMethodFilter !== 'All') {
              filteredTx = filteredTx.filter(t => (t.paymentMethod || 'Cash') === ledgerMethodFilter || (ledgerMethodFilter === 'MTN MM' && t.paymentMethod === 'MTN') || (ledgerMethodFilter === 'Airtel MM' && t.paymentMethod === 'Airtel'))
            }
            if (ledgerBankedFilter === 'Banked') {
              filteredTx = filteredTx.filter(t => t.isBanked)
            } else if (ledgerBankedFilter === 'Unbanked') {
              filteredTx = filteredTx.filter(t => !t.isBanked)
            }

            filteredTx.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))

            return (
              <DataTable
                columns={[
                  { key: 'date', label: 'Date', render: (val) => {
                    try { return format(new Date(val), 'dd MMM yyyy') } catch { return val }
                  }},
                  { key: 'memberName', label: 'Member / Payer', render: (v, row) => (
                    <div>
                      <span className="font-semibold text-white block">{v}</span>
                      <span className="text-[10px] text-slate-400 line-clamp-1">{row.description}</span>
                    </div>
                  )},
                  { key: 'category', label: 'Category', render: (v) => <span className="text-xs text-slate-300">{v}</span> },
                  { key: 'paymentMethod', label: 'Module / Method', render: (v) => {
                    const m = v || 'Cash'
                    let badge = 'text-purple-300 bg-purple-500/10 border-purple-500/20'
                    if (m.includes('MTN')) badge = 'text-yellow-300 bg-yellow-500/10 border-yellow-500/20'
                    if (m.includes('Airtel')) badge = 'text-red-300 bg-red-500/10 border-red-500/20'
                    if (m === 'Bank') badge = 'text-blue-300 bg-blue-500/10 border-blue-500/20'
                    return (
                      <span className={`text-xs font-mono px-2 py-0.5 rounded-full border ${badge}`}>
                        {m}
                      </span>
                    )
                  }},
                  { key: 'isBanked', label: 'Banking Verification', render: (val, row) => (
                    <button
                      onClick={async () => {
                        const isAirtel = (row.paymentMethod === 'Airtel MM' || row.paymentMethod === 'Airtel')
                        const isMonday = new Date().getDay() === 1
                        if (isAirtel && !val && !isMonday) {
                          alert('Airtel Money can ONLY be verified into the bank on Mondays as per SACCO rules.')
                          return
                        }
                        await toggleBankedStatus(row.id)
                      }}
                      className={`text-xs font-semibold px-2.5 py-1 rounded-lg border flex items-center gap-1.5 transition-all ${
                        val 
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30' 
                          : 'bg-orange-500/20 text-orange-300 border-orange-500/40 hover:bg-orange-500/30'
                      }`}
                      title="Click to toggle Banked / Unbanked verification"
                    >
                      <Check size={12} className={val ? 'text-emerald-400' : 'opacity-40'} />
                      {val ? 'Banked (Verified)' : 'Mark Banked'}
                    </button>
                  )},
                  { key: 'amount', label: 'Amount', render: (v, row) => (
                    <span className={`font-bold ${row.type === 'Expense' ? 'text-red-400' : 'text-emerald-400'}`}>
                      {row.type === 'Expense' ? '-' : '+'}{formatUGX(v)}
                    </span>
                  )},
                  { key: 'actions', label: '', sortable: false, render: (_, row) => (
                    <button 
                      onClick={async () => {
                        if (window.confirm(`Reverse and delete this transaction of ${formatUGX(row.amount)}? This change will sync immediately across all devices.`)) {
                          await deleteTransaction(row.id)
                        }
                      }} 
                      className="p-1 text-slate-500 hover:text-red-400 transition-colors" 
                      title="Reverse / Delete Transaction"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                ]}
                data={filteredTx}
                pageSize={20}
              />
            )
          })()}
        </div>
      )}

      {/* ─── TAB 6: PETTY CASH ──────────────────────────────────────────────── */}
      {activeTab === 'finance' && (
        <div className="glass-card p-6 bg-[#020617]/50 rounded-2xl">
          <Finance />
        </div>
      )}

      {/* ─── MODAL 1: ADD / EDIT YEAR 1 MEMBER ──────────────────────────────── */}
      <Modal
        isOpen={isYear1ModalOpen}
        onClose={() => { setIsYear1ModalOpen(false); setEditingMember(null) }}
        title={editingMember ? "Edit Financial Year 1 Record" : "Add Financial Year 1 Member"}
      >
        <form onSubmit={handleSaveYear1} className="space-y-4">
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-xs text-emerald-300 flex items-center justify-between">
            <span className="font-semibold">JB'S TEAM 100 MODERN FARMERS SACCO — YEAR 1</span>
            <span className="font-mono">F/Y Jan – Dec 2026</span>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Member Name (NAMES) *</label>
            <input
              required
              type="text"
              className="input-field w-full font-semibold"
              placeholder="e.g. AALIYAH SUMAYA"
              value={year1Form.name}
              onChange={e => updateYear1Field('name', e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">CORRECT BALANCE AS AT 30TH JAN 2026</label>
            <input
              type="number"
              className="input-field w-full font-mono text-emerald-300"
              value={year1Form.correctBalance || ''}
              onChange={e => updateYear1Field('correctBalance', e.target.value)}
            />
          </div>

          {/* Monthly inputs Jan-Dec */}
          <div>
            <label className="text-xs font-semibold uppercase text-slate-400 block mb-2">Monthly Contributions (JAN – DEC)</label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].map(m => (
                <div key={m}>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-0.5">{m}</label>
                  <input
                    type="number"
                    className="input-field w-full py-1 text-xs font-mono"
                    placeholder="0"
                    value={year1Form[m] || ''}
                    onChange={e => updateYear1Field(m, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Sacco Share & Savings Parameters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/5">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">SHARES (UGX)</label>
              <input
                type="number"
                className="input-field w-full py-1 text-xs font-mono text-purple-300"
                value={year1Form.shares || ''}
                onChange={e => updateYear1Field('shares', e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">ADMIN FEE</label>
              <input
                type="number"
                className="input-field w-full py-1 text-xs font-mono"
                value={year1Form.admin || ''}
                onChange={e => updateYear1Field('admin', e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">SAVINGS</label>
              <input
                type="number"
                className="input-field w-full py-1 text-xs font-mono text-blue-300"
                value={year1Form.savings || ''}
                onChange={e => updateYear1Field('savings', e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">WITHDRAWABLE</label>
              <input
                type="number"
                className="input-field w-full py-1 text-xs font-mono text-amber-300"
                value={year1Form.withdrawable || ''}
                onChange={e => updateYear1Field('withdrawable', e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">REQUESTED (WITHDRAWAL)</label>
            <input
              type="number"
              className="input-field w-full py-1 text-xs font-mono"
              value={year1Form.requested || ''}
              onChange={e => updateYear1Field('requested', e.target.value)}
            />
          </div>

          {/* Live Automatic Calculations Display Box */}
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div>
              <span className="text-[9px] uppercase text-slate-400 block">TOTAL (Auto)</span>
              <span className="text-sm font-bold text-white">{formatUGX(year1Form.total)}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-slate-400 block">MANDATORY (Auto)</span>
              <span className="text-sm font-bold text-blue-300">{formatUGX(year1Form.mandatory)}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-slate-400 block">DIFFERENCE (Auto)</span>
              <span className="text-sm font-bold text-orange-300">{formatUGX(year1Form.difference)}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-slate-400 block">NO OF SHARE (Auto)</span>
              <span className="text-sm font-bold text-purple-300">{year1Form.noOfShares}</span>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setIsYear1ModalOpen(false)} className="btn-secondary py-2 px-4 text-xs">
              Cancel
            </button>
            <button type="submit" className="btn-primary py-2 px-5 text-xs">
              {editingMember ? 'Save Changes' : 'Add Year 1 Member'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ─── MODAL 2: ADD / EDIT YEAR 2 MEMBER ──────────────────────────────── */}
      <Modal
        isOpen={isYear2ModalOpen}
        onClose={() => { setIsYear2ModalOpen(false); setEditingMember(null) }}
        title={editingMember ? `Edit ${lateYearLabel} Record` : `Add ${lateYearLabel} Member`}
      >
        <form onSubmit={handleSaveYear2} className="space-y-4">
          <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-xs text-blue-300 flex items-center justify-between">
            <span className="font-semibold">JB'S TEAM 100 MODERN FARMERS SACCO — {isYear3 ? 'YEAR 3' : 'YEAR 2'}</span>
            <span className="font-mono">{isYear3 ? 'F/Y July 26 – Dec 27' : 'F/Y June 26 – June 27'}</span>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Member Name (NAMES) *</label>
            <input
              required
              type="text"
              className="input-field w-full font-semibold"
              placeholder="e.g. AGABA DENNIS"
              value={year2Form.name}
              onChange={e => updateYear2Field('name', e.target.value)}
            />
          </div>

          {/* Monthly inputs Jan-Dec */}
          <div>
            <label className="text-xs font-semibold uppercase text-slate-400 block mb-2">Monthly Contributions (JAN – DEC)</label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].map(m => (
                <div key={m}>
                  <label className="text-[10px] font-bold uppercase text-slate-500 block mb-0.5">{m}</label>
                  <input
                    type="number"
                    className="input-field w-full py-1 text-xs font-mono"
                    placeholder="0"
                    value={year2Form[m] || ''}
                    onChange={e => updateYear2Field(m, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Sacco Share & Savings Parameters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/5">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">SHARES (UGX)</label>
              <input
                type="number"
                className="input-field w-full py-1 text-xs font-mono text-purple-300"
                value={year2Form.shares || ''}
                onChange={e => updateYear2Field('shares', e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">ADMIN FEE</label>
              <input
                type="number"
                className="input-field w-full py-1 text-xs font-mono"
                value={year2Form.admin || ''}
                onChange={e => updateYear2Field('admin', e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">SAVINGS</label>
              <input
                type="number"
                className="input-field w-full py-1 text-xs font-mono text-blue-300"
                value={year2Form.savings || ''}
                onChange={e => updateYear2Field('savings', e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">WITHDRAWABLE</label>
              <input
                type="number"
                className="input-field w-full py-1 text-xs font-mono text-amber-300"
                value={year2Form.withdrawable || ''}
                onChange={e => updateYear2Field('withdrawable', e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">REQUESTED</label>
            <input
              type="number"
              className="input-field w-full py-1 text-xs font-mono"
              value={year2Form.requested || ''}
              onChange={e => updateYear2Field('requested', e.target.value)}
            />
          </div>

          {/* Live Automatic Calculations Display Box */}
          <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div>
              <span className="text-[9px] uppercase text-slate-400 block">TOTAL (Auto)</span>
              <span className="text-sm font-bold text-white">{formatUGX(year2Form.total)}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-slate-400 block">MANDATORY (Auto)</span>
              <span className="text-sm font-bold text-blue-300">{formatUGX(year2Form.mandatory)}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-slate-400 block">DIFFERENCE (Auto)</span>
              <span className="text-sm font-bold text-orange-300">{formatUGX(year2Form.difference)}</span>
            </div>
            <div>
              <span className="text-[9px] uppercase text-slate-400 block">NO OF SHARE (Auto)</span>
              <span className="text-sm font-bold text-purple-300">{year2Form.noOfShares}</span>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setIsYear2ModalOpen(false)} className="btn-secondary py-2 px-4 text-xs">
              Cancel
            </button>
            <button type="submit" className="btn-primary py-2 px-5 text-xs">
              {editingMember ? 'Save Changes' : 'Add Year 2 Member'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ─── MODAL 3: ADD / EDIT INVESTOR RECORD ─────────────────────────────── */}
      <Modal
        isOpen={isInvestorModalOpen}
        onClose={() => { setIsInvestorModalOpen(false); setEditingInvestor(null) }}
        title={editingInvestor ? "Edit Investor Record" : "Add JBS Investment Club Member"}
      >
        <form onSubmit={handleSaveInvestorRecord} className="space-y-4">
          <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-xs text-purple-300 flex items-center justify-between">
            <span className="font-semibold">JBS INVESTMENT CLUB</span>
            <span className="font-mono">1 Unit = 8,000,000 UGX</span>
          </div>

          {/* Category Selector — 3 options */}
          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-2">CATEGORY *</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'Money Maker', label: 'Money Maker', icon: <Banknote size={15} className="text-amber-400" />, active: 'border-amber-500/50 bg-amber-500/10', inactive: 'border-white/10 bg-white/5 hover:border-amber-500/30', text: 'text-amber-300' },
                { value: 'New Farmer', label: 'New Farmer', icon: <Sprout size={15} className="text-emerald-400" />, active: 'border-emerald-500/50 bg-emerald-500/10', inactive: 'border-white/10 bg-white/5 hover:border-emerald-500/30', text: 'text-emerald-300' },
                { value: 'Money & Farmer', label: 'Money & Farmer', icon: <ArrowRightLeft size={15} className="text-indigo-400" />, active: 'border-indigo-500/50 bg-indigo-500/10', inactive: 'border-white/10 bg-white/5 hover:border-indigo-500/30', text: 'text-indigo-300' },
              ].map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setInvestorForm(p => ({ ...p, category: opt.value, investorType: opt.value }))}
                  className={`p-2.5 rounded-xl border-2 transition-all flex flex-col items-center justify-center gap-1 ${
                    (investorForm.category || investorForm.investorType) === opt.value
                      ? opt.active
                      : opt.inactive
                  }`}
                >
                  {opt.icon}
                  <span className={`font-bold text-[11px] ${opt.text} text-center leading-tight`}>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Investor Name *</label>
            <input
              required
              type="text"
              className="input-field w-full font-semibold"
              placeholder="e.g. ATUKUNDA RUTH or PETER & MARY"
              value={investorForm.name}
              onChange={e => updateInvestorField('name', e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">PROGRAM AMOUNT (UGX) *</label>
            <input
              required
              type="number"
              step="4000000"
              min="4000000"
              className="input-field w-full font-mono text-purple-300 font-bold"
              value={investorForm.programAmount || 8000000}
              onChange={e => updateInvestorField('programAmount', Number(e.target.value))}
              placeholder="8000000"
            />
            <p className="text-[10px] text-slate-500 mt-0.5">8M = 1 unit, 16M = 2 units (Money & Farmer: 16M or 8M)</p>
          </div>

          <div>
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
                      description: `Investment Club payment from ${editingInvestor.name}`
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
              type="number"
              step="100000"
              className="input-field w-full font-mono text-emerald-300 font-bold"
              value={investorForm.investmentAmount || ''}
              onChange={e => updateInvestorField('investmentAmount', e.target.value)}
              placeholder="Total amount paid to date..."
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">BAL. (UGX)</label>
              <input
                readOnly
                type="text"
                className="input-field w-full font-mono bg-white/5 text-amber-300"
                value={formatUGX(investorForm.balance)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">MM Units</label>
              <input
                type="number"
                min="0"
                className="input-field w-full font-mono text-amber-300"
                value={investorForm.moneyMakerAmount ?? 0}
                onChange={e => setInvestorForm(p => ({ ...p, moneyMakerAmount: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">NF Cows</label>
              <input
                type="number"
                min="0"
                className="input-field w-full font-mono text-emerald-300"
                value={investorForm.cowsPerYear ?? 0}
                onChange={e => setInvestorForm(p => ({ ...p, cowsPerYear: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">STATUS</label>
            <select
              className="input-field w-full font-semibold"
              value={investorForm.status}
              onChange={e => updateInvestorField('status', e.target.value)}
            >
              <option value="CLEARED">CLEARED</option>
              <option value="PENDING">PENDING</option>
            </select>
          </div>

          <div className="p-3 bg-slate-800/40 rounded-xl border border-white/5 text-[11px] text-slate-400 space-y-1">
            <span className="font-semibold text-slate-300 block">Investment Club Integrity:</span>
            <span>Investment Club program is 8,000,000 UGX per unit. Investors in the Investment Club do NOT pay the 50,000 UGX SACCO admin fees unless they are separately registered in Financial Year 1 or Year 2.</span>
          </div>

          <div className="pt-2 flex items-center justify-between gap-2">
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
                    description: `Investment Club payment from ${editingInvestor.name}`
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
          </div>
        </form>
      </Modal>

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
                  description: found ? `Investment Club payment from ${found.name}` : ''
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
      </Modal>

      {/* Transaction Modal */}
      <Modal isOpen={isTxModalOpen} onClose={() => setIsTxModalOpen(false)} title="Record New Transaction">
        <form onSubmit={handleSaveTx} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Transaction Date</label>
            <input
              type="date"
              required
              className="input-field w-full"
              value={txForm.date}
              onChange={e => setTxForm({ ...txForm, date: e.target.value })}
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Description / Particulars</label>
            <input
              type="text"
              required
              className="input-field w-full"
              placeholder="e.g. Share deposit"
              value={txForm.description}
              onChange={e => setTxForm({ ...txForm, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Type</label>
              <select className="input-field w-full" value={txForm.type} onChange={e => setTxForm({ ...txForm, type: e.target.value })}>
                <option value="Income">Income</option>
                <option value="Expense">Expense</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Amount (UGX)</label>
              <input
                type="number"
                required
                className="input-field w-full font-mono"
                value={txForm.amount}
                onChange={e => setTxForm({ ...txForm, amount: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Payment Method</label>
              <select className="input-field w-full" value={txForm.paymentMethod} onChange={e => setTxForm({ ...txForm, paymentMethod: e.target.value })}>
                <option value="Cash">Cash</option>
                <option value="MTN MM">MTN Mobile Money</option>
                <option value="Airtel MM">Airtel Money</option>
                <option value="Bank">Bank Deposit</option>
                <option value="Cheque">Cheque</option>
              </select>
            </div>
            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-white">
                <input
                  type="checkbox"
                  className="w-4 h-4 rounded accent-emerald-500"
                  checked={txForm.isBanked}
                  onChange={e => setTxForm({ ...txForm, isBanked: e.target.checked })}
                />
                <span>Already Banked?</span>
              </label>
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setIsTxModalOpen(false)} className="btn-secondary py-2 px-4 text-xs">
              Cancel
            </button>
            <button type="submit" className="btn-primary py-2 px-5 text-xs">
              Save Transaction
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title="Confirm Deletion"
        message={`Are you sure you want to delete "${selectedItem?.name || 'this record'}"? This action immediately deletes it locally and updates the database.`}
        onConfirm={async () => {
          if (!selectedItem) return
          if (activeTab === 'investors' || selectedItem.investmentAmount !== undefined) {
            await deleteInvestorRecord(selectedItem.id)
          } else {
            await deleteMember(selectedItem.id)
          }
          setIsDeleteOpen(false)
          setSelectedItem(null)
        }}
      />

      {/* Delete All SACCO Data Confirmation Dialog */}
      <ConfirmDialog
        isOpen={isClearAllOpen}
        onClose={() => setIsClearAllOpen(false)}
        title="Delete All SACCO Data"
        message="Are you sure you want to completely delete all SACCO records (Financial Year 1, 2 and 3, and Investment Club)? This will wipe both local storage and the cloud database clean so you can import your Excel files fresh from a blank slate. (This does NOT touch cattle, milk, breeding, or farm finances)."
        confirmText="Yes, Delete Everything"
        onConfirm={async () => {
          await clearDatabase()
          setIsClearAllOpen(false)
          alert('All SACCO data has been completely deleted. You now have a clean slate to import your files.')
        }}
      />


      {/* Excel Import Progress & Result Dialog */}
      <Modal
        isOpen={importModal.isOpen}
        onClose={() => {
          if (!importModal.loading) {
            setImportModal(prev => ({ ...prev, isOpen: false }))
          }
        }}
        title="Excel Data Import"
        size="sm"
      >
        <div className="py-2">
          {importModal.loading ? (
            <div className="flex flex-col items-center justify-center text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-white">Importing Spreadsheet</h3>
                <p className="text-xs text-emerald-400 font-medium">{importModal.step}</p>
                <p className="text-xs text-slate-400 truncate max-w-xs">{importModal.fileName}</p>
              </div>
              <p className="text-[11px] text-slate-500 max-w-xs">
                Matching names, deduplicating records, and updating your local offline ledger.
              </p>
            </div>
          ) : importModal.error ? (
            <div className="flex flex-col items-center justify-center text-center py-4 space-y-4">
              <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
                <AlertCircle className="w-8 h-8 text-rose-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-white">Import Failed</h3>
                <p className="text-xs text-rose-400 max-w-xs">{importModal.error}</p>
              </div>
              <button
                type="button"
                onClick={() => setImportModal(prev => ({ ...prev, isOpen: false }))}
                className="btn-secondary py-2 px-5 text-xs w-full mt-2"
              >
                Close
              </button>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-white">Import Completed</h3>
                  <p className="text-xs text-slate-400 truncate max-w-[240px]">{importModal.fileName}</p>
                </div>
              </div>

              <div className="space-y-3">
                {importModal.mode === 'year1' ? (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-1">
                    <span className="text-slate-400 block text-xs">Financial Year 1 Members Processed</span>
                    <span className="text-emerald-300 font-bold text-3xl">{importModal.result?.year1Count || 0}</span>
                    <p className="text-[11px] text-emerald-400/80 mt-1">Financial Year 2 and Investment Club were kept completely untouched.</p>
                  </div>
                ) : importModal.mode === 'year2' ? (
                  <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-center space-y-1">
                    <span className="text-slate-400 block text-xs">Financial Year 2 Members Processed</span>
                    <span className="text-blue-300 font-bold text-3xl">{importModal.result?.year2Count || 0}</span>
                    <p className="text-[11px] text-blue-400/80 mt-1">Financial Year 1 and Investment Club were kept completely untouched.</p>
                  </div>
                ) : importModal.mode === 'investors' ? (
                  <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20 text-center space-y-1">
                    <span className="text-slate-400 block text-xs">Investment Club Records Processed</span>
                    <span className="text-purple-300 font-bold text-3xl">{importModal.result?.investorCount || 0}</span>
                    <p className="text-[11px] text-purple-400/80 mt-1">Financial Year 1 and 2 savings were kept completely untouched.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-3 rounded-lg bg-slate-800/40 border border-white/5 space-y-1">
                      <span className="text-slate-400 block text-[11px]">Financial Year 1</span>
                      <span className="text-white font-bold text-sm">{importModal.result?.year1Count || 0}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-800/40 border border-white/5 space-y-1">
                      <span className="text-slate-400 block text-[11px]">Financial Year 2</span>
                      <span className="text-white font-bold text-sm">{importModal.result?.year2Count || 0}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-slate-800/40 border border-white/5 space-y-1">
                      <span className="text-slate-400 block text-[11px]">Investment Club</span>
                      <span className="text-white font-bold text-sm">{importModal.result?.investorCount || 0}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                      <span className="text-emerald-400 block text-[11px] font-semibold">Total Processed</span>
                      <span className="text-emerald-300 font-bold text-sm">{importModal.result?.totalImported || 0}</span>
                    </div>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-slate-400 bg-slate-800/30 p-2.5 rounded-lg border border-white/5">
                All records have been updated in your local offline ledger. Cloud synchronization is streaming automatically in the background.
              </p>

              <button
                type="button"
                onClick={() => setImportModal(prev => ({ ...prev, isOpen: false }))}
                className="btn-primary py-2 px-5 text-xs w-full"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </Modal>

      {/* Member Details Modal */}
      <MemberDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        memberId={detailedMemberId}
      />
    </div>
  )
}

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { format } from 'date-fns'
import { formatUGX } from './formatters'

export function generateMemberStatementPDF({ member, shares, savings, investor, yearlySavings, transactions }) {
  const doc = new jsPDF()
  const memberName = member?.name || investor?.name || 'Member Statement'
  const todayStr = format(new Date(), 'dd MMMM yyyy, HH:mm')

  // ── Header Banner ───────────────────────────────────────────
  doc.setFillColor(15, 23, 42) // Dark Slate
  doc.rect(0, 0, 210, 38, 'F')

  doc.setTextColor(34, 197, 94) // Emerald
  doc.setFontSize(14)
  doc.setFont('helvetica', 'bold')
  doc.text("JB'S TEAM 100 MODERN FARMERS SACCO", 14, 12)

  doc.setTextColor(255, 255, 255)
  doc.setFontSize(11)
  doc.text("OFFICIAL FINANCIAL STATEMENT & MEMBER LEDGER", 14, 21)

  doc.setFontSize(8)
  doc.setTextColor(148, 163, 184)
  doc.text(`Generated on: ${todayStr}`, 14, 28)
  doc.text(`Document Reference: REF-${(member?.id || '0000').substring(0, 8).toUpperCase()}`, 14, 34)

  // ── Member Particulars ──────────────────────────────────────
  let y = 46
  doc.setFillColor(248, 250, 252)
  doc.setDrawColor(226, 232, 240)
  doc.roundedRect(14, y, 182, 32, 2, 2, 'FD')

  doc.setTextColor(15, 23, 42)
  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.text(memberName.toUpperCase(), 18, y + 8)

  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(71, 85, 105)
  doc.text(`Phone: ${member?.phone || 'N/A'}`, 18, y + 16)
  doc.text(`NIN: ${member?.nin || 'N/A'}`, 18, y + 23)

  const cats = Array.isArray(member?.category) ? member.category.join(', ') : (member?.category || 'Saving Member')
  doc.text(`Categories: ${cats}`, 105, y + 16)
  doc.text(`Sheet / Batch: ${member?.sheetSource || 'General'}`, 105, y + 23)

  // ── Financial Overview Cards ────────────────────────────────
  y = 85
  const shareCount = Number(shares?.shareCount || member?.noOfShares || 1)
  const shareValue = shareCount * 100000
  const savingsAmount = Number(savings?.savingAmount || member?.savings || member?.total || 0)
  const investorPaid = Number(investor?.investmentAmount || 0)
  const investorTarget = Number(investor?.programAmount || (investor?.pairedWith ? 4000000 : 8000000))
  const investorBalance = Math.max(0, investorTarget - investorPaid)

  // 4 cards across
  const cardW = 42
  const cardH = 22
  const cards = [
    { title: 'SHARES HELD', val: `${shareCount} (${formatUGX(shareValue)})`, color: [30, 64, 175] },
    { title: 'SAVINGS BALANCE', val: formatUGX(savingsAmount), color: [16, 185, 129] },
    { title: 'INVESTMENT PAID', val: formatUGX(investorPaid), color: [147, 51, 234] },
    { title: 'INVESTMENT BAL', val: investorPaid >= investorTarget && investorTarget > 0 ? 'CLEARED' : formatUGX(investorBalance), color: [225, 29, 72] }
  ]

  cards.forEach((c, idx) => {
    const cx = 14 + idx * (cardW + 4.6)
    doc.setFillColor(248, 250, 252)
    doc.setDrawColor(203, 213, 225)
    doc.roundedRect(cx, y, cardW, cardH, 2, 2, 'FD')

    doc.setFontSize(7)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(100, 116, 139)
    doc.text(c.title, cx + 3, y + 6)

    doc.setFontSize(8.5)
    doc.setTextColor(c.color[0], c.color[1], c.color[2])
    doc.text(c.val, cx + 3, y + 15)
  })

  // ── Monthly Contributions Table (if present) ────────────────
  y = 114
  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(15, 23, 42)
  doc.text("Monthly Contributions Breakdown", 14, y)
  y += 4

  const monthKeys = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
  const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Total']
  const monthVals = monthKeys.map(k => (Number(member?.[k]) || 0).toLocaleString())
  const totalMonthly = (Number(member?.total) || 0).toLocaleString()
  monthVals.push(totalMonthly)

  autoTable(doc, {
    startY: y,
    head: [monthLabels],
    body: [monthVals],
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      halign: 'center'
    },
    bodyStyles: {
      fontSize: 7.5,
      halign: 'center',
      textColor: [30, 41, 59]
    },
    styles: { cellPadding: 2 }
  })

  // ── Transaction Ledger / History ────────────────────────────
  y = doc.lastAutoTable.finalY + 12

  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(15, 23, 42)
  doc.text("Complete Transaction History & Payment Audit", 14, y)
  y += 4

  const memberTxs = (transactions || [])
    .filter(t => t.memberId === member?.id || (member?.name && t.description && t.description.toLowerCase().includes(member.name.toLowerCase())))
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))

  const txRows = memberTxs.map(t => {
    let dateStr = t.date || ''
    try { dateStr = format(new Date(t.date), 'dd MMM yyyy') } catch (_) {}
    return [
      dateStr,
      t.category || 'Transaction',
      t.type || 'Income',
      t.paymentMethod || 'Cash',
      t.isBanked ? 'Banked' : 'Cash / Pending',
      t.type === 'Expense' ? `-${formatUGX(t.amount)}` : `+${formatUGX(t.amount)}`,
      t.description || '—'
    ]
  })

  if (txRows.length === 0) {
    txRows.push(['—', 'No recorded transactions in system', '—', '—', '—', '0', 'Initial registered membership balance'])
  }

  autoTable(doc, {
    startY: y,
    head: [['Date', 'Category', 'Type', 'Method', 'Banked?', 'Amount', 'Description']],
    body: txRows,
    theme: 'striped',
    headStyles: {
      fillColor: [16, 185, 129], // Emerald
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold'
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [30, 41, 59]
    },
    columnStyles: {
      0: { cellWidth: 24 },
      1: { cellWidth: 28 },
      2: { cellWidth: 16 },
      3: { cellWidth: 20 },
      4: { cellWidth: 22 },
      5: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
      6: { cellWidth: 44 }
    },
    styles: { cellPadding: 2 }
  })

  // ── Sign-off & Verification Footer ──────────────────────────
  const finalY = doc.lastAutoTable.finalY + 14
  if (finalY < doc.internal.pageSize.height - 35) {
    doc.setDrawColor(203, 213, 225)
    doc.line(14, finalY, 196, finalY)

    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(100, 116, 139)
    doc.text("Official verification: This is a system-generated financial statement issued by JB'S Team 100 Modern Farmers SACCO.", 14, finalY + 6)
    doc.text("Approved by SACCO Administration & Accounts Department.", 14, finalY + 11)

    doc.text("Authorized Signature: _______________________", 125, finalY + 22)
  }

  const cleanFileName = `Statement_${(memberName || 'Member').replace(/[^a-zA-Z0-9_-]/g, '_')}_${format(new Date(), 'yyyyMMdd')}.pdf`
  doc.save(cleanFileName)
}


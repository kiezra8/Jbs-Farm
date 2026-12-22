import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { format, parseISO } from 'date-fns'

const ugx = (n) => `UGX ${Math.round(Number(n) || 0).toLocaleString('en-US')}`
// The built-in PDF font has no typographic dashes
const plain = (s) => String(s || '').replace(/[–—−]/g, '-')

/** Statement a member downloads for a day, week, month or everything. `period` comes from summarise(). */
export function generatePeriodStatementPDF({ data, memberNumber, label, scopeLabel, period }) {
  const { member, investments, shareCount, savingsBalance } = data
  const doc = new jsPDF()
  doc.setFillColor(20, 83, 45)
  doc.rect(0, 0, 210, 30, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text("JB'S TEAM 100 MODERN FARMERS SACCO", 14, 13)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(plain(label), 14, 22)

  doc.setTextColor(30, 41, 59)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(member.name, 14, 41)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(`Member number: ${memberNumber}     Phone: ${member.phone || '-'}     Printed: ${format(new Date(), 'dd MMM yyyy, HH:mm')}`, 14, 47)

  const table = (opts) => {
    autoTable(doc, { theme: 'grid', rowPageBreak: 'avoid', styles: { fontSize: 8.5, cellPadding: 2 }, headStyles: { fillColor: [22, 101, 52] }, ...opts })
    return doc.lastAutoTable.finalY + 7
  }
  const rightCol = { halign: 'right' }

  let y = table({
    startY: 52,
    head: [['Holding today', 'Paid', 'Target', 'Balance to pay']],
    body: [
      ['Savings', ugx(savingsBalance), '', ''],
      ['Shares', `${shareCount} (${ugx(shareCount * 100000)})`, '', ''],
      ...investments.map(i => {
        const paid = Number(i.investmentAmount) || 0
        const target = Number(i.programAmount) || 0
        const name = i.investmentPhase === 'Pioneer' ? 'Pioneer member (included in shares)' : `${i.investmentPhase} - ${i.investorType}`
        return [name, ugx(paid), target ? ugx(target) : '', target ? ugx(Math.max(0, target - paid)) : '']
      }),
    ],
    columnStyles: { 1: rightCol, 2: rightCol, 3: rightCol },
  })
  y = table({
    startY: y,
    head: [[`${scopeLabel}: balance at start`, 'Paid in', 'Taken out', 'Balance at end']],
    body: [[ugx(period.opening), ugx(period.credit), ugx(period.debit), ugx(period.closing)]],
  })
  table({
    startY: y,
    head: [['Date', 'Details', 'Paid in', 'Taken out', 'Balance']],
    body: period.entries.length
      ? period.entries.map(e => [
        format(parseISO(e.date), 'dd MMM yyyy'),
        plain([e.tx.category, e.tx.paymentMethod, e.tx.description].filter(Boolean).join(' · ')),
        e.credit ? ugx(e.credit) : '', e.debit ? ugx(e.debit) : '', ugx(e.balance),
      ])
      : [['', 'No payments in this period', '', '', ugx(period.closing)]],
    columnStyles: { 0: { cellWidth: 23 }, 2: { halign: 'right', cellWidth: 29 }, 3: { halign: 'right', cellWidth: 29 }, 4: { halign: 'right', cellWidth: 31 } },
  })
  const pages = doc.getNumberOfPages()
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.text(`Page ${p} of ${pages}`, 196, 290, { align: 'right' })
  }
  doc.save(`Statement_${member.name.replace(/\W+/g, '_')}_${plain(label).replace(/\W+/g, '_')}.pdf`)
}

export const VOTE_STEPS = [
  {
    title: 'Choose your nominee',
    body: 'Browse the KCFA 2026 nominees and tap “Vote” on the brand you want to support.',
  },
  {
    title: 'Enter your votes',
    body: 'Each vote costs ₦100. Pick how many votes you want — your total is calculated instantly.',
  },
  {
    title: 'Transfer the exact amount',
    body: 'Send the exact total to the bank account shown for that nominee. The narration is optional — your vote is already linked to the nominee you chose.',
  },
  {
    title: 'Upload your receipt',
    body: 'Enter the name on the paying account, add your phone number if you like, and upload the receipt. Once an administrator verifies the payment, your votes appear on the leaderboard.',
  },
] as const

export const FAQS: { q: string; a: string }[] = [
  {
    q: 'How much does one vote cost?',
    a: 'One vote costs ₦100. You can buy as many votes as you like in a single transaction — for example 10 votes cost ₦1,000 and 100 votes cost ₦10,000 — and you can vote as many times as you like.',
  },
  {
    q: 'Which bank account should I pay into?',
    a: 'Always pay into the account displayed on the voting page of the nominee you selected. The correct account is shown automatically for every nominee. Do not use account details sent to you privately or posted elsewhere — payments to other accounts cannot be verified.',
  },
  {
    q: 'What should I write in the narration?',
    a: 'Nothing is required. Each voting page belongs to one nominee, so your vote is linked to that nominee automatically. If your bank asks for a narration, you can paste the one shown on the payment step (for example “KCFA StrongXMedia”). After you submit, you get a reference like KCFA-7Q2M9XKD — keep it to track your vote.',
  },
  {
    q: 'When will my votes show on the leaderboard?',
    a: 'Votes are added only after an administrator confirms your transfer against the bank record. This is done manually to keep the competition fair, so it can take a little time during busy periods. You can check your status any time on the “Track My Vote” page.',
  },
  {
    q: 'Does uploading a receipt add my votes immediately?',
    a: 'No. Uploading a receipt places your payment in the verification queue. Votes are credited only when the payment is approved. Pending or rejected payments are never counted.',
  },
  {
    q: 'Do I need the transaction reference from my receipt?',
    a: 'No, it is optional. If your receipt shows a transaction reference or session ID you can add it to help us verify faster. Each bank transfer can only be submitted once.',
  },
  {
    q: 'What if I transferred the wrong amount?',
    a: 'Your transfer must equal the number of votes × ₦100 (for example 10 votes = ₦1,000). If you sent a different amount, do not submit the form — contact the organisers with your receipt so they can advise you.',
  },
  {
    q: 'My payment was rejected. What can I do?',
    a: 'Open “Track My Vote” to see the reason. Common reasons are a wrong amount, an unreadable receipt or a transfer to the wrong account. If you believe it was a mistake, contact the organisers on WhatsApp with your payment reference.',
  },
  {
    q: 'Can I vote for more than one nominee?',
    a: 'Yes. Make a separate transfer and submission for each nominee, because each nominee may use a different bank account.',
  },
  {
    q: 'Is my personal information safe?',
    a: 'Your details and receipt are used only to verify your payment. Receipts are stored privately and can only be viewed by authorised administrators. See the Privacy Policy for details.',
  },
]

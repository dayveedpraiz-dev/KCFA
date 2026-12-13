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
    body: 'Send the exact total to the bank account shown for that nominee. Use your unique payment reference (or the nominee’s name) as the narration.',
  },
  {
    title: 'Upload your receipt',
    body: 'Submit your details and transfer receipt. Once an administrator verifies the payment, your votes appear on the leaderboard.',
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
    q: 'Why do I need a payment reference?',
    a: 'Your unique reference (for example KCFA-7Q2M9XKD) helps the verification team match your transfer to your submission. Type it in the narration/remark field of your transfer — if your bank app will not accept it, type the nominee’s name instead — and keep it to track your vote.',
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
    q: 'What should I enter as the transaction reference?',
    a: 'Use the transaction reference, transaction ID or session ID printed on your bank or app receipt. Each bank transfer can only be submitted once.',
  },
  {
    q: 'What if I transferred the wrong amount?',
    a: 'The amount you enter must equal the number of votes × ₦100 (for example 10 votes = ₦1,000). If you sent a different amount, do not submit the form — contact the organisers with your receipt so they can advise you.',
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

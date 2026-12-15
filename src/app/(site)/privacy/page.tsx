import type { Metadata } from 'next'
import { LegalPage, LegalSection } from '@/components/site/legal'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How KCFA 2026 handles the personal information and receipts submitted when voting.',
}

export default function PrivacyPage() {
  return (
    <LegalPage eyebrow="KCFA 2026" title="Privacy" accent="policy" updated="12 December 2026">
      <p>
        This notice explains how Artistry, Pixels &amp; Frames (APF Community) handles personal information collected through the
        KCFA 2026 voting platform. We collect only what we need to verify vote payments.
      </p>

      <LegalSection n={1} title="What we collect">
        <ul>
          <li>The name on the paying account and, if you give it, your phone number.</li>
          <li>The receipt image or PDF you upload and, if you give it, the bank transaction reference.</li>
          <li>The nominee, number of votes and amount of each submission.</li>
          <li>
            Basic technical data used to prevent abuse: a one-way hashed version of your IP address and your browser’s user-agent.
          </li>
        </ul>
      </LegalSection>

      <LegalSection n={2} title="How we use it">
        <ul>
          <li>To match your transfer to your submission and approve or reject it.</li>
          <li>To let you check the status of your submission.</li>
          <li>To prevent duplicate, automated or fraudulent submissions.</li>
          <li>To contact you about your submission if there is a problem.</li>
        </ul>
        <p>We do not sell your information or use it for advertising.</p>
      </LegalSection>

      <LegalSection n={3} title="Who can see it">
        <p>
          Your personal details and receipt are visible only to authorised competition administrators. Receipts are kept in
          private storage and are opened through short-lived, signed links. Leaderboards show vote totals only — never voter
          names or phone numbers.
        </p>
      </LegalSection>

      <LegalSection n={4} title="Storage and retention">
        <p>
          Data is stored with our database and hosting providers. We keep submissions for as long as needed to run the competition
          and resolve any disputes, after which they are deleted or anonymised.
        </p>
      </LegalSection>

      <LegalSection n={5} title="Your rights">
        <p>
          Under the Nigeria Data Protection Act 2023 you may ask to access, correct or delete your personal data. Contact the
          organisers using the details in the site footer. We may need to keep records of approved payments where required to
          keep results accurate.
        </p>
      </LegalSection>

      <LegalSection n={6} title="Cookies">
        <p>
          Public pages do not use advertising or tracking cookies. Administrators’ sign-in sessions use strictly necessary cookies.
          Your voting progress is kept in your browser’s session storage on your own device only.
        </p>
      </LegalSection>
    </LegalPage>
  )
}

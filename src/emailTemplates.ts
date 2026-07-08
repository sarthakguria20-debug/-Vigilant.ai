export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  category: "phishing" | "scam" | "promotional" | "safe";
  sender: string;
  headers: string;
}

export const EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    id: "temp_phish_bank",
    name: "Phishing: Chase Account Alert",
    subject: "Action Required: Suspicious Login Detected on Chase Online Banking Account",
    sender: "chase-security@chase-verification-update.com",
    category: "phishing",
    body: `Dear Chase Customer,

Our security system has detected a login attempt to your Chase Mobile app from an unrecognized IP address in Moscow, Russia.

For your protection, we have temporarily restricted access to your account and debit card. To unlock your account, you must verify your identity immediately by accessing the link below:

https://www.chase-verification-update.com/login/auth?ref=id89204382

Please note: Failure to complete account verification within 24 hours will result in permanent suspension of your online banking access and a $50 processing fee.

Sincerely,
Chase Online Security Team
Security ID: CH-90812-US`,
    headers: `Return-Path: <chase-security@chase-verification-update.com>
Received: from mail.chase-verification-update.com (unknown [185.112.14.88])
Date: Wed, 08 Jul 2026 11:15:32 -0700
From: "Chase Bank Security" <chase-security@chase-verification-update.com>
To: recipient@domain.com
Subject: Action Required: Suspicious Login Detected on Chase Online Banking Account
SPF: SoftFail
DKIM: Fail (Signature invalid)
DMARC: Fail`,
  },
  {
    id: "temp_scam_lottery",
    name: "Scam: International Lottery Winner",
    subject: "OFFICIAL NOTIFICATION: You Have Won $2,500,000.00 USD from Google Promos!",
    sender: "google-announcement-dep@uk-claims-agent.org",
    category: "scam",
    body: `CONGRATULATIONS!

Your email address was selected as a winner of $2,500,000.00 USD (Two Million Five Hundred Thousand US Dollars) in the annual Google & Android International Anniversary Lottery promotion. This promotion was held to reward active internet users worldwide.

To process your payouts, you must contact our claims management office in London immediately.

Please supply the following details to our fiduciary claims agent:
1. Full Name:
2. Country of Residence:
3. Age / Gender:
4. Direct Mobile Number:
5. Bank Routing & Account Number (for direct wire transfer):

Do not disclose this notification to anyone to avoid double claims.

Yours Faithfully,
Dr. Elizabeth Cole
Director of Promotions Bureau`,
    headers: `Return-Path: <google-announcement-dep@uk-claims-agent.org>
Received: from relay.uk-claims-agent.org (192.168.42.1)
Date: Wed, 08 Jul 2026 09:22:11 +0100
From: "Google Promotions Dept" <google-announcement-dep@uk-claims-agent.org>
To: user@gmail.com
Subject: OFFICIAL NOTIFICATION: You Have Won $2,500,000.00 USD from Google Promos!
SPF: Neutral
DKIM: None
DMARC: None`,
  },
  {
    id: "temp_promo_pills",
    name: "Promo: Safe Weight Loss Offer",
    subject: "Burn fat instantly while you sleep! No exercise needed - 80% discount today only",
    sender: "no-reply@miracle-keto-burn.net",
    category: "promotional",
    body: `Are you tired of grueling workouts that yield no results?
Say hello to Miracle Keto Max! 

Our breakthrough clinical formula helps you melt stubborn abdominal fat and boost your metabolism without spending hours in the gym. 

- 100% natural and GMP certified ingredients
- Over 250,000 satisfied customers worldwide
- Doctor recommended formula
- FREE bottle included with your first purchase!

Why wait? This exclusive offer is only available for the next 45 minutes. Click the link below to claim your discount:

http://www.miracle-keto-burn.net/discount-checkout-now

Unsubscribe at any time by replying with UNSUBSCRIBE in the subject line.`,
    headers: `Return-Path: <no-reply@miracle-keto-burn.net>
Received: from mta.miracle-keto-burn.net (mta.miracle-keto-burn.net [103.45.22.10])
Date: Wed, 08 Jul 2026 14:02:44 +0000
From: "Miracle Keto Max" <no-reply@miracle-keto-burn.net>
Subject: Burn fat instantly while you sleep! No exercise needed - 80% discount today only
SPF: Pass
DKIM: Pass
DMARC: Pass`,
  },
  {
    id: "temp_phish_docusign",
    name: "Phishing: DocuSign Signature Request",
    subject: "Signature Requested: Urgent Employee Non-Disclosure Agreement 2026",
    sender: "docusign-notifications@docusign-secure-signing.com",
    category: "phishing",
    body: `DocuSign

Please Review & Sign Your Document

Your manager has sent you an important corporate document for review and signature:
"2026 Employee Non-Disclosure Agreement and Remote Work Policy update"

Please sign this document online using DocuSign secure e-signature server. It will take only 2 minutes.

[VIEW DOCUMENT] -> http://www.docusign-secure-signing.com/auth/sso/sign-request?id=9034920381

Note: For security and legal compliance, this document link will expire in 12 hours. Please do not forward this email.

Thanks,
DocuSign Support Team`,
    headers: `Return-Path: <docusign-notifications@docusign-secure-signing.com>
Received: from docusign-secure-signing.com (212.83.150.12)
Date: Wed, 08 Jul 2026 10:45:12 -0400
From: "DocuSign Signature Services" <docusign-notifications@docusign-secure-signing.com>
Subject: Signature Requested: Urgent Employee Non-Disclosure Agreement 2026
SPF: SoftFail
DKIM: Fail
DMARC: Fail`,
  },
  {
    id: "temp_safe_meeting",
    name: "Safe: Team Sync Agenda",
    subject: "Agenda for weekly product sync & launch milestone check",
    sender: "david.miller@mycompany.com",
    category: "safe",
    body: `Hi Team,

I hope you're all having a great week. Here is the draft agenda for our weekly product sync tomorrow at 10:00 AM PST.

1. Launch Milestone Review (10 mins) - Chloe
2. Review QA blockers for release candidate 1.2 (15 mins) - Marcus
3. Product marketing timeline adjustments (10 mins) - Tina
4. Open floor for questions & client feedback (15 mins)

Please review the attached spreadsheet of customer feedback items prior to the call and leave any comments directly in the shared doc.

See you all in the meeting room tomorrow.

Best regards,
David Miller
Director of Product Management`,
    headers: `Return-Path: <david.miller@mycompany.com>
Received: from mail.mycompany.com (mail.mycompany.com [172.56.12.3])
Date: Wed, 08 Jul 2026 08:30:15 -0700
From: "David Miller" <david.miller@mycompany.com>
To: product-team@mycompany.com
Subject: Agenda for weekly product sync & launch milestone check
SPF: Pass
DKIM: Pass
DMARC: Pass`,
  },
  {
    id: "temp_safe_invoice",
    name: "Safe: Stripe Billing Receipt",
    subject: "Your receipt for monthly subscription invoice #INV-492043",
    sender: "billing@stripe.com",
    category: "safe",
    body: `Receipt from Acme SaaS Solutions Inc.
Invoice #INV-492043
Date: July 8, 2026

Amount Paid: $29.00 USD
Payment Method: Visa ending in 4242

Your credit card has been charged successfully for your monthly cloud subscription. You can view or download the PDF version of your tax invoice inside your customer dashboard billing panel.

Need help? Contact support@acmesaas.com or visit our help center.

Thank you for your business!
The Stripe Team`,
    headers: `Return-Path: <billing@stripe.com>
Received: from mail.stripe.com (mail.stripe.com [54.240.10.22])
Date: Wed, 08 Jul 2026 07:11:04 -0700
From: "Stripe Billing" <billing@stripe.com>
Subject: Your receipt for monthly subscription invoice #INV-492043
SPF: Pass
DKIM: Pass
DMARC: Pass`,
  },
];

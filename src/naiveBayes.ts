export interface TrainingEmail {
  id: string;
  subject: string;
  body: string;
  label: "spam" | "ham";
  isUserAdded?: boolean;
}

export interface WordStats {
  word: string;
  spamCount: number;
  hamCount: number;
  pSpam: number; // P(word | Spam)
  pHam: number;  // P(word | Ham)
  ratio: number; // pSpam / pHam to measure spammy impact
}

export interface ClassificationResult {
  label: "spam" | "ham";
  spamProbability: number; // P(Spam | Email)
  hamProbability: number;  // P(Ham | Email)
  spamLogLikelihood: number;
  hamLogLikelihood: number;
  priorSpam: number;
  priorHam: number;
  matchedWords: {
    word: string;
    spamCount: number;
    hamCount: number;
    pSpam: number;
    pHam: number;
    impact: "spam" | "ham" | "neutral";
    weight: number; // log ratio
  }[];
}

// 10 high-quality preloaded emails for the default training set
export const INITIAL_DATASET: TrainingEmail[] = [
  {
    id: "1",
    subject: "Urgent: Verify your banking account immediately!",
    body: "Dear valued customer, we detected suspicious login attempts on your online bank account. Please click the link below to verify your identity and restore access. Failure to comply in 24 hours will lead to temporary account suspension.",
    label: "spam",
  },
  {
    id: "2",
    subject: "Congratulations! You have won the $1,000,000 lottery jackpot!",
    body: "You are the lucky winner of our international email lottery drawing! To claim your cash prize of one million dollars, please send your full name, bank details, and home address to our claims officer. Free entry!",
    label: "spam",
  },
  {
    id: "3",
    subject: "Exclusive offer: Safe weight loss pills and cheap drugs online",
    body: "Buy cheap medicine online with no prescription needed. Incredible discounts on popular medications. Fast shipping worldwide and 100% money back guarantee. Order now to secure this limited time offer!",
    label: "spam",
  },
  {
    id: "4",
    subject: "Re: Project deadline extension request",
    body: "Hi Sarah, thanks for reaching out. I understand the project timeline is tight due to the design delays. I have approved an extension for the final deliverables until next Friday. Let me know if you need additional help.",
    label: "ham",
  },
  {
    id: "5",
    subject: "Weekly Team Sync Minutes and Action Items",
    body: "Hello everyone, thanks for attending today's team sync. Here is a summary of the action items we agreed on: Mark will update the client proposal, Jessica is finalizing the database migration script, and I will handle scheduling.",
    label: "ham",
  },
  {
    id: "6",
    subject: "Your invoice for monthly subscription is ready",
    body: "Dear subscriber, your monthly invoice for account billing has been generated. You can view the billing details in your dashboard panel. Thank you for choosing our service.",
    label: "ham",
  },
  {
    id: "7",
    subject: "URGENT: Click here to claim your Amazon gift card now",
    body: "Get a free $500 Amazon gift card coupon! Limited supply remaining for lucky subscribers. Click the button to participate in a 1-minute survey and receive your award instantly. Don't wait!",
    label: "spam",
  },
  {
    id: "8",
    subject: "Dinner plans for this weekend?",
    body: "Hey, are you free this Saturday night around 7 PM? A few of us are planning to go to the new Italian place downtown. Let me know if you can make it so I can book a table.",
    label: "ham",
  },
  {
    id: "9",
    subject: "Final Notice: Refund of overpaid tax request",
    body: "Our financial department indicates you are eligible for an overpaid tax refund of $432.10. To process your credit card refund, please fill out the secure tax form attached. Urgent response needed.",
    label: "spam",
  },
  {
    id: "10",
    subject: "Code review comments for pull request #204",
    body: "I reviewed your changes to the email parsing logic. Overall looks great and well-tested. Just left two minor comments regarding error boundaries and memory cleanup. Please push the updates when ready.",
    label: "ham",
  },
];

// Tokenize text into words: lowercase, keep alphabetical words longer than 1 character
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1);
}

export class NaiveBayesClassifier {
  emails: TrainingEmail[] = [];
  alpha: number = 1.0; // Laplace smoothing factor

  // Parameters learned from training
  vocab: Set<string> = new Set();
  spamWordCounts: Map<string, number> = new Map();
  hamWordCounts: Map<string, number> = new Map();
  totalSpamWords: number = 0;
  totalHamWords: number = 0;
  spamEmailsCount: number = 0;
  hamEmailsCount: number = 0;

  constructor(emails: TrainingEmail[] = INITIAL_DATASET, alpha: number = 1.0) {
    this.emails = [...emails];
    this.alpha = alpha;
    this.train();
  }

  // Train model on current dataset
  train(): void {
    // Reset structures
    this.vocab.clear();
    this.spamWordCounts.clear();
    this.hamWordCounts.clear();
    this.totalSpamWords = 0;
    this.totalHamWords = 0;
    this.spamEmailsCount = 0;
    this.hamEmailsCount = 0;

    // Count emails by label
    this.emails.forEach((email) => {
      const combinedText = `${email.subject} ${email.body}`;
      const tokens = tokenize(combinedText);

      if (email.label === "spam") {
        this.spamEmailsCount++;
        tokens.forEach((token) => {
          this.vocab.add(token);
          this.spamWordCounts.set(token, (this.spamWordCounts.get(token) || 0) + 1);
          this.totalSpamWords++;
        });
      } else {
        this.hamEmailsCount++;
        tokens.forEach((token) => {
          this.vocab.add(token);
          this.hamWordCounts.set(token, (this.hamWordCounts.get(token) || 0) + 1);
          this.totalHamWords++;
        });
      }
    });
  }

  // Add an email to dataset and re-train
  addEmail(subject: string, body: string, label: "spam" | "ham"): void {
    const newEmail: TrainingEmail = {
      id: Math.random().toString(36).substr(2, 9),
      subject,
      body,
      label,
      isUserAdded: true,
    };
    this.emails.push(newEmail);
    this.train();
  }

  // Remove a user-added or default email from dataset
  removeEmail(id: string): void {
    this.emails = this.emails.filter((email) => email.id !== id);
    this.train();
  }

  // Reset to default dataset
  resetDataset(): void {
    this.emails = [...INITIAL_DATASET];
    this.train();
  }

  // Get full word stats table sorted by spammy impact
  getWordStats(): WordStats[] {
    const stats: WordStats[] = [];
    const vocabSize = this.vocab.size;

    this.vocab.forEach((word) => {
      const spamCount = this.spamWordCounts.get(word) || 0;
      const hamCount = this.hamWordCounts.get(word) || 0;

      // P(Word | Spam) with Laplace smoothing
      const pSpam = (spamCount + this.alpha) / (this.totalSpamWords + this.alpha * vocabSize);
      // P(Word | Ham) with Laplace smoothing
      const pHam = (hamCount + this.alpha) / (this.totalHamWords + this.alpha * vocabSize);

      const ratio = pSpam / pHam;

      stats.push({
        word,
        spamCount,
        hamCount,
        pSpam,
        pHam,
        ratio,
      });
    });

    // Sort by ratio descending (most spammy first)
    return stats.sort((a, b) => b.ratio - a.ratio);
  }

  // Classify an email and return math logs
  classify(subject: string, body: string): ClassificationResult {
    const combinedText = `${subject} ${body}`;
    const tokens = tokenize(combinedText);
    const vocabSize = this.vocab.size;

    // Priors
    const totalEmails = this.emails.length;
    const priorSpam = totalEmails > 0 ? this.spamEmailsCount / totalEmails : 0.5;
    const priorHam = totalEmails > 0 ? this.hamEmailsCount / totalEmails : 0.5;

    // Start logs with priors
    // Use Math.max to prevent log(0) issues if prior is somehow 0
    let spamLogLikelihood = Math.log(Math.max(priorSpam, 0.001));
    let hamLogLikelihood = Math.log(Math.max(priorHam, 0.001));

    const matchedWords: ClassificationResult["matchedWords"] = [];

    // Filter to unique words to avoid counting duplicates in one text (standard Bernoulli model variant)
    // Or keep all words for Multinomial model. We'll use multinomial (all occurrences) but only display matched words
    tokens.forEach((word) => {
      const spamCount = this.spamWordCounts.get(word) || 0;
      const hamCount = this.hamWordCounts.get(word) || 0;

      // Laplace smoothing calculations
      const pSpam = (spamCount + this.alpha) / (this.totalSpamWords + this.alpha * vocabSize || 1);
      const pHam = (hamCount + this.alpha) / (this.totalHamWords + this.alpha * vocabSize || 1);

      spamLogLikelihood += Math.log(pSpam);
      hamLogLikelihood += Math.log(pHam);

      // Only record once for visual table match
      if (!matchedWords.some((w) => w.word === word)) {
        const weight = Math.log(pSpam / pHam);
        let impact: "spam" | "ham" | "neutral" = "neutral";
        if (weight > 0.1) impact = "spam";
        else if (weight < -0.1) impact = "ham";

        matchedWords.push({
          word,
          spamCount,
          hamCount,
          pSpam,
          pHam,
          impact,
          weight,
        });
      }
    });

    // Convert logs back to normalized probability using Log-Sum-Exp trick to avoid overflow/underflow
    const maxLog = Math.max(spamLogLikelihood, hamLogLikelihood);
    const expSpam = Math.exp(spamLogLikelihood - maxLog);
    const expHam = Math.exp(hamLogLikelihood - maxLog);
    const sumExp = expSpam + expHam;

    const spamProbability = sumExp > 0 ? expSpam / sumExp : 0.5;
    const hamProbability = sumExp > 0 ? expHam / sumExp : 0.5;

    const label = spamProbability >= 0.5 ? "spam" : "ham";

    // Sort matched words by weight descending (strongest spam indicators first)
    matchedWords.sort((a, b) => b.weight - a.weight);

    return {
      label,
      spamProbability,
      hamProbability,
      spamLogLikelihood,
      hamLogLikelihood,
      priorSpam,
      priorHam,
      matchedWords,
    };
  }
}

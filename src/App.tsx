import React, { useState, useMemo } from "react";
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Plus,
  RefreshCw,
  Search,
  FileText,
  BookOpen,
  Cpu,
  Sparkles,
  AlertTriangle,
  Info,
  ChevronRight,
  Mail,
  User,
  Hash,
  HelpCircle
} from "lucide-react";
import {
  NaiveBayesClassifier,
  INITIAL_DATASET,
  TrainingEmail,
} from "./naiveBayes";
import { EMAIL_TEMPLATES } from "./emailTemplates";

export default function App() {
  // Current active Sandbox email states
  const [subject, setSubject] = useState<string>(EMAIL_TEMPLATES[0].subject);
  const [body, setBody] = useState<string>(EMAIL_TEMPLATES[0].body);
  const [sender, setSender] = useState<string>(EMAIL_TEMPLATES[0].sender);
  const [headers, setHeaders] = useState<string>(EMAIL_TEMPLATES[0].headers);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(EMAIL_TEMPLATES[0].id);

  // Training dataset state - triggers automatic retraining of Naive Bayes via useMemo!
  const [trainingEmails, setTrainingEmails] = useState<TrainingEmail[]>(INITIAL_DATASET);
  
  // Scanned and Blocked counter stats
  const [scannedCount, setScannedCount] = useState<number>(12842);
  const [blockedCount, setBlockedCount] = useState<number>(891);
  const [userScansList, setUserScansList] = useState<{ subject: string; isSpam: boolean; time: string }[]>([]);

  // Navigation tabs for the dashboard (within a single structural layout view)
  const [activeTab, setActiveTab] = useState<"detector" | "dataset" | "vocabulary">("detector");

  // Vocabulary search filter
  const [vocabSearch, setVocabSearch] = useState<string>("");

  // Add custom training email state
  const [newTrainingSubject, setNewTrainingSubject] = useState<string>("");
  const [newTrainingBody, setNewTrainingBody] = useState<string>("");
  const [newTrainingLabel, setNewTrainingLabel] = useState<"spam" | "ham">("spam");
  const [trainingMessage, setTrainingMessage] = useState<{ text: string; isError: boolean } | null>(null);

  // Forensic Deep Scan (Gemini API) states
  const [isDeepScanning, setIsDeepScanning] = useState<boolean>(false);
  const [deepScanResult, setDeepScanResult] = useState<any | null>(null);
  const [deepScanError, setDeepScanError] = useState<string | null>(null);

  // Instantiate & retrain Naive Bayes model in real-time
  const classifier = useMemo(() => {
    return new NaiveBayesClassifier(trainingEmails);
  }, [trainingEmails]);

  // Execute classification report for the current sandbox email
  const classificationReport = useMemo(() => {
    return classifier.classify(subject, body);
  }, [classifier, subject, body]);

  // Recalculate word stats whenever the training set updates
  const wordStats = useMemo(() => {
    return classifier.getWordStats();
  }, [classifier]);

  // Filter word stats based on search query
  const filteredWordStats = useMemo(() => {
    if (!vocabSearch.trim()) return wordStats;
    return wordStats.filter((stat) =>
      stat.word.toLowerCase().includes(vocabSearch.toLowerCase())
    );
  }, [wordStats, vocabSearch]);

  // Handle template selection change
  const handleTemplateSelect = (templateId: string) => {
    const template = EMAIL_TEMPLATES.find((t) => t.id === templateId);
    if (template) {
      setSelectedTemplateId(templateId);
      setSubject(template.subject);
      setBody(template.body);
      setSender(template.sender);
      setHeaders(template.headers);
      setDeepScanResult(null);
      setDeepScanError(null);
    }
  };

  // Perform a sandbox classification and log stats
  const handleClassify = () => {
    setScannedCount((prev) => prev + 1);
    const isSpamResult = classificationReport.label === "spam";
    if (isSpamResult) {
      setBlockedCount((prev) => prev + 1);
    }

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setUserScansList((prev) => [
      { subject: subject || "(No Subject)", isSpam: isSpamResult, time: timeStr },
      ...prev.slice(0, 4)
    ]);
  };

  // Perform forensic deep scan with the Gemini backend API
  const handleForensicDeepScan = async () => {
    setIsDeepScanning(true);
    setDeepScanError(null);
    setDeepScanResult(null);

    try {
      const response = await fetch("/api/detect-spam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          body,
          headers,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to contact Deep Forensic Scanner backend.");
      }

      const result = await response.json();
      setDeepScanResult(result);
      
      // Increment stats as well
      setScannedCount((prev) => prev + 1);
      if (result.isSpam) {
        setBlockedCount((prev) => prev + 1);
      }
    } catch (err: any) {
      console.error(err);
      setDeepScanError(err.message || "An unexpected error occurred while running forensic scan.");
    } finally {
      setIsDeepScanning(false);
    }
  };

  // Handle adding custom email to training dataset
  const handleAddTrainingEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTrainingSubject.trim() && !newTrainingBody.trim()) {
      setTrainingMessage({ text: "Please enter a subject or body text to train.", isError: true });
      return;
    }

    classifier.addEmail(newTrainingSubject, newTrainingBody, newTrainingLabel);
    // Since state is tied to trainingEmails list, we update trainingEmails to trigger rebuild
    setTrainingEmails([...classifier.emails]);

    setNewTrainingSubject("");
    setNewTrainingBody("");
    setTrainingMessage({
      text: `Successfully added email to training set as [${newTrainingLabel.toUpperCase()}]! Classifier retrained.`,
      isError: false,
    });

    setTimeout(() => setTrainingMessage(null), 5000);
  };

  // Handle deleting email from training dataset
  const handleDeleteTrainingEmail = (id: string) => {
    classifier.removeEmail(id);
    setTrainingEmails([...classifier.emails]);
  };

  // Reset to default dataset
  const handleResetDataset = () => {
    classifier.resetDataset();
    setTrainingEmails([...classifier.emails]);
  };

  // Estimate model accuracy based on training set predictions (leave-one-out preview)
  const trainingAccuracy = useMemo(() => {
    let correct = 0;
    trainingEmails.forEach((email) => {
      // Create temporary classifier without this email to avoid overfitting estimation
      const tempEmails = trainingEmails.filter((e) => e.id !== email.id);
      const tempClassifier = new NaiveBayesClassifier(tempEmails);
      const pred = tempClassifier.classify(email.subject, email.body);
      if (pred.label === email.label) {
        correct++;
      }
    });
    return trainingEmails.length > 0 ? ((correct / trainingEmails.length) * 100).toFixed(1) : "100.0";
  }, [trainingEmails]);

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#2D2D2A] flex flex-col font-sans antialiased selection:bg-[#5A5A40]/10 selection:text-[#5A5A40]">
      
      {/* Header Panel */}
      <header className="bg-white border-b border-[#E0DED7] shadow-xs px-6 py-4 md:px-12 md:py-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#5A5A40] rounded-full flex items-center justify-center shadow-inner">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-[#4A4A38] font-serif-header">Vigilant.ai</h1>
              <span className="text-[10px] font-mono bg-[#E8E6DD] text-[#5A5A40] px-2 py-0.5 rounded-full font-bold">ML CORE</span>
            </div>
            <p className="text-xs text-[#8E8B7E]">Linguistic Spam and Deep Cyber Forensic Core</p>
          </div>
        </div>

        {/* Navigation Tabs aligned with style requirements */}
        <nav className="flex items-center gap-1 bg-[#F0EEE6] p-1 rounded-full self-start md:self-center">
          <button
            onClick={() => setActiveTab("detector")}
            className={`px-4 py-2 rounded-full text-xs font-semibold tracking-wider uppercase transition-all ${
              activeTab === "detector"
                ? "bg-[#5A5A40] text-white shadow-xs"
                : "text-[#8E8B7E] hover:text-[#2D2D2A]"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              Detector Sandbox
            </span>
          </button>
          <button
            onClick={() => setActiveTab("dataset")}
            className={`px-4 py-2 rounded-full text-xs font-semibold tracking-wider uppercase transition-all ${
              activeTab === "dataset"
                ? "bg-[#5A5A40] text-white shadow-xs"
                : "text-[#8E8B7E] hover:text-[#2D2D2A]"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              Model Trainer ({trainingEmails.length})
            </span>
          </button>
          <button
            onClick={() => setActiveTab("vocabulary")}
            className={`px-4 py-2 rounded-full text-xs font-semibold tracking-wider uppercase transition-all ${
              activeTab === "vocabulary"
                ? "bg-[#5A5A40] text-white shadow-xs"
                : "text-[#8E8B7E] hover:text-[#2D2D2A]"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5" />
              Vocabulary ({wordStats.length})
            </span>
          </button>
        </nav>

        {/* Service status indicator */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-[#5A5A40] px-3 py-1 bg-[#E8E6DD] rounded-full flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#8B8B6B] animate-pulse"></span>
            PROTECTION ACTIVE
          </span>
          <div className="w-8 h-8 rounded-full bg-[#D6D3C9] border border-[#E0DED7] flex items-center justify-center font-mono text-xs font-bold text-[#4A4A38]">
            S
          </div>
        </div>
      </header>

      {/* Main Core View Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-8 flex flex-col gap-6">
        
        {/* Top Statistics Block Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-[#E0DED7] shadow-xs flex flex-col justify-between">
            <div>
              <p className="text-[11px] text-[#8E8B7E] uppercase font-bold tracking-widest mb-1">Threat Level</p>
              <p className={`text-3xl font-light font-serif-header ${classificationReport.label === "spam" ? "text-[#A63A3A]" : "text-[#5A5A40]"}`}>
                {classificationReport.label === "spam" ? "Elevated" : "Low"}
              </p>
            </div>
            <div className="mt-3 h-1.5 w-full bg-[#F0EEE6] rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-500 ${classificationReport.label === "spam" ? "bg-[#A63A3A] w-3/4" : "bg-[#8B8B6B] w-1/4"}`}
              ></div>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-[#E0DED7] shadow-xs flex flex-col justify-between">
            <div>
              <p className="text-[11px] text-[#8E8B7E] uppercase font-bold tracking-widest mb-1">Total Scanned</p>
              <p className="text-3xl font-light font-serif-header text-[#2D2D2A]">
                {scannedCount.toLocaleString()}
              </p>
            </div>
            <p className="text-[10px] text-[#8E8B7E] mt-3">Emails run through classification core</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-[#E0DED7] shadow-xs flex flex-col justify-between">
            <div>
              <p className="text-[11px] text-[#8E8B7E] uppercase font-bold tracking-widest mb-1">Total Blocked</p>
              <p className="text-3xl font-light font-serif-header text-[#A67C52]">
                {blockedCount.toLocaleString()}
              </p>
            </div>
            <p className="text-[10px] text-[#8E8B7E] mt-3">Classified as spam or malicious phishing</p>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-[#E0DED7] shadow-xs flex flex-col justify-between">
            <div>
              <p className="text-[11px] text-[#8E8B7E] uppercase font-bold tracking-widest mb-1">Estimated Accuracy</p>
              <p className="text-3xl font-light font-serif-header text-[#5A5A40]">
                {trainingAccuracy}%
              </p>
            </div>
            <p className="text-[10px] text-[#8E8B7E] mt-3">Based on {trainingEmails.length} sample vectors</p>
          </div>
        </section>

        {/* Tab 1: Detector Sandbox */}
        {activeTab === "detector" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* Left Sandbox Editor Column (span 7) */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              
              {/* Template Selection Panel */}
              <div className="bg-white p-6 rounded-3xl border border-[#E0DED7] shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-[#4A4A38] uppercase tracking-wider flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#5A5A40]" />
                    Step 1: Choose or Write Email Vector
                  </h3>
                  <span className="text-xs text-[#8E8B7E]">Preset Scenarios</span>
                </div>
                
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {EMAIL_TEMPLATES.map((tpl) => {
                    const isSelected = selectedTemplateId === tpl.id;
                    let catColor = "bg-[#F0EEE6] text-[#2D2D2A]";
                    if (tpl.category === "phishing") catColor = "bg-[#FDEBEC] text-[#A63A3A]";
                    if (tpl.category === "scam") catColor = "bg-[#FFF4E5] text-[#A67C52]";
                    if (tpl.category === "safe") catColor = "bg-[#E8F5E9] text-[#2E7D32]";

                    return (
                      <button
                        key={tpl.id}
                        onClick={() => handleTemplateSelect(tpl.id)}
                        className={`p-3 rounded-xl border text-left transition-all text-xs flex flex-col justify-between h-24 group ${
                          isSelected
                            ? "border-[#5A5A40] bg-[#E8E6DD]/30 ring-2 ring-[#5A5A40]/10"
                            : "border-[#E0DED7] bg-[#FBFBFA] hover:bg-[#F9F8F4] hover:border-[#D6D3C9]"
                        }`}
                      >
                        <span className="font-semibold block truncate text-[#2D2D2A] group-hover:text-[#5A5A40] transition-colors">
                          {tpl.name}
                        </span>
                        <span className={`mt-2 self-start px-2 py-0.5 rounded-md text-[10px] font-bold ${catColor}`}>
                          {tpl.category.toUpperCase()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Email Content Sandbox Editor */}
              <div className="bg-white p-6 rounded-3xl border border-[#E0DED7] shadow-xs flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#8E8B7E] uppercase tracking-widest">Interactive Email Sandbox</span>
                  <button 
                    onClick={() => {
                      setSubject("");
                      setBody("");
                      setSender("");
                      setHeaders("");
                      setSelectedTemplateId("");
                      setDeepScanResult(null);
                      setDeepScanError(null);
                    }}
                    className="text-xs text-[#5A5A40] hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Clear Sandbox
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Sender Field */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-[#8E8B7E] uppercase tracking-wider flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-[#5A5A40]" /> Sender Email Address
                    </label>
                    <input
                      type="text"
                      value={sender}
                      onChange={(e) => {
                        setSender(e.target.value);
                        setSelectedTemplateId("");
                      }}
                      placeholder="e.g. support@paypal-secured.com"
                      className="w-full bg-[#FBFBFA] border border-[#E0DED7] rounded-xl px-3 py-2 text-sm text-[#2D2D2A] focus:outline-none focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40]"
                    />
                  </div>

                  {/* Subject Line Field */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-[#8E8B7E] uppercase tracking-wider flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5 text-[#5A5A40]" /> Subject Line
                    </label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => {
                        setSubject(e.target.value);
                        setSelectedTemplateId("");
                      }}
                      placeholder="e.g. Security alert: suspicious activity"
                      className="w-full bg-[#FBFBFA] border border-[#E0DED7] rounded-xl px-3 py-2 text-sm font-medium text-[#2D2D2A] focus:outline-none focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40]"
                    />
                  </div>
                </div>

                {/* Body Content Field */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-[#8E8B7E] uppercase tracking-wider flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-[#5A5A40]" /> Email Body Message
                  </label>
                  <textarea
                    rows={8}
                    value={body}
                    onChange={(e) => {
                      setBody(e.target.value);
                      setSelectedTemplateId("");
                    }}
                    placeholder="Type or paste the full content of the email here to test..."
                    className="w-full bg-[#FBFBFA] border border-[#E0DED7] rounded-xl p-4 text-sm text-[#2D2D2A] focus:outline-none focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40] font-mono leading-relaxed"
                  />
                </div>

                {/* Expandable Advanced SMTP Headers */}
                <details className="group border border-[#E0DED7] rounded-xl bg-[#FBFBFA] p-3">
                  <summary className="text-xs font-semibold text-[#5A5A40] uppercase tracking-wider cursor-pointer list-none flex items-center justify-between select-none">
                    <span className="flex items-center gap-2">
                      <Cpu className="w-3.5 h-3.5" />
                      Include SMTP Server Headers (Advanced Threat Scan)
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#8E8B7E] transition-transform group-open:rotate-90" />
                  </summary>
                  <div className="mt-3 pt-3 border-t border-[#E0DED7] flex flex-col gap-2">
                    <p className="text-[10px] text-[#8E8B7E] leading-relaxed">
                      Foreground network properties help detect SPF, DKIM, and DMARC spoofing failures when running the AI Forensic Scanner.
                    </p>
                    <textarea
                      rows={4}
                      value={headers}
                      onChange={(e) => setHeaders(e.target.value)}
                      placeholder="Return-Path: <spoofed@domain.com>&#10;SPF: Fail&#10;DKIM: Fail"
                      className="w-full bg-white border border-[#E0DED7] rounded-lg p-2.5 text-xs font-mono text-[#4A4A38] focus:outline-none focus:border-[#5A5A40]"
                    />
                  </div>
                </details>

                {/* Core Scanning Triggers */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                  <button
                    onClick={handleClassify}
                    className="w-full py-3 px-4 bg-[#5A5A40] hover:bg-[#4A4A38] text-white rounded-full text-sm font-semibold tracking-wide shadow-xs transition-all flex items-center justify-center gap-2"
                  >
                    <Cpu className="w-4 h-4" />
                    Classify (Naive Bayes ML)
                  </button>

                  <button
                    onClick={handleForensicDeepScan}
                    disabled={isDeepScanning}
                    className="w-full py-3 px-4 bg-white hover:bg-[#F9F8F4] text-[#5A5A40] border-2 border-[#5A5A40] rounded-full text-sm font-bold tracking-wide transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isDeepScanning ? (
                      <>
                        <span className="w-4 h-4 border-2 border-[#5A5A40] border-t-transparent rounded-full animate-spin"></span>
                        Scanning Forensic Records...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-[#A67C52]" />
                        Deep AI Forensic Scan
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Explainer Block: How Naive Bayes works */}
              <div className="bg-[#E8E6DD]/30 border border-[#E0DED7] rounded-3xl p-6 text-[#4A4A38]">
                <h4 className="text-sm font-serif-header font-semibold text-[#2D2D2A] mb-2 flex items-center gap-2">
                  <Info className="w-4.5 h-4.5 text-[#5A5A40]" />
                  Machine Learning Theory: Multinomial Naive Bayes
                </h4>
                <p className="text-xs leading-relaxed text-[#5A5A40] mb-3">
                  This application features a fully implemented local <strong>Multinomial Naive Bayes Classifier</strong> using 
                  probability matrices calculated live on your browser. It parses emails into tokens, calculates local vocabulary 
                  probabilities using Laplace Smoothing ($\alpha=1$), and processes posterior logarithmic outcomes:
                </p>
                <div className="bg-white/80 p-3 rounded-xl border border-[#E0DED7] font-mono text-[11px] text-[#2D2D2A] space-y-1 mb-3">
                  <div>P(Spam | Words) ∝ P(Spam) × ∏ P(Word_i | Spam)</div>
                  <div>P(Word | Spam) = (SpamCount(Word) + 1) / (TotalSpamWords + VocabularySize)</div>
                </div>
                <p className="text-xs leading-relaxed text-[#5A5A40]">
                  By adding and removing email vectors inside the <strong>Model Trainer</strong> tab, you can alter the probabilities live 
                  and see how Laplace smoothing maintains stable outcomes even for brand-new words.
                </p>
              </div>

            </div>

            {/* Right Results & Deep Scan Column (span 5) */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              
              {/* Local ML Classifier Verdict Widget */}
              <div className="bg-white p-6 rounded-3xl border border-[#E0DED7] shadow-xs">
                <p className="text-[10px] text-[#8E8B7E] uppercase font-bold tracking-widest mb-3">Local ML Verdict</p>
                
                <div className="flex items-center gap-4 mb-5">
                  <div className={`w-14 h-14 rounded-full flex items-center justify-center ${
                    classificationReport.label === "spam" ? "bg-[#FDEBEC] text-[#A63A3A]" : "bg-[#E8F5E9] text-[#2E7D32]"
                  }`}>
                    {classificationReport.label === "spam" ? (
                      <ShieldAlert className="w-8 h-8" />
                    ) : (
                      <ShieldCheck className="w-8 h-8" />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xl font-bold text-[#2D2D2A]">
                        {classificationReport.label === "spam" ? "Classified SPAM" : "Classified SAFE"}
                      </h3>
                      <span className="text-xs text-[#8E8B7E]">(Naive Bayes)</span>
                    </div>
                    <p className="text-xs text-[#8E8B7E] mt-0.5">
                      Relative Spam Probability: <span className="font-mono font-bold text-[#2D2D2A]">{(classificationReport.spamProbability * 100).toFixed(4)}%</span>
                    </p>
                  </div>
                </div>

                {/* Log Likelihood breakout bar */}
                <div className="space-y-3 pt-3 border-t border-[#F0EEE6]">
                  <div>
                    <div className="flex justify-between text-xs font-mono mb-1">
                      <span className="text-[#8E8B7E]">Spam Likelihood Log:</span>
                      <span className="font-bold text-[#A63A3A]">{classificationReport.spamLogLikelihood.toFixed(2)}</span>
                    </div>
                    <div className="h-2 w-full bg-[#F0EEE6] rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-[#A63A3A] rounded-full"
                        style={{ width: `${Math.min(100, Math.max(5, (1 - Math.abs(classificationReport.spamLogLikelihood) / 100) * 100))}%` }}
                      ></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-mono mb-1">
                      <span className="text-[#8E8B7E]">Ham (Safe) Likelihood Log:</span>
                      <span className="font-bold text-[#2E7D32]">{classificationReport.hamLogLikelihood.toFixed(2)}</span>
                    </div>
                    <div className="h-2 w-full bg-[#F0EEE6] rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-[#2E7D32] rounded-full"
                        style={{ width: `${Math.min(100, Math.max(5, (1 - Math.abs(classificationReport.hamLogLikelihood) / 100) * 100))}%` }}
                      ></div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 p-3 bg-[#FBFBFA] rounded-xl border border-[#E0DED7] text-xs leading-relaxed text-[#5A5A40] flex items-start gap-2">
                  <HelpCircle className="w-4.5 h-4.5 text-[#8E8B7E] shrink-0 mt-0.5" />
                  <span>
                    The model calculates P(Spam) prior as <strong className="text-[#2D2D2A]">{(classificationReport.priorSpam * 100).toFixed(1)}%</strong> and P(Ham) prior as <strong className="text-[#2D2D2A]">{(classificationReport.priorHam * 100).toFixed(1)}%</strong>.
                  </span>
                </div>
              </div>

              {/* Keyword Probability Pull Details */}
              <div className="bg-white p-6 rounded-3xl border border-[#E0DED7] shadow-xs">
                <h4 className="text-xs font-bold text-[#8E8B7E] uppercase tracking-widest mb-3">Linguistic Word Breakdown</h4>
                
                {classificationReport.matchedWords.length === 0 ? (
                  <p className="text-xs text-[#8E8B7E] italic py-4 text-center">
                    No vocabulary words matched. Type some common words in the Sandbox to see their mathematical weights.
                  </p>
                ) : (
                  <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1">
                    <p className="text-[10px] text-[#8E8B7E] leading-tight">
                      Below are tokens extracted from your email that matched the learned vocabulary, ordered by log ratios:
                    </p>
                    {classificationReport.matchedWords.slice(0, 8).map((match, i) => (
                      <div key={i} className="flex flex-col gap-1 border-b border-[#F0EEE6] pb-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-mono font-bold bg-[#E8E6DD]/30 px-2 py-0.5 rounded text-[#2D2D2A]">
                            "{match.word}"
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            match.impact === "spam" ? "bg-[#FDEBEC] text-[#A63A3A]" : match.impact === "ham" ? "bg-[#E8F5E9] text-[#2E7D32]" : "bg-[#F0EEE6] text-[#8E8B7E]"
                          }`}>
                            {match.impact === "spam" ? "Spam Pull" : match.impact === "ham" ? "Safe Pull" : "Neutral"}
                          </span>
                        </div>
                        <div className="flex justify-between text-[10px] text-[#8E8B7E] font-mono mt-1">
                          <span>P(word|Spam): {match.pSpam.toFixed(4)}</span>
                          <span>P(word|Ham): {match.pHam.toFixed(4)}</span>
                          <span className="font-semibold text-[#2D2D2A]">Weight: {match.weight > 0 ? "+" : ""}{match.weight.toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                    {classificationReport.matchedWords.length > 8 && (
                      <p className="text-[11px] text-[#8E8B7E] text-center italic mt-1">
                        + {classificationReport.matchedWords.length - 8} more matching tokens analyzed.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Gemini deep scan report details */}
              <div className="bg-[#5A5A40] text-white p-6 rounded-3xl shadow-md">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#E8E6DD]" />
                    <h3 className="text-sm font-semibold tracking-wider uppercase font-serif-header">AI Cyber Forensic Lab</h3>
                  </div>
                  <span className="text-[10px] font-mono uppercase bg-white/10 px-2.5 py-0.5 rounded-full text-white/90">
                    Gemini 3.5 Active
                  </span>
                </div>

                {!deepScanResult && !isDeepScanning && !deepScanError && (
                  <div className="text-center py-6">
                    <p className="text-xs opacity-85 leading-relaxed mb-4">
                      Trigger a deep security forensic scan using Gemini's advanced contextual modeling to extract linguistic urgencies, social engineering anchors, and potential header spoofing metrics.
                    </p>
                    <button
                      onClick={handleForensicDeepScan}
                      className="px-5 py-2.5 bg-white text-[#5A5A40] hover:bg-[#F9F8F4] transition-all rounded-full text-xs font-semibold tracking-wider uppercase shadow-sm"
                    >
                      Run Deep Scan Now
                    </button>
                  </div>
                )}

                {isDeepScanning && (
                  <div className="flex flex-col items-center justify-center py-10 gap-3">
                    <span className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin"></span>
                    <p className="text-xs font-mono animate-pulse text-white/80">Executing linguistic cyber forensic queries...</p>
                  </div>
                )}

                {deepScanError && (
                  <div className="bg-red-900/30 border border-red-500/30 p-4 rounded-2xl text-xs space-y-2">
                    <div className="flex items-center gap-2 text-red-300 font-bold">
                      <AlertTriangle className="w-4 h-4" />
                      Scanner Failure
                    </div>
                    <p className="opacity-90">{deepScanError}</p>
                    <button
                      onClick={handleForensicDeepScan}
                      className="mt-2 text-[11px] underline text-red-200 hover:text-white"
                    >
                      Retry scanning
                    </button>
                  </div>
                )}

                {deepScanResult && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center border-b border-white/10 pb-3">
                      <div>
                        <p className="text-[10px] opacity-60 uppercase font-bold tracking-widest">Threat Assessment</p>
                        <p className="text-lg font-bold font-serif-header text-white leading-tight">
                          {deepScanResult.category}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] opacity-60 uppercase font-bold tracking-widest">Confidence</p>
                        <p className="text-2xl font-mono font-bold text-white leading-none">
                          {deepScanResult.confidence}%
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="text-sm font-serif-italic text-white/90 mb-1">Forensic Analysis</p>
                      <p className="text-xs leading-relaxed opacity-90">{deepScanResult.summary}</p>
                    </div>

                    {/* Threat Indicators */}
                    {deepScanResult.signals && deepScanResult.signals.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <p className="text-[10px] opacity-65 uppercase font-bold tracking-widest">Threat Indicators Found:</p>
                        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                          {deepScanResult.signals.map((sig: any, index: number) => (
                            <div key={index} className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs">
                              <div className="flex justify-between items-center mb-1">
                                <span className="font-bold text-white flex items-center gap-1.5">
                                  <AlertTriangle className={`w-3.5 h-3.5 ${
                                    sig.severity === "high" ? "text-red-400" : sig.severity === "medium" ? "text-amber-400" : "text-blue-300"
                                  }`} />
                                  {sig.title}
                                </span>
                                <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-full ${
                                  sig.severity === "high" ? "bg-red-500/20 text-red-300" : sig.severity === "medium" ? "bg-amber-500/20 text-amber-300" : "bg-blue-500/20 text-blue-200"
                                }`}>
                                  {sig.severity}
                                </span>
                              </div>
                              <p className="opacity-80 leading-relaxed text-[11px]">{sig.explanation}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Safety Guidelines */}
                    {deepScanResult.safeRecommendations && deepScanResult.safeRecommendations.length > 0 && (
                      <div className="pt-3 border-t border-white/10">
                        <p className="text-[10px] opacity-65 uppercase font-bold tracking-widest mb-1.5">Recommended Actions:</p>
                        <ul className="text-xs space-y-1.5 opacity-90">
                          {deepScanResult.safeRecommendations.map((rec: string, index: number) => (
                            <li key={index} className="flex items-start gap-1.5 leading-relaxed">
                              <span className="text-emerald-300 font-bold mt-0.5">•</span>
                              <span>{rec}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="pt-1.5 text-center">
                      <button
                        onClick={() => {
                          setDeepScanResult(null);
                        }}
                        className="text-[11px] text-white/70 hover:text-white underline"
                      >
                        Scan another vector
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Scan Session History log */}
              <div className="bg-white p-6 rounded-3xl border border-[#E0DED7] shadow-xs">
                <h4 className="text-xs font-bold text-[#8E8B7E] uppercase tracking-widest mb-3">Live Intercept Session Logs</h4>
                
                {userScansList.length === 0 ? (
                  <p className="text-xs text-[#8E8B7E] italic py-3 text-center">
                    Scan some emails in the Sandbox to populate logs.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {userScansList.map((log, index) => (
                      <div key={index} className="flex justify-between items-center text-xs p-2 rounded-lg bg-[#FBFBFA] border border-[#F0EEE6]">
                        <div className="truncate max-w-[180px]">
                          <span className="font-mono text-[10px] text-[#8E8B7E] mr-1.5">[{log.time}]</span>
                          <span className="font-semibold text-[#2D2D2A]">{log.subject}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          log.isSpam ? "bg-[#FDEBEC] text-[#A63A3A]" : "bg-[#E8F5E9] text-[#2E7D32]"
                        }`}>
                          {log.isSpam ? "Spam" : "Safe"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>

          </div>
        )}

        {/* Tab 2: Model Trainer */}
        {activeTab === "dataset" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* Left Column: List training emails (span 7) */}
            <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-[#E0DED7] shadow-xs flex flex-col gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#F0EEE6] pb-4">
                <div>
                  <h2 className="text-2xl font-light text-[#2D2D2A] font-serif-header" style={{ fontStyle: "italic" }}>
                    Machine Learning Vectors
                  </h2>
                  <p className="text-xs text-[#8E8B7E]">
                    These labeled emails form the corpus the Naive Bayes algorithm uses to compute word probabilities.
                  </p>
                </div>
                <button
                  onClick={handleResetDataset}
                  className="px-4 py-2 bg-[#E8E6DD] text-[#5A5A40] hover:bg-[#D6D3C9] transition-all rounded-full text-xs font-semibold uppercase tracking-wider self-start flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Restore Defaults
                </button>
              </div>

              {/* Dataset listing */}
              <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                {trainingEmails.map((email) => (
                  <div
                    key={email.id}
                    className="p-5 rounded-2xl bg-[#FBFBFA] border border-[#E0DED7] hover:border-[#8E8B7E] transition-all flex flex-col gap-3 group relative"
                  >
                    <div className="flex justify-between items-center">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase ${
                        email.label === "spam" ? "bg-[#FDEBEC] text-[#A63A3A]" : "bg-[#E8F5E9] text-[#2E7D32]"
                      }`}>
                        {email.label.toUpperCase()}
                      </span>
                      
                      <div className="flex items-center gap-2">
                        {email.isUserAdded && (
                          <span className="text-[9px] bg-amber-100 text-[#A67C52] px-2 py-0.5 rounded-full font-bold">
                            USER VECTOR
                          </span>
                        )}
                        <button
                          onClick={() => handleDeleteTrainingEmail(email.id)}
                          className="text-[#8E8B7E] hover:text-[#A63A3A] transition-colors p-1 rounded-md"
                          title="Delete vector and retrain"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-sm font-semibold text-[#2D2D2A]">
                        {email.subject || "(No Subject)"}
                      </h4>
                      <p className="text-xs text-[#5A5A40] mt-1 line-clamp-3 leading-relaxed font-mono whitespace-pre-wrap bg-white p-2.5 rounded-lg border border-[#F0EEE6]">
                        {email.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Add Custom Training Email (span 5) */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              
              <div className="bg-white p-6 rounded-3xl border border-[#E0DED7] shadow-xs">
                <h3 className="text-lg font-light text-[#2D2D2A] font-serif-header mb-4" style={{ fontStyle: "italic" }}>
                  Add Training Vector
                </h3>
                
                <p className="text-xs text-[#8E8B7E] leading-relaxed mb-4">
                  Add a brand new spam or safe email to retrain the algorithm. Watch how the likelihood ratios and Sandbox detection change instantly!
                </p>

                <form onSubmit={handleAddTrainingEmail} className="space-y-4">
                  
                  {/* Select Label */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold text-[#8E8B7E] uppercase tracking-wider">
                      Vector Classification (Label)
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setNewTrainingLabel("spam")}
                        className={`py-2 px-4 rounded-xl text-xs font-semibold border-2 transition-all flex items-center justify-center gap-1.5 ${
                          newTrainingLabel === "spam"
                            ? "bg-[#FDEBEC] text-[#A63A3A] border-[#A63A3A]"
                            : "bg-[#FBFBFA] text-[#8E8B7E] border-[#E0DED7] hover:border-[#D6D3C9]"
                        }`}
                      >
                        <ShieldAlert className="w-4.5 h-4.5" />
                        SPAM
                      </button>

                      <button
                        type="button"
                        onClick={() => setNewTrainingLabel("ham")}
                        className={`py-2 px-4 rounded-xl text-xs font-semibold border-2 transition-all flex items-center justify-center gap-1.5 ${
                          newTrainingLabel === "ham"
                            ? "bg-[#E8F5E9] text-[#2E7D32] border-[#2E7D32]"
                            : "bg-[#FBFBFA] text-[#8E8B7E] border-[#E0DED7] hover:border-[#D6D3C9]"
                        }`}
                      >
                        <ShieldCheck className="w-4.5 h-4.5" />
                        HAM (SAFE)
                      </button>
                    </div>
                  </div>

                  {/* Subject */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-[#8E8B7E] uppercase tracking-wider">
                      Subject Line
                    </label>
                    <input
                      type="text"
                      required
                      value={newTrainingSubject}
                      onChange={(e) => setNewTrainingSubject(e.target.value)}
                      placeholder="e.g. Claim your free luxury cruise award"
                      className="w-full bg-[#FBFBFA] border border-[#E0DED7] rounded-xl px-3 py-2 text-sm text-[#2D2D2A] focus:outline-none focus:border-[#5A5A40]"
                    />
                  </div>

                  {/* Body Text */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-[#8E8B7E] uppercase tracking-wider">
                      Email Body Content
                    </label>
                    <textarea
                      rows={6}
                      required
                      value={newTrainingBody}
                      onChange={(e) => setNewTrainingBody(e.target.value)}
                      placeholder="Paste standard spam text or friendly safe email words to retrain..."
                      className="w-full bg-[#FBFBFA] border border-[#E0DED7] rounded-xl p-3 text-sm text-[#2D2D2A] focus:outline-none focus:border-[#5A5A40] font-mono"
                    />
                  </div>

                  {/* Submission outcome message */}
                  {trainingMessage && (
                    <div className={`p-3.5 rounded-xl text-xs flex items-start gap-2 ${
                      trainingMessage.isError ? "bg-red-50 text-[#A63A3A] border border-[#A63A3A]/20" : "bg-emerald-50 text-[#2E7D32] border border-emerald-500/20"
                    }`}>
                      <Info className="w-4.5 h-4.5 shrink-0" />
                      <span>{trainingMessage.text}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-3 px-4 bg-[#5A5A40] hover:bg-[#4A4A38] text-white rounded-full text-sm font-semibold tracking-wide transition-all flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    Inject & Retrain Model
                  </button>

                </form>
              </div>

              {/* Training Corpus Stat Summary */}
              <div className="bg-[#5A5A40] text-white p-6 rounded-3xl">
                <p className="text-[10px] opacity-65 uppercase font-bold tracking-widest mb-3">Model Distribution Insights</p>
                
                <div className="space-y-4">
                  <div className="flex justify-between items-center text-sm border-b border-white/10 pb-2">
                    <span className="opacity-80">Total Vectors:</span>
                    <span className="font-mono font-bold">{trainingEmails.length}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm border-b border-white/10 pb-2">
                    <span className="opacity-80">Spam Category Vectors:</span>
                    <span className="font-mono font-bold">{trainingEmails.filter(e => e.label === "spam").length}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm border-b border-white/10 pb-2">
                    <span className="opacity-80">Ham Category Vectors:</span>
                    <span className="font-mono font-bold">{trainingEmails.filter(e => e.label === "ham").length}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="opacity-80">Vocabulary Size:</span>
                    <span className="font-mono font-bold">{wordStats.length} words</span>
                  </div>
                </div>
              </div>

            </div>

          </div>
        )}

        {/* Tab 3: Vocabulary Explorer */}
        {activeTab === "vocabulary" && (
          <div className="bg-white p-6 rounded-3xl border border-[#E0DED7] shadow-xs flex flex-col gap-6">
            
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#F0EEE6] pb-4">
              <div>
                <h2 className="text-2xl font-light text-[#2D2D2A] font-serif-header" style={{ fontStyle: "italic" }}>
                  Mathematical Probability Vocab Matrix
                </h2>
                <p className="text-xs text-[#8E8B7E]">
                  Browse learned words, active occurrences count in both classes, and computed likelihood ratios.
                </p>
              </div>

              {/* Vocabulary Search bar */}
              <div className="relative max-w-sm w-full">
                <Search className="w-4 h-4 absolute left-3 top-3.5 text-[#8E8B7E]" />
                <input
                  type="text"
                  value={vocabSearch}
                  onChange={(e) => setVocabSearch(e.target.value)}
                  placeholder="Search learned tokens..."
                  className="w-full bg-[#FBFBFA] border border-[#E0DED7] rounded-full pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#5A5A40] focus:ring-1 focus:ring-[#5A5A40]"
                />
              </div>
            </div>

            {/* Vocab Data Table */}
            {filteredWordStats.length === 0 ? (
              <div className="text-center py-12 text-[#8E8B7E]">
                No words matched your search criteria. Try another keyword.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[#E0DED7]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FBFBFA] border-b border-[#E0DED7]">
                      <th className="px-6 py-4 text-[10px] font-bold text-[#8E8B7E] uppercase tracking-widest">Word Token</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-[#8E8B7E] uppercase tracking-widest text-center">Spam Count</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-[#8E8B7E] uppercase tracking-widest text-center">Ham Count</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-[#8E8B7E] uppercase tracking-widest text-center">P(Word | Spam)</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-[#8E8B7E] uppercase tracking-widest text-center">P(Word | Ham)</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-[#8E8B7E] uppercase tracking-widest text-right">Spam/Ham Ratio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EEE6] text-xs font-mono">
                    {filteredWordStats.slice(0, 50).map((stat) => {
                      const isSpamHeavy = stat.ratio > 1.5;
                      const isHamHeavy = stat.ratio < 0.6;

                      return (
                        <tr key={stat.word} className="hover:bg-[#F9F8F4] transition-colors">
                          <td className="px-6 py-3.5 font-bold text-[#2D2D2A]">
                            "{stat.word}"
                          </td>
                          <td className="px-6 py-3.5 text-center text-[#A63A3A] font-bold bg-[#FDEBEC]/20">
                            {stat.spamCount}
                          </td>
                          <td className="px-6 py-3.5 text-center text-[#2E7D32] font-bold bg-[#E8F5E9]/20">
                            {stat.hamCount}
                          </td>
                          <td className="px-6 py-3.5 text-center text-[#5A5A40]">
                            {stat.pSpam.toFixed(5)}
                          </td>
                          <td className="px-6 py-3.5 text-center text-[#5A5A40]">
                            {stat.pHam.toFixed(5)}
                          </td>
                          <td className="px-6 py-3.5 text-right font-bold">
                            <span className={`px-2 py-1 rounded-md ${
                              isSpamHeavy ? "bg-[#FDEBEC] text-[#A63A3A]" : isHamHeavy ? "bg-[#E8F5E9] text-[#2E7D32]" : "bg-[#F0EEE6] text-[#8E8B7E]"
                            }`}>
                              {stat.ratio.toFixed(2)}x
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {filteredWordStats.length > 50 && (
                  <div className="bg-[#FBFBFA] p-4 text-center border-t border-[#E0DED7] text-xs text-[#8E8B7E]">
                    Showing top 50 learned word vectors. Type a query in search bar above to filter.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

      </main>

      {/* Footer copyright segment */}
      <footer className="mt-auto border-t border-[#E0DED7] bg-[#F0EEE6]/50 px-6 py-6 md:px-12 text-center flex flex-col md:flex-row md:justify-between items-center gap-2 text-xs text-[#8E8B7E]">
        <p>© 2026 Vigilant.ai ML Forensics. All rights reserved.</p>
        <p className="font-mono">Log likelihoods parsed dynamically with Laplace (α=1) smoothing.</p>
      </footer>

    </div>
  );
}

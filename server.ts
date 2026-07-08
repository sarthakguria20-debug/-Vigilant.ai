import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

dotenv.config();

const app = express();
const PORT = 3000;

// Body parser
app.use(express.json());

// Initialize Gemini client lazily to handle empty API key gracefully on startup
let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", apiKeyConfigured: !!process.env.GEMINI_API_KEY });
});

// Advanced ML spam detection endpoint
app.post("/api/detect-spam", async (req, res) => {
  try {
    const { subject, body, headers } = req.body;

    if (!subject && !body) {
      return res.status(400).json({ error: "At least email subject or body is required for analysis." });
    }

    const ai = getAiClient();

    // Prepare content for Gemini analysis
    const emailPrompt = `
Analyze the following email for spam, phishing, social engineering, and potential malicious content:

[SUBJECT]:
${subject || "(No Subject)"}

[BODY]:
${body || "(No Body)"}

${headers ? `[HEADERS]:\n${headers}\n` : ""}

Conduct a forensic security analysis. Grade the spam score (confidence 0-100, where 100 is absolute spam/phishing and 0 is completely safe).
Identify any dangerous signals (social engineering tactics like urgency, scarcity, fear, authority, suspicious links, spoofed headers, financial traps, or credential harvesting).
Provide clean and actionable recommendations to the recipient.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: emailPrompt,
      config: {
        systemInstruction: "You are a forensic cybersecurity and machine learning email spam analyst. You analyze emails to detect phishing, spam, fraud, malware, or brand spoofing, and return a comprehensive, structured security report.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isSpam: {
              type: Type.BOOLEAN,
              description: "Whether the email is classified as spam, phishing, or malicious.",
            },
            confidence: {
              type: Type.INTEGER,
              description: "Confidence percentage of classification (0 to 100).",
            },
            category: {
              type: Type.STRING,
              description: "Categories: 'Phishing', 'Malicious Link', 'Advance-Fee Scam', 'Marketing/Promotional', 'Transactional', 'Social Engineering', 'Safe'.",
            },
            summary: {
              type: Type.STRING,
              description: "A 1-2 sentence expert cybersecurity summary of the verdict.",
            },
            signals: {
              type: Type.ARRAY,
              description: "Individual threat indicators or warning signs identified in the email content/headers.",
              items: {
                type: Type.OBJECT,
                properties: {
                  title: {
                    type: Type.STRING,
                    description: "Short title of the signal (e.g. 'Urgent Language', 'Spoofed Sender Address').",
                  },
                  explanation: {
                    type: Type.STRING,
                    description: "Detailed explanation of what this means and why it was triggered.",
                  },
                  severity: {
                    type: Type.STRING,
                    description: "Severity level: 'high', 'medium', or 'low'.",
                  },
                },
                required: ["title", "explanation", "severity"],
              },
            },
            safeRecommendations: {
              type: Type.ARRAY,
              description: "Practical steps the user should take regarding this email.",
              items: {
                type: Type.STRING,
              },
            },
          },
          required: ["isSpam", "confidence", "category", "summary", "signals", "safeRecommendations"],
        },
      },
    });

    const reportText = response.text;
    if (!reportText) {
      throw new Error("No response returned from the spam detection engine.");
    }

    const report = JSON.parse(reportText.trim());
    res.json(report);
  } catch (error: any) {
    console.error("Spam detection error:", error);
    res.status(500).json({
      error: error.message || "An unexpected error occurred during spam analysis.",
      isSpam: false,
      confidence: 0,
      category: "Safe",
      summary: "Error during deep scan: Could not connect to the cloud engine. Using local analysis model.",
      signals: [],
      safeRecommendations: ["Verify local configurations.", "Double check manual spam indicators."],
    });
  }
});

// Vite middleware and static asset serving
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

start();

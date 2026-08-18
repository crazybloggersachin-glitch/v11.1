import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import { GoogleGenAI } from "@google/genai";

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
app.use(express.static('./'));

app.use(cors());
app.use(express.json({ limit: "1mb" }));

if (!process.env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is missing");
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// System Instruction
const SYSTEM_INSTRUCTION = `You are Poonam AI. The user is called Boss and your name is Poonam.
Be helpful and conversational. Understand Hindi, English, Urdu and Punjabi.
Reply in the language the user uses. Use recent conversation context when useful.`;

app.get("/health", (req, res) => res.json({ ok: true, service: "Poonam AI V11.0" }));

app.post("/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body || {};
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "message required" });
    }

    const contents = [
      ...history.slice(-30).map((x) => ({
        role: x.who === "user" ? "user" : "model",
        parts: [{ text: String(x.text || "").slice(0, 6000) }],
      })),
      { role: "user", parts: [{ text: message.slice(0, 12000) }] },
    ];

    const result = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: { systemInstruction: SYSTEM_INSTRUCTION },
      contents,
    });

    res.json({ reply: result.text || "Boss, अभी जवाब नहीं मिला।" });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "AI request failed" });
  }
});

app.post("/chat/file", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "file required" });

    const part = {
      inlineData: {
        mimeType: req.file.mimetype,
        data: req.file.buffer.toString("base64"),
      },
    };

    const userMsg = req.body.message || "इस फाइल को देखकर मदद करो।";

    const result = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: { systemInstruction: SYSTEM_INSTRUCTION },
      contents: [
        {
          role: "user",
          parts: [part, { text: userMsg }],
        },
      ],
    });

    res.json({ reply: result.text || "Boss, फाइल देखने के बाद भी जवाब नहीं बन पाया।" });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "File AI request failed" });
  }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
                                           

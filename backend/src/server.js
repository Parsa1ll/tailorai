import cors from "cors"
import dotenv from "dotenv"
import express from "express"
import multer from "multer"
import { GoogleGenAI } from "@google/genai"

dotenv.config()

const app = express()
const port = process.env.PORT || 4000
const corsOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || corsOrigins.includes(origin)) {
        callback(null, true)
        return
      }
      callback(new Error("Not allowed by CORS"))
    },
    credentials: true,
  }),
)
app.use(express.json({ limit: "1mb" }))

app.get("/health", (req, res) => {
  res.json({ status: "ok" })
})

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
})

const suitPrompts = {
  "classic-navy": "classic navy single-breasted suit with notch lapel, white shirt, subtle texture",
  "midnight-tux": "midnight black tuxedo with satin peak lapel, crisp shirt, black bow tie",
  "summer-linen": "light sand linen suit, relaxed drape, open collar shirt, summer styling",
  "double-breasted": "double-breasted charcoal suit, strong shoulders, wide peak lapels",
  "charcoal-pinstripe": "charcoal pinstripe suit, classic banker style, white shirt, red tie",
  "burgundy-velvet": "burgundy velvet smoking jacket, luxurious evening wear, silk lapels",
  "light-gray-wedding": "light gray wedding suit, modern slim fit, ivory shirt, no tie",
  "tan-casual": "tan casual blazer with dark chinos, smart casual, white shirt, no tie",
}

const getGemini = () => {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set")
  }
  return new GoogleGenAI({ apiKey })
}

const stripJsonFence = (value) =>
  value.replace(/```json\n?/gi, "").replace(/```/g, "").trim()

app.use((req, res, next) => {
  if (req.path.startsWith("/api/")) {
    console.log(`${req.method} ${req.path}`)
  }
  next()
})

app.post("/api/measurements", upload.single("photo"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Photo is required." })
    }

    const { height, unit } = req.body
    if (!height) {
      return res.status(400).json({ error: "Height is required." })
    }

    const prompt = `You are a master tailor. Extract body measurements from the provided photo.\n\nUser height: ${height}${unit || "cm"}.\n\nReturn JSON only with these keys and values in centimeters: chest, waist, hips, shoulderWidth, sleeveLength, inseam, outseam, neck, bicep, thigh, notes. Use null when a value cannot be estimated. Do not include any commentary or extra text.`

    const imageBase64 = req.file.buffer.toString("base64")

    const client = getGemini()
    const response = await client.models.generateContent({
      model: process.env.GEMINI_TEXT_MODEL || "gemini-2.0-flash-exp",
      contents: [
        {
          parts: [
            {
              text: prompt,
            },
            {
              inlineData: {
                data: imageBase64,
                mimeType: req.file.mimetype,
              },
            },
          ],
        },
      ],
    })

    const rawText = response.candidates?.[0]?.content?.parts?.[0]?.text || ""

    let measurements = null
    try {
      measurements = JSON.parse(stripJsonFence(rawText))
    } catch (error) {
      measurements = null
    }

    return res.json({ measurements, raw: rawText })
  } catch (error) {
    console.error("Measurement error:", error)
    return res.status(500).json({
      error: error instanceof Error ? error.message : "Measurement extraction failed.",
    })
  }
})

app.post("/api/try-on", upload.single("photo"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Photo is required." })
    }

    const suitId = req.body.suitId || "classic-navy"
    const suitPrompt = suitPrompts[suitId] || suitPrompts["classic-navy"]

    const prompt = `Keep the exact same background, lighting, and environment from the reference photo. Only change the clothing: dress the person in a ${suitPrompt}. Maintain the same pose, facial expression, body proportions, and setting. The background must remain identical to the original image.`

    const imageBase64 = req.file.buffer.toString("base64")

    const client = getGemini()
    const response = await client.models.generateContent({
      model: process.env.GEMINI_IMAGE_MODEL || "gemini-2.0-flash-exp",
      contents: [
        {
          parts: [
            {
              text: prompt,
            },
            {
              inlineData: {
                data: imageBase64,
                mimeType: req.file.mimetype,
              },
            },
          ],
        },
      ],
    })

    const imagePart = response.candidates?.[0]?.content?.parts?.find(
      (part) => part.inlineData
    )

    if (imagePart?.inlineData?.data) {
      return res.json({
        imageBase64: imagePart.inlineData.data,
        mimeType: imagePart.inlineData.mimeType || "image/png",
      })
    }

    const textPart = response.candidates?.[0]?.content?.parts?.find(
      (part) => part.text
    )
    return res.json({ message: textPart?.text || "No image was generated." })
  } catch (error) {
    console.error("Try-on error:", error)
    return res.status(500).json({
      error: error instanceof Error ? error.message : "Suit generation failed.",
    })
  }
})

app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: "Server error." })
})

app.listen(port, () => {
  console.log(`TailorAI backend listening on port ${port}`)
})

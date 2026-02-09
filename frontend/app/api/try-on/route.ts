import { NextRequest, NextResponse } from "next/server"
import { GoogleGenAI } from "@google/genai"
import { readFileSync, existsSync } from "fs"
import { join } from "path"

export const dynamic = "force-dynamic"
const MAX_PHOTO_SIZE = 10 * 1024 * 1024 // 10MB

type Product = {
  _id: string
  name?: string
  type?: string
  productUrl: string
  imageUrl: string
  color?: string
}

/** Normalize to a MIME type Gemini accepts (image/jpeg, image/png, image/webp). */
function normalizeMimeType(mime: string, buf: Buffer): string {
  const normalized = mime.toLowerCase().split(";")[0].trim()
  if (["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(normalized)) {
    return normalized === "image/jpg" ? "image/jpeg" : normalized
  }
  // Infer from magic bytes if content-type was missing or unsupported
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e) return "image/png"
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg"
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46) return "image/webp"
  return "image/jpeg"
}

/**
 * Download product image from URL and convert to base64 for Gemini.
 * Returns { data, mimeType } or null if download fails or URL is empty.
 */
async function fetchImageAsBase64(url: string): Promise<{ data: string; mimeType: string } | null> {
  const trimmed = (url || "").trim()
  if (!trimmed || !trimmed.startsWith("http")) return null
  try {
    const res = await fetch(trimmed, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; TailorAI/1.0)",
        Accept: "image/*",
      },
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) return null
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length === 0) return null
    const contentType = res.headers.get("content-type") || ""
    const mimeType = normalizeMimeType(contentType, buf)
    return { data: buf.toString("base64"), mimeType }
  } catch {
    return null
  }
}

/**
 * Get product image as base64 from either a URL or a local path in the repo.
 * Local paths: /images/products/foo.jpg → read from frontend/public/images/products/foo.jpg
 */
async function getProductImageAsBase64(imageUrl: string): Promise<{ data: string; mimeType: string } | null> {
  const trimmed = (imageUrl || "").trim()
  if (!trimmed) return null
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    try {
      const safePath = join(process.cwd(), "public", trimmed.replace(/^\//, ""))
      if (!safePath.startsWith(join(process.cwd(), "public"))) return null
      if (!existsSync(safePath)) return null
      const buf = readFileSync(safePath)
      if (buf.length === 0) return null
      const ext = trimmed.split(".").pop()?.toLowerCase() || ""
      const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg"
      return { data: buf.toString("base64"), mimeType: normalizeMimeType(mime, buf) }
    } catch {
      return null
    }
  }
  return fetchImageAsBase64(trimmed)
}

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 })
    }

    const formData = await request.formData()
    const productJson = formData.get("product") as string | null
    const photo = formData.get("photo") as File | null
    const heightStr = formData.get("height") as string | null

    if (!productJson || !photo || !heightStr) {
      return NextResponse.json(
        { error: "Missing product, photo, or height" },
        { status: 400 }
      )
    }

    const heightCm = parseFloat(heightStr)
    if (Number.isNaN(heightCm) || heightCm < 100 || heightCm > 250) {
      return NextResponse.json(
        { error: "Height must be a number between 100 and 250 (cm)" },
        { status: 400 }
      )
    }

    let product: Product
    try {
      product = JSON.parse(productJson) as Product
    } catch {
      return NextResponse.json({ error: "Invalid product JSON" }, { status: 400 })
    }

    const imageUrl = product.imageUrl ?? (product as { imageLink?: string }).imageLink
    const productUrl = product.productUrl ?? (product as { productLink?: string }).productLink
    if (!productUrl) {
      return NextResponse.json(
        { error: "Product must have productUrl" },
        { status: 400 }
      )
    }

    if (photo.size > MAX_PHOTO_SIZE) {
      return NextResponse.json(
        { error: "Photo must be under 10MB" },
        { status: 400 }
      )
    }

    const photoBuf = Buffer.from(await photo.arrayBuffer())
    const photoBase64 = photoBuf.toString("base64")
    const photoMime = normalizeMimeType(photo.type || "image/jpeg", photoBuf)

    const ai = new GoogleGenAI({ apiKey })

    // 1) Measurements + size recommendation from user photo + height
    const measurementPrompt = `You are a tailoring assistant. The user has provided a full-body photo and their height.

Height: ${heightCm} cm.

Analyze the photo and use the height as scale to estimate body measurements in centimeters. The photo is a full-body shot so proportions can be inferred.

Respond with ONLY a valid JSON object (no markdown, no code block) with these exact keys:
- shoulderWidthCm (number, approximate shoulder width in cm)
- chestCm (number, chest circumference)
- waistCm (number, waist circumference)
- sleeveLengthCm (number, from shoulder to wrist)
- recommendedSize (string: one of "XS", "S", "M", "L", "XL", "XXL" based on typical suit sizing and the measurements you inferred)

Example: {"shoulderWidthCm":44,"chestCm":96,"waistCm":82,"sleeveLengthCm":62,"recommendedSize":"M"}`

    const measurementParts = [
      { text: measurementPrompt },
      {
        inlineData: {
          data: photoBase64,
          mimeType: photoMime,
        },
      },
    ]

    let measurements: Record<string, unknown> = {}
    let recommendedSize = "M"

    const measureRes = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: [{ role: "user", parts: measurementParts }],
    })

    const measureText =
      measureRes.candidates?.[0]?.content?.parts?.find((p) => "text" in p && p.text)?.text?.trim() || ""
    const jsonMatch = measureText.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      try {
        measurements = JSON.parse(jsonMatch[0]) as Record<string, unknown>
        if (typeof measurements.recommendedSize === "string") {
          recommendedSize = measurements.recommendedSize
        }
      } catch {
        // keep defaults
      }
    }

    // Try-on image: Gemini image-gen often echoes the input photo instead of a real composite, so we
    // don't return it for now. Size recommendation and measurements are reliable; use those + Buy link.
    // When you have a dedicated virtual try-on API (e.g. Replicate, TryOn API), wire it here.

    return NextResponse.json({
      tryOnImageBase64: undefined,
      recommendedSize,
      measurements,
      productLink: productUrl,
      productName: product.name || product.type || "Product",
    })
  } catch (e) {
    console.error("Try-on API error:", e)
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Try-on failed" },
      { status: 500 }
    )
  }
}

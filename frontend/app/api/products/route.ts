import { NextRequest, NextResponse } from "next/server"
import { getDb } from "@/lib/db"

export const dynamic = "force-dynamic"

export type Product = {
  _id: string
  name: string
  type: string
  color?: string
  imageUrl: string
  productUrl: string
}

function serializeProduct(p: { _id: unknown; [k: string]: unknown }) {
  return { ...p, _id: String(p._id) }
}

/** Demo products when MongoDB is unreachable (e.g. DNS/network issues). */
const DEMO_PRODUCTS: Product[] = [
  { _id: "demo-1", name: "Classic Navy Suit", type: "suit", color: "navy", imageUrl: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=400", productUrl: "https://example.com/suits/navy" },
  { _id: "demo-2", name: "Shawl Burgundy Tonal Tuxedo", type: "tuxedo", color: "burgundy", imageUrl: "https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=400", productUrl: "https://example.com/tuxedos/burgundy" },
  { _id: "demo-3", name: "Black Formal Suit", type: "suit", color: "black", imageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400", productUrl: "https://example.com/suits/black" },
]

export async function GET() {
  try {
    const database = await getDb()
    const collection = database.collection("items")
    const products = await collection.find({}).limit(100).toArray()
    return NextResponse.json(products.map(serializeProduct))
  } catch (e) {
    console.error("Products API error:", e)
    const message = e instanceof Error ? e.message : "Failed to fetch products"
    // When MongoDB is unreachable (e.g. ENOTFOUND, ECONNREFUSED), return demo products so the app still works
    return NextResponse.json(DEMO_PRODUCTS, {
      status: 200,
      headers: { "X-Products-Source": "demo" },
    })
  }
}

/** Add a single item. Body: { name, type, productUrl, imageUrl?, color? } */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, type, productUrl, imageUrl, color } = body
    if (!name || !type || !productUrl) {
      return NextResponse.json(
        { error: "name, type, and productUrl are required" },
        { status: 400 }
      )
    }
    const doc = {
      name: String(name).trim(),
      type: String(type).trim(),
      productUrl: String(productUrl).trim(),
      imageUrl: imageUrl != null ? String(imageUrl).trim() : "",
      ...(color != null && { color: String(color).trim() }),
    }
    const database = await getDb()
    const collection = database.collection("items")
    const result = await collection.insertOne(doc)
    return NextResponse.json(serializeProduct({ ...doc, _id: result.insertedId }), { status: 201 })
  } catch (e) {
    console.error("Products POST error:", e)
    return NextResponse.json(
      { error: "Failed to add product" },
      { status: 500 }
    )
  }
}

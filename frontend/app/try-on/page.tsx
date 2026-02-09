"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Header } from "@/components/header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ArrowLeft, Camera, Loader2, ExternalLink, Shirt } from "lucide-react"

type Product = {
  _id: string
  name: string
  type: string
  color?: string
  imageUrl: string
  productUrl: string
}

type TryOnResult = {
  tryOnImageBase64?: string
  recommendedSize: string
  measurements: Record<string, unknown>
  productLink: string
  productName: string
}

export default function TryOnPage() {
  const searchParams = useSearchParams()
  const productIdParam = useMemo(() => searchParams.get("productId"), [searchParams])
  const [products, setProducts] = useState<Product[]>([])
  const [loadingProducts, setLoadingProducts] = useState(true)
  const [productsError, setProductsError] = useState<string | null>(null)
  const [usingDemoProducts, setUsingDemoProducts] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [heightCm, setHeightCm] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<TryOnResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setProductsError(null)
    setUsingDemoProducts(false)
    fetch("/api/products")
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        const isDemo = res.headers.get("X-Products-Source") === "demo"
        if (!res.ok) {
          setProductsError(data.error || `Request failed (${res.status}). Restart the app and check MongoDB Atlas IP allowlist.`)
          return { list: [] as Product[], isDemo: false }
        }
        return { list: Array.isArray(data) ? data : [], isDemo }
      })
      .then(({ list, isDemo }) => {
        setProducts(list)
        setUsingDemoProducts(isDemo)
        if (productIdParam && list.length > 0) {
          const pre = list.find((p: Product) => p._id === productIdParam)
          if (pre) setSelectedProduct(pre)
        }
      })
      .catch((err) => {
        setProductsError(err?.message || "Could not load products. Is the app running? Check MongoDB connection.")
      })
      .finally(() => setLoadingProducts(false))
  }, [productIdParam])

  const onPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (e.g. JPG, PNG).")
      return
    }
    setError(null)
    setPhotoFile(file)
    const url = URL.createObjectURL(file)
    setPhotoPreview(url)
    return () => URL.revokeObjectURL(url)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProduct || !photoFile || !heightCm.trim()) {
      setError("Please select a product, upload a full-body photo, and enter your height.")
      return
    }
    const h = parseFloat(heightCm)
    if (Number.isNaN(h) || h < 100 || h > 250) {
      setError("Height must be between 100 and 250 cm.")
      return
    }
    setError(null)
    setResult(null)
    setSubmitting(true)
    try {
      const form = new FormData()
      form.append("product", JSON.stringify(selectedProduct))
      form.append("photo", photoFile)
      form.append("height", heightCm)
      const res = await fetch("/api/try-on", { method: "POST", body: form })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Try-on failed")
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-background">
      <Header />
      <div className="pt-28 pb-16 px-6 max-w-5xl mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-8"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>

        <h1 className="font-serif text-3xl md:text-4xl text-foreground mb-2">
          AI Tailoring
        </h1>
        <p className="text-muted-foreground mb-10">
          Select a garment, add a full-body photo and your height. We&apos;ll recommend your size and show a try-on.
        </p>

        {result ? (
          <Card className="mb-10">
            <CardHeader>
              <CardTitle>Your result</CardTitle>
              <CardDescription>
                Recommended size: <strong>{result.recommendedSize}</strong>
                {Object.keys(result.measurements).length > 0 && (
                  <span className="block mt-2 text-xs">
                    Measurements (cm):{" "}
                    {JSON.stringify(result.measurements)}
                  </span>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {result.tryOnImageBase64 && (
                <div className="relative aspect-[3/4] max-w-sm rounded-lg overflow-hidden bg-muted">
                  <img
                    src={`data:image/png;base64,${result.tryOnImageBase64}`}
                    alt="Try-on"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              {!result.tryOnImageBase64 && (
                <p className="text-sm text-muted-foreground">
                  Try-on preview wasn’t generated this time. Your size recommendation above is still based on your photo and height — you’re good to use the Buy link.
                </p>
              )}
              <Button asChild className="gap-2">
                <a href={result.productLink} target="_blank" rel="noopener noreferrer">
                  Buy — {result.productName} <ExternalLink className="w-4 h-4" />
                </a>
              </Button>
            </CardContent>
            <CardFooter>
              <Button variant="outline" onClick={() => { setResult(null); setError(null); }}>
                Try another
              </Button>
            </CardFooter>
          </Card>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-10">
            {/* Product selection */}
            <section>
              <Label className="text-base font-medium mb-4 block">1. Choose a product</Label>
              {usingDemoProducts && (
                <p className="mb-3 text-sm text-amber-600 dark:text-amber-500">
                  Showing demo products (MongoDB unavailable on this network). Try-on and size recommendation still work.
                </p>
              )}
              {loadingProducts ? (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading products…
                </div>
              ) : productsError ? (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm">
                  <p className="font-medium text-destructive">Could not load products</p>
                  <p className="mt-1 text-muted-foreground">{productsError}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    In MongoDB Atlas: use database <code>silhouette</code>, collection <code>items</code>. In Network Access, add your IP or 0.0.0.0/0 for dev. Restart the app after changing .env.local.
                  </p>
                </div>
              ) : products.length === 0 ? (
                <p className="text-muted-foreground">
                  No items in the database yet. Add documents to the{" "}
                  <code className="bg-muted px-1 rounded">items</code> collection in the{" "}
                  <code className="bg-muted px-1 rounded">silhouette</code> database (with{" "}
                  <code className="bg-muted px-1 rounded">name</code>,{" "}
                  <code className="bg-muted px-1 rounded">type</code>,{" "}
                  <code className="bg-muted px-1 rounded">productUrl</code>,{" "}
                  <code className="bg-muted px-1 rounded">imageUrl</code>,{" "}
                  <code className="bg-muted px-1 rounded">color</code>).
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {products.map((p) => (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() => setSelectedProduct(p)}
                      className={`rounded-xl border-2 overflow-hidden text-left transition-all ${
                        selectedProduct?._id === p._id
                          ? "border-primary ring-2 ring-primary/20"
                          : "border-border hover:border-primary/50"
                      }`}
                    >
                      <div className="aspect-[3/4] relative bg-muted">
                        <img
                          src={p.imageUrl || "/images/suits.jpg"}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-2">
                        <p className="text-xs font-medium truncate">
                          {p.name}
                        </p>
                        {(p.type || p.color) && (
                          <p className="text-xs text-muted-foreground truncate">
                            {[p.type, p.color].filter(Boolean).join(" · ")}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Photo upload */}
            <section>
              <Label className="text-base font-medium mb-4 block">
                2. Full-body photo (required for measurements)
              </Label>
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={onPhotoChange}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="gap-2"
                >
                  <Camera className="w-4 h-4" /> {photoFile ? "Change photo" : "Upload photo"}
                </Button>
                {photoPreview && (
                  <div className="relative w-32 aspect-[3/4] rounded-lg overflow-hidden bg-muted border">
                    <img
                      src={photoPreview}
                      alt="Preview"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Height */}
            <section>
              <Label htmlFor="height" className="text-base font-medium mb-4 block">
                3. Your height (cm)
              </Label>
              <Input
                id="height"
                type="number"
                min={100}
                max={250}
                step={1}
                placeholder="e.g. 175"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="max-w-[10rem]"
              />
            </section>

            {error && (
              <p className="text-destructive text-sm">{error}</p>
            )}

            <Button
              type="submit"
              disabled={submitting || !selectedProduct || !photoFile || !heightCm.trim()}
              className="gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Analyzing…
                </>
              ) : (
                <>
                  <Shirt className="w-4 h-4" /> Get size & try-on
                </>
              )}
            </Button>
          </form>
        )}
      </div>
    </main>
  )
}

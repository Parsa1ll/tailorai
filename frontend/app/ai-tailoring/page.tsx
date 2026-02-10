"use client"

import type { ChangeEvent } from "react"
import { useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const suitOptions = [
  {
    id: "classic-navy",
    name: "Classic Navy",
    description: "Sharp, timeless single-breasted.",
  },
  {
    id: "midnight-tux",
    name: "Midnight Tux",
    description: "Formal with satin peak lapel.",
  },
  {
    id: "summer-linen",
    name: "Summer Linen",
    description: "Lightweight, relaxed drape.",
  },
  {
    id: "double-breasted",
    name: "Double Breasted",
    description: "Bold structure, wide lapels.",
  },
  {
    id: "charcoal-pinstripe",
    name: "Charcoal Pinstripe",
    description: "Classic banker style.",
  },
  {
    id: "burgundy-velvet",
    name: "Burgundy Velvet",
    description: "Luxurious evening wear.",
  },
  {
    id: "light-gray-wedding",
    name: "Light Gray",
    description: "Modern wedding suit.",
  },
  {
    id: "tan-casual",
    name: "Tan Casual",
    description: "Smart casual blazer.",
  },
]

const maxPhotoBytes = 8 * 1024 * 1024
const heightRanges = {
  cm: { min: 120, max: 230 },
  in: { min: 48, max: 90 },
}

export default function AiTailoringPage() {
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000"
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [heightValue, setHeightValue] = useState("")
  const [heightUnit, setHeightUnit] = useState("cm")
  const [selectedSuit, setSelectedSuit] = useState(suitOptions[0].id)
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null)
  const [measurementResult, setMeasurementResult] = useState<string | null>(null)
  const [tryOnImage, setTryOnImage] = useState<string | null>(null)
  const [tryOnMessage, setTryOnMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [heightError, setHeightError] = useState<string | null>(null)
  const [isMeasuring, setIsMeasuring] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreviewUrl(null)
      return
    }

    const objectUrl = URL.createObjectURL(photoFile)
    setPhotoPreviewUrl(objectUrl)

    return () => URL.revokeObjectURL(objectUrl)
  }, [photoFile])

  const resetErrors = () => setErrorMessage(null)

  const validateHeight = (value: string, unit: string) => {
    if (!value) return "Height is required."
    const numericValue = Number(value)
    if (Number.isNaN(numericValue)) return "Enter a valid number."
    const range = heightRanges[unit as keyof typeof heightRanges]
    if (!range) return "Select a valid unit."
    if (numericValue < range.min || numericValue > range.max) {
      return `Height must be between ${range.min} and ${range.max} ${unit}.`
    }
    return null
  }

  const handlePhotoChange = (event: ChangeEvent<HTMLInputElement>) => {
    resetErrors()
    const file = event.target.files?.[0] ?? null
    if (!file) {
      setPhotoFile(null)
      setPhotoError("Photo is required.")
      return
    }

    if (!file.type.startsWith("image/")) {
      setPhotoFile(null)
      setPhotoError("Upload a valid image file.")
      return
    }

    if (file.size > maxPhotoBytes) {
      setPhotoFile(null)
      setPhotoError("Image must be smaller than 8MB.")
      return
    }

    setPhotoError(null)
    setPhotoFile(file)
  }

  const handleHeightChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value
    setHeightValue(nextValue)
    setHeightError(validateHeight(nextValue, heightUnit))
  }

  const handleUnitChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const nextUnit = event.target.value
    setHeightUnit(nextUnit)
    setHeightError(validateHeight(heightValue, nextUnit))
  }

  const canMeasure = Boolean(photoFile) && !photoError && !heightError && Boolean(heightValue)
  const canGenerate = Boolean(photoFile) && !photoError

  const handleMeasure = async () => {
    resetErrors()
    setMeasurementResult(null)

    const heightValidation = validateHeight(heightValue, heightUnit)
    setHeightError(heightValidation)

    if (!photoFile || heightValidation) {
      setErrorMessage("Add a valid photo and height to continue.")
      return
    }

    setIsMeasuring(true)
    try {
      const formData = new FormData()
      formData.append("photo", photoFile)
      formData.append("height", heightValue)
      formData.append("unit", heightUnit)

      console.log("Sending request to:", `${apiBaseUrl}/api/measurements`)
      const response = await fetch(`${apiBaseUrl}/api/measurements`, {
        method: "POST",
        body: formData,
      })

      console.log("Response status:", response.status)
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`)
      }

      const data = await response.json()
      const payload = data.measurements ?? data.raw ?? data
      setMeasurementResult(JSON.stringify(payload, null, 2))
    } catch (error) {
      const message = error instanceof Error ? error.message : "Measurement failed."
      console.error("Measurement error:", message)
      setErrorMessage(message)
    } finally {
      setIsMeasuring(false)
    }
  }

  const handleTryOn = async () => {
    resetErrors()
    setTryOnImage(null)
    setTryOnMessage(null)

    if (!photoFile) {
      setErrorMessage("Add a valid photo before generating the suit preview.")
      return
    }

    setIsGenerating(true)
    try {
      const formData = new FormData()
      formData.append("photo", photoFile)
      formData.append("suitId", selectedSuit)

      console.log("Sending request to:", `${apiBaseUrl}/api/try-on`)
      const response = await fetch(`${apiBaseUrl}/api/try-on`, {
        method: "POST",
        body: formData,
      })

      console.log("Response status:", response.status)
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`)
      }

      const data = await response.json()
      if (data.imageBase64) {
        const mimeType = data.mimeType ?? "image/png"
        setTryOnImage(`data:${mimeType};base64,${data.imageBase64}`)
      } else if (data.message) {
        setTryOnMessage(data.message)
      } else {
        setTryOnMessage("No image was returned.")
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Suit generation failed."
      console.error("Try-on error:", message)
      setErrorMessage(message)
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-background via-muted/30 to-background text-foreground p-6">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-serif text-4xl lg:text-5xl bg-gradient-to-r from-foreground to-foreground/60 bg-clip-text text-transparent">AI Tailoring Studio</h1>
            <p className="text-sm text-muted-foreground mt-2">Upload your photo, get precise measurements, and preview different suit styles</p>
          </div>
          <Button variant="ghost" size="sm" className="rounded-full border border-border hover:bg-accent" asChild>
            <Link href="/">← Back</Link>
          </Button>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr_1.3fr] gap-6 h-[calc(100vh-14rem)]">
          {/* Left Column - Upload & Controls */}
          <div className="space-y-4 flex flex-col">
            <div className="rounded-3xl border border-border/60 bg-gradient-to-br from-card to-card/50 p-5 shadow-lg backdrop-blur-xl">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">1</div>
                <h2 className="font-serif text-lg">Upload Photo</h2>
              </div>
              <Input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className={`text-xs file:rounded-full file:border file:border-border/60 file:bg-background file:px-4 file:py-1.5 file:text-xs file:font-medium file:cursor-pointer hover:file:bg-accent transition-all ${
                  photoError ? "border-destructive/60 bg-destructive/5" : "border-border/60"
                }`}
              />
              {photoError ? (
                <p className="mt-2 text-xs text-destructive font-medium">{photoError}</p>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">PNG or JPG · Max 8MB</p>
              )}

              <div className="mt-4 flex items-center gap-2">
                <Input
                  type="number"
                  min="120"
                  max="230"
                  step="1"
                  placeholder="Height"
                  value={heightValue}
                  onChange={handleHeightChange}
                  className={`text-sm ${heightError ? "border-destructive/60 bg-destructive/5" : ""}`}
                />
                <select
                  value={heightUnit}
                  onChange={handleUnitChange}
                  className={`h-9 rounded-lg border bg-background px-3 text-sm font-medium transition-colors hover:bg-accent cursor-pointer ${
                    heightError ? "border-destructive/60" : "border-border/60"
                  }`}
                >
                  <option value="cm">cm</option>
                  <option value="in">in</option>
                </select>
              </div>
              {heightError ? (
                <p className="mt-2 text-xs text-destructive font-medium">{heightError}</p>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  Range: {heightRanges[heightUnit as keyof typeof heightRanges].min}–
                  {heightRanges[heightUnit as keyof typeof heightRanges].max} {heightUnit}
                </p>
              )}

              <Button
                size="sm"
                className="w-full mt-4 rounded-full shadow-md hover:shadow-lg transition-all"
                onClick={handleMeasure}
                disabled={isMeasuring || !canMeasure}
              >
                {isMeasuring ? "Analyzing..." : "Extract Measurements"}
              </Button>
            </div>

            {/* Suit Selection */}
            <div className="rounded-3xl border border-border/60 bg-gradient-to-br from-card to-card/50 p-5 shadow-lg backdrop-blur-xl flex-1 overflow-y-auto">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">2</div>
                <h2 className="font-serif text-lg">Select Style</h2>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {suitOptions.map((suit) => {
                  const isSelected = selectedSuit === suit.id
                  return (
                    <button
                      key={suit.id}
                      type="button"
                      onClick={() => setSelectedSuit(suit.id)}
                      className={`rounded-xl border px-3 py-3 text-left transition-all ${
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground shadow-md scale-105"
                          : "border-border/60 bg-background/60 text-foreground hover:border-primary/50 hover:bg-accent/50 hover:scale-102"
                      }`}
                    >
                      <p className="font-semibold text-xs">{suit.name}</p>
                      <p className={`mt-1 text-xs leading-relaxed ${isSelected ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                        {suit.description}
                      </p>
                    </button>
                  )
                })}
              </div>

              <Button
                size="sm"
                className="w-full mt-4 rounded-full shadow-md hover:shadow-lg transition-all"
                onClick={handleTryOn}
                disabled={isGenerating || !canGenerate}
              >
                {isGenerating ? "Generating..." : "Generate Preview"}
              </Button>
            </div>

            {errorMessage && (
              <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-xs text-destructive font-medium backdrop-blur-xl">
                {errorMessage}
              </div>
            )}
          </div>

          {/* Middle Column - Photo & Measurements */}
          <div className="space-y-4 flex flex-col">
            <div className="rounded-3xl border border-border/60 bg-gradient-to-br from-card to-card/50 p-5 shadow-lg backdrop-blur-xl flex-1 flex flex-col">
              <h2 className="font-serif text-xl mb-4">Your Photo</h2>
              {photoPreviewUrl ? (
                <div className="flex-1 overflow-hidden rounded-2xl border border-border/40 bg-gradient-to-br from-muted/30 to-background shadow-inner">
                  <img src={photoPreviewUrl} alt="Uploaded" className="h-full w-full object-contain p-2" />
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/50 bg-gradient-to-br from-muted/20 to-background text-sm text-muted-foreground">
                  <svg className="w-12 h-12 mb-3 text-muted-foreground/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p>Upload a photo to begin</p>
                </div>
              )}
            </div>

            {measurementResult && (
              <div className="rounded-3xl border border-border/60 bg-gradient-to-br from-primary/5 to-accent/5 p-5 shadow-lg backdrop-blur-xl">
                <h2 className="font-serif text-xl mb-3 flex items-center gap-2">
                  <svg className="w-5 h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  Measurements
                </h2>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  {(() => {
                    try {
                      const data = JSON.parse(measurementResult)
                      return Object.entries(data)
                        .filter(([key]) => key !== "notes")
                        .map(([key, value]) => (
                          <div key={key} className="flex justify-between py-2 border-b border-border/30 last:border-0">
                            <span className="capitalize text-muted-foreground font-medium">{key.replace(/([A-Z])/g, " $1").trim()}</span>
                            <span className="font-semibold text-foreground">{value ? `${value} cm` : "—"}</span>
                          </div>
                        ))
                    } catch {
                      return <pre className="col-span-2 text-xs overflow-auto p-3 bg-muted/30 rounded-lg">{measurementResult}</pre>
                    }
                  })()}
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Try-On Result */}
          <div className="rounded-3xl border border-border/60 bg-gradient-to-br from-card to-card/50 p-5 shadow-lg backdrop-blur-xl flex flex-col">
            <h2 className="font-serif text-xl mb-4">Suit Preview</h2>
            {tryOnImage ? (
              <div className="flex-1 overflow-hidden rounded-2xl border border-border/40 bg-gradient-to-br from-muted/30 to-background shadow-inner flex items-center justify-center">
                <img src={tryOnImage} alt="Suit preview" className="max-h-full max-w-full object-contain p-2" />
              </div>
            ) : tryOnMessage ? (
              <div className="flex-1 flex items-center justify-center rounded-2xl border-2 border-dashed border-border/50 bg-gradient-to-br from-muted/20 to-background text-sm text-muted-foreground p-6 text-center">
                {tryOnMessage}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border/50 bg-gradient-to-br from-muted/20 to-background text-sm text-muted-foreground">
                <svg className="w-12 h-12 mb-3 text-muted-foreground/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                </svg>
                <p>Select a suit and generate preview</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}

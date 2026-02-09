"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowRight, Sparkles } from "lucide-react"
import { ScrollBlurText } from "@/components/scroll-blur-text"

type Product = {
  _id: string
  name: string
  type: string
  color?: string
  imageUrl: string
  productUrl: string
}

const fallbackProducts = [
  {
    name: "Classic Suits",
    description: "Timeless elegance for the modern gentleman. Impeccably tailored from the finest Italian fabrics.",
    image: "/images/suits.jpg",
    tag: "Business",
  },
  {
    name: "Tuxedos",
    description: "Make every black-tie event unforgettable. Formal wear crafted to perfection for life's finest moments.",
    image: "/images/toxedo.png",
    tag: "Formal",
  },
  {
    name: "Bespoke",
    description: "Your vision, our craftsmanship. Fully custom suits designed and fitted exclusively for you.",
    image: "/images/bespoke.png",
    tag: "Custom",
  },
]

export function ProductSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/products")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setProducts(Array.isArray(data) ? data : []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("animate-fade-up")
          }
        })
      },
      { threshold: 0.1 },
    )

    const elements = sectionRef.current?.querySelectorAll(".reveal")
    elements?.forEach((el) => observer.observe(el))

    return () => observer.disconnect()
  }, [])

  const showApiProducts = !loading && products.length > 0
  const items = showApiProducts
    ? products.map((p) => ({
        name: p.name,
        description: "",
        image: p.imageUrl || "/images/suits.jpg",
        tag: p.type || "",
        productUrl: p.productUrl,
        _id: p._id,
      }))
    : fallbackProducts.map((p) => ({ ...p, _id: "", productUrl: "" }))

  return (
    <section ref={sectionRef} id="produits" className="py-24 lg:py-32 bg-muted/30">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="text-center mb-16 lg:mb-20">
          <p className="reveal opacity-0 text-sm uppercase tracking-[0.2em] text-secondary font-medium mb-4">
            Our Collections
          </p>
          <ScrollBlurText
            text="Tailored for distinction"
            className="font-serif text-3xl text-foreground text-balance mb-6 md:text-7xl font-light"
          />
          <p className="reveal opacity-0 animation-delay-400 text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Each garment is the result of generations of expertise, combining master craftsmanship with the finest materials.
          </p>
        </div>

        <div className="flex gap-6 overflow-x-auto snap-x snap-mandatory scrollbar-hide lg:grid lg:grid-cols-3 lg:gap-8 lg:overflow-visible -mx-6 px-6 lg:mx-0">
          {items.map((product, index) => (
            <div
              key={product._id || product.name}
              className={`reveal opacity-0 ${index === 1 ? "animation-delay-200" : index === 2 ? "animation-delay-400" : ""} group min-w-[85vw] md:min-w-[70vw] lg:min-w-0 snap-center`}
            >
              <div className="bg-card rounded-3xl overflow-hidden border border-border/50 shadow-lg shadow-primary/5 hover:shadow-xl hover:shadow-primary/10 transition-all duration-500">
                <div className="relative aspect-[4/5] overflow-hidden bg-muted z-10">
                  <img
                    src={product.image || "/placeholder.svg"}
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <span className="absolute top-4 left-4 bg-background/90 backdrop-blur-sm text-foreground text-xs font-medium px-3 py-1.5 rounded-full z-10">
                    {product.tag || "Product"}
                  </span>
                </div>
                <div className="p-6 lg:p-8">
                  <h3 className="font-serif text-foreground mb-3 text-3xl font-normal">{product.name}</h3>
                  {product.description && (
                    <p className="text-muted-foreground leading-relaxed mb-6">{product.description}</p>
                  )}
                  <div className="flex flex-wrap gap-3">
                    {showApiProducts && product._id && (
                      <Link href={`/try-on?productId=${encodeURIComponent(product._id)}`}>
                        <Button
                          variant="default"
                          size="sm"
                          className="gap-2 rounded-full"
                        >
                          <Sparkles className="w-4 h-4" /> Try with AI
                        </Button>
                      </Link>
                    )}
                    {(product as { productUrl?: string }).productUrl ? (
                      <Button variant="ghost" className="p-0 h-auto group/btn" asChild>
                        <a href={(product as { productUrl: string }).productUrl} target="_blank" rel="noopener noreferrer">
                          Buy <ArrowRight className="ml-2 w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                        </a>
                      </Button>
                    ) : (
                      <Button variant="ghost" className="text-primary hover:text-primary hover:bg-primary/10 p-0 h-auto group/btn">
                        Discover
                        <ArrowRight className="ml-2 w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

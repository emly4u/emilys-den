import { ImageOff, Images, Sparkles } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { SiteHeader } from "@/components/site-header"
import { GalleryGrid } from "@/components/gallery-grid"
import { SortToggle } from "@/components/sort-toggle"
import { AdsterraBanner } from "@/components/adsterra-banner"
import { AdsterraNative } from "@/components/adsterra-native"
import { JsonLd } from "@/components/json-ld"
import { VisitPing } from "@/components/visit-ping"
import { getImageCount, getImages } from "@/lib/queries"
import { CHARACTER_NAME, CHARACTER_SCHEMA, HANDLE, HOME_DESCRIPTION, HOME_TITLE, SITE_NAME, SITE_URL, X_HANDLE, X_URL } from "@/lib/site"
import { getDriveImageUrl, getGalleryHref, getGalleryPage, GRID_IMAGE_WIDTH, IMAGES_PAGE_SIZE, isImageSort } from "@/lib/images"

// Serves "/" and its ?sort/?page variants through the rewrites in next.config.mjs, so
// each variant is cached by the CDN. A sync that imports images refreshes them early.
export const revalidate = 86400

type GalleryPageProps = { params: Promise<{ sort: string; page: string }> }

// Render on first visit, never at build time.
export function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: GalleryPageProps): Promise<Metadata> {
  const { sort, page: pageParam } = await params
  if (!isImageSort(sort)) notFound()
  const page = getGalleryPage(pageParam)
  return {
    title: `${HOME_TITLE}${page > 1 ? ` · Page ${page}` : ""}`,
    description: HOME_DESCRIPTION,
    alternates: { canonical: getGalleryHref(page, sort) },
  }
}

export default async function GalleryPage({ params }: GalleryPageProps) {
  const { sort, page: pageParam } = await params
  if (!isImageSort(sort)) notFound()
  const page = getGalleryPage(pageParam)
  const offset = (page - 1) * IMAGES_PAGE_SIZE
  const [{ images, hasMore }, total] = await Promise.all([getImages(sort, { offset }), getImageCount()])
  const heroImage = images[0]

  return (
    <div className="min-h-screen">
      <VisitPing />
      <JsonLd data={{ "@type": "WebSite", name: SITE_NAME, alternateName: [CHARACTER_NAME, HANDLE, "emly4u"], url: SITE_URL, description: HOME_DESCRIPTION, about: CHARACTER_SCHEMA }} />
      <SiteHeader />
      <div className="flex items-start justify-center gap-4 px-2 md:px-4">
        <aside className="hidden xl:flex flex-col gap-4 pt-14 sticky top-4 self-start shrink-0">
          <AdsterraBanner adKey="c56cee194a4d1b24830b09af20d13091" width={160} height={600} />
        </aside>

        <main className="min-w-0 flex-1 max-w-7xl pb-16 pt-8 md:pb-24 md:pt-14">
          <section className="relative overflow-hidden rounded-[2rem] border border-border/70 bg-card px-6 py-6 shadow-sm md:px-8 md:py-8">
            {heroImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={getDriveImageUrl(heroImage.driveFileId, GRID_IMAGE_WIDTH)}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-y-0 right-0 h-full w-full object-cover object-top opacity-30 [mask-image:linear-gradient(to_right,transparent_0%,black_70%)] md:w-3/5 md:opacity-100 md:[mask-image:linear-gradient(to_right,transparent_0%,black_55%)]"
              />
            ) : (
              <div className="pointer-events-none absolute right-0 top-0 size-48 rounded-bl-full bg-accent/30" aria-hidden="true" />
            )}
            <div className="relative max-w-3xl">
              <p className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-primary">
                <Sparkles className="size-4" aria-hidden="true" /> A living archive
              </p>
              <h1 className="max-w-2xl text-balance font-serif text-4xl font-semibold leading-tight tracking-[-0.04em] md:text-5xl">
                {CHARACTER_NAME} AI art gallery
              </h1>
              <p className="mt-7 max-w-xl text-pretty text-base leading-7 text-muted-foreground md:text-lg">
                AI-generated art of {CHARACTER_NAME}, also known as {HANDLE} and emly4u. Follow <a href={X_URL} target="_blank" rel="me noopener noreferrer" className="font-semibold text-foreground underline underline-offset-4">@{X_HANDLE}</a> on X. Browse the feed below and open any image for a closer look.
              </p>
            </div>
            <div className="relative mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-border/70 pt-5 text-sm text-muted-foreground">
              <span className="flex items-center gap-2"><Images className="size-4 text-primary" aria-hidden="true" /> {total.toLocaleString("en-US")} {total === 1 ? "image" : "images"}</span>
              <span>Updated as new finds arrive</span>
            </div>
          </section>

          <section className="mt-12" aria-labelledby="collection-heading">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">The collection</p>
                <h2 id="collection-heading" className="mt-2 font-serif text-3xl font-semibold tracking-tight md:text-4xl">{sort === "popular" ? `Popular ${CHARACTER_NAME} artwork` : sort === "random" ? "Explore the collection" : `Latest ${CHARACTER_NAME} artwork`}</h2>
              </div>
              {images.length > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <SortToggle current={sort} />
                </div>
              )}
            </div>

            {images.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border py-24 text-center">
                <span className="mb-5 flex size-16 items-center justify-center rounded-2xl bg-muted text-muted-foreground"><ImageOff className="size-7" aria-hidden="true" /></span>
                <h2 className="font-serif text-2xl font-medium">The den is still quiet</h2>
                <p className="mt-3 max-w-sm text-pretty leading-6 text-muted-foreground">New images from the Drive folder will appear here after the first sync. Use "Sync now" to check for them.</p>
              </div>
            ) : (
              <GalleryGrid key={`${sort}-${page}`} initialImages={images} initialHasMore={hasMore} initialOffset={offset} sort={sort} />
            )}
            <nav aria-label="Gallery pages" className="mt-8 flex items-center justify-center gap-6 text-sm font-semibold">
              {page > 1 && <Link href={getGalleryHref(page - 1, sort)} prefetch={false} rel="prev" className="underline underline-offset-4">Previous page</Link>}
              <span>Page {page}</span>
              {hasMore && <Link href={getGalleryHref(page + 1, sort)} prefetch={false} rel="next" className="underline underline-offset-4">Next page</Link>}
            </nav>
          </section>

          <div className="mt-6 flex flex-col items-center gap-2">
            <AdsterraNative />
            <div className="hidden md:block">
              <AdsterraBanner adKey="5886a3f0b13b2c7376c81f54cbb661a2" width={728} height={90} />
            </div>
            <div className="block md:hidden">
              <AdsterraBanner adKey="57d230052a69423ff827502434658d5f" width={320} height={50} />
            </div>
          </div>
        </main>

        <aside className="hidden xl:flex flex-col gap-4 pt-14 sticky top-4 self-start shrink-0">
          <AdsterraBanner adKey="6dc2c7111cf540e9cc06fa69bda599e4" width={160} height={300} />
        </aside>
      </div>
    </div>
  )
}

const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { test } = require("node:test")
const ts = require("typescript")
const { renderToStaticMarkup } = require("react-dom/server")

// Run the actual TS/TSX components with fixture data, without a database or browser.
function loadSource(relativePath, mocks = {}, cache = new Map()) {
  const filename = path.resolve(__dirname, "..", relativePath)
  if (cache.has(filename)) return cache.get(filename).exports
  const module = { exports: {} }
  cache.set(filename, module)
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    fileName: filename,
  })
  const resolve = (specifier) => {
    if (Object.hasOwn(mocks, specifier)) return mocks[specifier]
    if (specifier.startsWith("@/") || specifier.startsWith(".")) {
      const base = specifier.startsWith("@/")
        ? path.resolve(__dirname, "..", specifier.slice(2))
        : path.resolve(path.dirname(filename), specifier)
      const target = [base, `${base}.ts`, `${base}.tsx`].find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile())
      return loadSource(target, mocks, cache)
    }
    return require(specifier)
  }
  new Function("require", "module", "exports", outputText)(resolve, module, module.exports)
  return module.exports
}

const fixture = {
  id: 49, driveFileId: "public-drive-file", name: "Emily portrait.png", blobUrl: null,
  contentType: "image/png", createdAt: new Date("2026-10-01T00:00:00Z"),
  views: 0, downloads: 7, commentCount: 0, likeCount: 0, dislikeCount: 0,
}
const emptyComponent = () => null
const uiMocks = {
  "@/components/visit-ping": { VisitPing: emptyComponent },
  "@/components/site-header": { SiteHeader: emptyComponent },
  "@/components/sort-toggle": { SortToggle: emptyComponent },
  "@/components/adsterra-banner": { AdsterraBanner: emptyComponent },
  "@/components/adsterra-native": { AdsterraNative: emptyComponent },
  "@/components/ui/button": { buttonVariants: () => "button" },
  "@/app/actions/gallery": { loadMoreImages: async () => ({ images: [], hasMore: false }), incrementDownload: async () => {} },
}

test("homepage emits actual image elements and detail links without JavaScript, even with no blob URL", async () => {
  const home = loadSource("app/gallery/[sort]/[page]/page.tsx", {
    ...uiMocks,
    "@/lib/queries": { getImageCount: async () => 1750, getImages: async (sort, options) => {
      assert.equal(sort, "new")
      assert.equal(options.offset, 0)
      return { images: [fixture], hasMore: true }
    } },
  })
  const html = renderToStaticMarkup(await home.default({ params: Promise.resolve({ sort: "new", page: "1" }) }))
  assert.match(html, /<img[^>]+alt="Emily Kate #49: Emily portrait"[^>]+src="https:\/\/lh3\.googleusercontent\.com\/d\/public-drive-file=w640-rj"/)
  assert.doesNotMatch(html, /\/api\/image\//)
  assert.match(html, /<h1[^>]*>Emily Kate AI art gallery/)
  assert.match(html, /just_emly4u/)
  assert.match(html.replaceAll("<!-- -->", ""), /1,750 images</)
  assert.match(html, /href="https:\/\/x\.com\/emly4u_"/)
  assert.match(html, /application\/ld\+json/)
  assert.match(html, /aria-label="7 downloads"/)
  assert.match(html, /href="\/image\/49"/)
  assert.match(html, /<a(?=[^>]*href="\/\?page=2")(?=[^>]*rel="next")[^>]*>/)
  assert.doesNotMatch(html, /placeholder\.svg|drive\.google\.com\/thumbnail/)
})

test("deep gallery pages render their own batch, navigation and canonical URL", async () => {
  const home = loadSource("app/gallery/[sort]/[page]/page.tsx", {
    ...uiMocks,
    "@/lib/queries": { getImageCount: async () => 1750, getImages: async (sort, options) => {
      assert.equal(sort, "popular")
      assert.equal(options.offset, 48)
      return { images: [fixture], hasMore: true }
    } },
  })
  const props = { params: Promise.resolve({ sort: "popular", page: "2" }) }
  const html = renderToStaticMarkup(await home.default(props))
  assert.match(html, /<a(?=[^>]*href="\/\?sort=popular")(?=[^>]*rel="prev")[^>]*>/)
  assert.match(html, /<a(?=[^>]*href="\/\?sort=popular&amp;page=3")(?=[^>]*rel="next")[^>]*>/)
  assert.equal((await home.generateMetadata(props)).alternates.canonical, "/?sort=popular&page=2")
})

test("sitemap advertises the Google-hosted image for each detail page", async () => {
  const { default: sitemap } = loadSource("app/sitemap.ts", {
    "@/lib/queries": { getSitemapImages: async () => [fixture] },
  })
  const entries = await sitemap()
  assert.deepEqual(entries[1].images, ["https://lh3.googleusercontent.com/d/public-drive-file=w1600-rj"])
  assert.equal(entries[1].url, "https://emly4u.vercel.app/image/49")
})

test("legacy image route redirects to Google instead of proxying bytes", async () => {
  const { GET } = loadSource("app/api/image/[id]/route.ts", {
    "@/lib/queries": { getImage: async (id) => (id === 49 ? fixture : undefined) },
  })
  const get = (id) => GET(new Request("https://emly4u.vercel.app/"), { params: Promise.resolve({ id }) })
  const response = await get("49")
  assert.equal(response.status, 308)
  assert.equal(response.headers.get("location"), "https://lh3.googleusercontent.com/d/public-drive-file=w1600-rj")
  assert.match(response.headers.get("cache-control"), /s-maxage=/)
  assert.equal(response.body, null)
  assert.equal((await get("50")).status, 404)
  assert.equal((await get("abc")).status, 404)
})

test("image titles are searchable and drop filename noise", () => {
  const { getImageTitle } = loadSource("lib/images.ts")
  const title = (name) => getImageTitle({ id: 7, name })
  assert.equal(title("goth emily main.png"), "Emily Kate #7: goth emily main")
  assert.equal(title("princess_purple.png"), "Emily Kate #7: princess purple")
  assert.equal(title("1004 Suit Emily.png"), "Emily Kate #7: Suit Emily")
  assert.equal(title("2030.png"), "Emily Kate #7")
  assert.equal(title("da06a380-7237-40e1-8a41-7ed7b6e385f2.jfif.jpg"), "Emily Kate #7")
})

test("structured data cannot break out of its script tag", () => {
  const { JsonLd } = loadSource("components/json-ld.tsx")
  const html = renderToStaticMarkup(JsonLd({ data: { name: "</script><b>" } }))
  assert.doesNotMatch(html, /<\/script><b>/)
})

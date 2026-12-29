/** @type {import('next').NextConfig} */
const nextConfig = {
  // Query strings make a page uncacheable, so gallery URLs map to cacheable paths.
  async rewrites() {
    const sort = { type: "query", key: "sort", value: "(?<sort>popular|random)" }
    const page = { type: "query", key: "page", value: "(?<page>[1-9]\\d{0,5})" }
    return [
      { source: "/", has: [sort, page], destination: "/gallery/:sort/:page" },
      { source: "/", has: [sort], destination: "/gallery/:sort/1" },
      { source: "/", has: [page], destination: "/gallery/new/:page" },
      { source: "/", destination: "/gallery/new/1" },
    ]
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "drive.google.com",
        pathname: "/thumbnail",
      },
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
}

export default nextConfig

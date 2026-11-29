import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: '/plan', destination: '/dashboard', permanent: true },
      { source: '/list-your-business', destination: '/auth/signup/vendor', permanent: true },
      { source: '/auth/signin', destination: '/auth/login', permanent: true },
    ]
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
}

export default nextConfig

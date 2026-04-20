/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  images: {
    domains: [
      'encrypted-tbn0.gstatic.com',
      'www.algerie360.com',
      'localhost',
      '127.0.0.1',
      '172.27.139.203',
    ],
  },
  async rewrites() {
    return [
      {
        source: '/uploads/:path*',
        destination: 'http://172.27.139.203:5000/uploads/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
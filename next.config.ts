import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La tienda estaba en la dirección de Vercel. Sus páginas llevan a la nueva;
  // /api y /admin siguen respondiendo en la antigua, porque ahí apuntan los
  // enlaces de descarga ya enviados y los avisos del banco de pagos a medias.
  async redirects() {
    return [
      {
        source: '/:path((?!api|admin|_next).*)',
        has: [{ type: 'host', value: 'rdtraining-serviciosunicos.vercel.app' }],
        destination: 'https://planes.rdtraining.es/:path',
        permanent: false,
      },
    ]
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '12mb',
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'pub-00d6c2dae3cc4e98aac31fbd24a8beb1.r2.dev',
      },
      {
        protocol: 'https',
        hostname: 'pub-fb105eed8b124a4bab5a89a064798a3f.r2.dev',
      },
    ],
  },
};

export default withPayload(nextConfig);

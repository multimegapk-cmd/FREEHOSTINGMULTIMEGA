
import type { EnvMap } from '../backend/env.ts';
import { handlePortableRequest } from '../backend/router.ts';
import type { CloudflareR2BucketLike } from '../backend/storage/r2BindingAdapter.ts';

interface CloudflareWorkerEnv extends Record<string, unknown> {
  ASSETS?: { fetch(request: Request): Promise<Response> };
  MEDIA_BUCKET?: CloudflareR2BucketLike;
  HYPERDRIVE?: { connectionString: string };
}

interface CloudflareExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

function extractStringEnv(env: CloudflareWorkerEnv): EnvMap {
  const out: EnvMap = {};
  for (const [k, v] of Object.entries(env)) {
    if (typeof v === 'string') {
      out[k] = v;
    }
  }
  if (env.HYPERDRIVE?.connectionString) {
    out.HYPERDRIVE_URL = env.HYPERDRIVE.connectionString;
  }
  return out;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export default {
  async fetch(
    request: Request,
    env: CloudflareWorkerEnv,
    ctx: CloudflareExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);

    // Dynamic sitemap: homepage, published products, and their images.
    if (url.pathname === '/sitemap.xml' && request.method === 'GET') {
      try {
        const productsUrl = new URL('/api/public/products', url.origin);
        const productsRequest = new Request(productsUrl.toString(), {
          method: 'GET',
          headers: request.headers,
        });

        const productsResponse = await handlePortableRequest(productsRequest, {
          clientIp: request.headers.get('cf-connecting-ip') || 'unknown',
          env: extractStringEnv(env),
          perRequestDb: true,
          r2Bucket: env.MEDIA_BUCKET,
          onCleanup: (cleanupPromise) => ctx.waitUntil(cleanupPromise),
        });

        if (!productsResponse.ok) {
          return new Response('Unable to generate sitemap.', { status: 503 });
        }

        const payload = (await productsResponse.json()) as {
          products?: Array<{
            slug?: string;
            name?: string;
            mainImage?: string;
            images?: Array<{ imageUrl?: string }>;
          }>;
        };

        const xmlEntries: string[] = [
          `  <url><loc>${escapeXml(url.origin + '/')}</loc></url>`,
        ];

        for (const product of payload.products || []) {
          if (!product.slug) continue;

          const productUrl =
            url.origin + '/product/' + encodeURIComponent(product.slug);

          const imageUrls = new Set<string>();

          for (const image of [
            product.mainImage,
            ...(product.images || []).map((item) => item.imageUrl),
          ]) {
            if (!image) continue;

            try {
              const imageUrl = new URL(image, url.origin);
              if (imageUrl.protocol === 'https:' || imageUrl.protocol === 'http:') {
                imageUrls.add(imageUrl.href);
              }
            } catch {
              // Skip invalid image URLs.
            }
          }

          const imageTags = Array.from(imageUrls)
            .map(
              (imageUrl) =>
                `      <image:image><image:loc>${escapeXml(imageUrl)}</image:loc></image:image>`,
            )
            .join('\n');

          xmlEntries.push(
            `  <url>\n    <loc>${escapeXml(productUrl)}</loc>${imageTags ? '\n' + imageTags : ''}\n  </url>`,
          );
        }

        const xml =
          '<?xml version="1.0" encoding="UTF-8"?>\n' +
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
          xmlEntries.join('\n') +
          '\n</urlset>';

        return new Response(xml, {
          status: 200,
          headers: {
            'Content-Type': 'application/xml; charset=UTF-8',
            'Cache-Control': 'public, max-age=300',
          },
        });
      } catch {
        return new Response('Unable to generate sitemap.', { status: 503 });
      }
    }

    if (
      url.pathname.startsWith('/api/') ||
      url.pathname === '/api' ||
      url.pathname.startsWith('/media/')
    ) {
      return handlePortableRequest(request, {
        clientIp: request.headers.get('cf-connecting-ip') || 'unknown',
        env: extractStringEnv(env),
        perRequestDb: true,
        r2Bucket: env.MEDIA_BUCKET,
        onCleanup: (cleanupPromise) => ctx.waitUntil(cleanupPromise),
      });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Static assets binding (ASSETS) not configured.', { status: 404 });
  },
};

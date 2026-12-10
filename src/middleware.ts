import { type NextRequest } from 'next/server'
import { updateSession } from '@/utils/supabase/middleware'

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Statik varlıkları, Next.js iç veri/görsel yollarını ve meta dosyalarını hariç tut:
     * - _next/static, _next/image, _next/data
     * - favicon.ico, robots.txt, sitemap.xml
     * - Görsel, font, stil, script ve kaynak haritası dosyaları
     */
    '/((?!_next/static|_next/image|_next/data|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|woff|woff2|ttf|map)$).*)',
  ],
}

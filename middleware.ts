import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const IS_SUSPENDED = true;

export function middleware(request: NextRequest) {
  if (!IS_SUSPENDED) {
    return NextResponse.next();
  }

  const whatsappNumber = "2250757279676";
  const whatsappMessage = encodeURIComponent(
    "Bonjour M. Lobé, j'essaie d'accéder à la plateforme APIAD mais le site indique une suspension technique. Pouvez-vous me débloquer ?"
  );

  const htmlContent = `
    <!DOCTYPE html>
    <html lang="fr">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>APIAD – Service Suspendu</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background-color: #0B0F19;
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          padding: 20px;
        }
        .card {
          background-color: #111827;
          border: 1px solid #1F2937;
          border-radius: 16px;
          padding: 40px 24px;
          max-width: 500px;
          width: 100%;
          text-align: center;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
        }
        .badge {
          display: inline-block;
          background-color: rgba(239, 68, 68, 0.1);
          color: #EF4444;
          border: 1px solid rgba(239, 68, 68, 0.2);
          padding: 6px 16px;
          border-radius: 20px;
          font-size: 13px;
          font-weight: 600;
          margin-bottom: 20px;
        }
        h1 { font-size: 22px; font-weight: 700; margin-bottom: 12px; color: #ffffff; }
        p { font-size: 14px; color: #9CA3AF; line-height: 1.6; margin-bottom: 24px; }
        .btn-whatsapp {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          background-color: #25D366;
          color: #ffffff;
          text-decoration: none;
          font-weight: 700;
          font-size: 15px;
          padding: 14px 20px;
          border-radius: 10px;
        }
        .footer-info { margin-top: 24px; font-size: 11px; color: #4B5563; }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="badge">⚠️ Service Intérimairement Suspendu</div>
        <h1>Accès à la Plateforme Interrompu</h1>
        <p>
          L'accès aux espaces de cours, aux certifications et aux validations de modules est temporairement suspendu pour des raisons de maintenance administrative et technique.
        </p>
        <p style="font-size: 13px; color: #D1D5DB; margin-bottom: 28px;">
          Pour toute réclamation concernant vos accès ou vos cours, veuillez contacter directement la direction d'APIAD via le bouton ci-dessous :
        </p>
        <a href="https://wa.me/${whatsappNumber}?text=${whatsappMessage}" class="btn-whatsapp" target="_blank">
          💬 Contacter M. Lobé sur WhatsApp
        </a>
        <div class="footer-info">
          APIAD – Académie Internationale de Formation Juridique et Immobilière
        </div>
      </div>
    </body>
    </html>
  `;

  // On renvoie un statut 200 explicitement pour éviter la redirection vers la page 404
  return new NextResponse(htmlContent, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    },
  });
}

export const config = {
  matcher: [
    /*
     * Intercepte toutes les routes à l'exception des fichiers statiques (_next, images, favicon)
     */
    '/((?!_next/static|_next/image|favicon.ico|icons|images).*)',
  ],
};
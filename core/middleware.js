const path = require('path');
const { AppError, normalizeError } = require('./errors');

function registerGlobalMiddleware(app) {
  app.disable('x-powered-by');
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

  const isProd = process.env.NODE_ENV === 'production';
  const supabaseHost = (() => {
    try { return new URL(process.env.SUPABASE_URL).origin; } catch { return null; }
  })();

  app.use(
    require('helmet')({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          // Atribut style inline dipakai grafik/progress bar; elemen <style> dan stylesheet tetap dibatasi.
          styleSrc: ["'self'", 'https://fonts.googleapis.com'],
          styleSrcAttr: ["'unsafe-inline'"],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://*.tile.openstreetmap.org', ...(supabaseHost ? [supabaseHost] : [])],
          connectSrc: ["'self'", 'https://nominatim.openstreetmap.org'],
          workerSrc: ["'self'", 'blob:'],
          manifestSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          ...(isProd ? { upgradeInsecureRequests: [] } : {}),
        },
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      crossOriginEmbedderPolicy: false,
      strictTransportSecurity: isProd ? { maxAge: 31536000, includeSubDomains: true } : false,
    }),
  );
  app.use((req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), payment=(), usb=(), geolocation=(self)');
    if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(require('express').json({ limit: '4mb' }));
  app.use(require('cookie-parser')());
}

function registerStaticFiles(app, publicDir) {
  app.use('/vendor/leaflet', require('express').static(path.dirname(require.resolve('leaflet'))));
  app.use('/vendor/heic2any', require('express').static(path.dirname(require.resolve('heic2any'))));
  app.use(require('express').static(publicDir));
}

function registerSpaFallback(app, publicDir) {
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      return next();
    }

    res.sendFile(path.join(publicDir, 'index.html'));
  });
}

function registerErrorHandler(app) {
  app.use((error, req, res, next) => {
    const normalized = normalizeError(error);

    if (normalized.code !== 'SUPABASE_CONFIG_MISSING') console.error(normalized);

    const status = normalized.status || (normalized.code === 'SUPABASE_CONFIG_MISSING' ? 503 : 500);
    // Error tak terduga (bukan AppError sengaja) tidak boleh membocorkan pesan internal ke klien.
    const intentional = error instanceof AppError;
    const message = status === 503 && normalized.code === 'SUPABASE_CONFIG_MISSING'
      ? 'Layanan sementara tidak tersedia. Silakan coba lagi nanti.'
      : status >= 500 && !intentional
        ? 'Terjadi kesalahan pada server. Silakan coba lagi nanti.'
        : normalized.message || 'Terjadi kesalahan pada server.';

    res.status(status).json({
      message,
      code: normalized.code,
    });
  });
}

module.exports = {
  registerErrorHandler,
  registerGlobalMiddleware,
  registerSpaFallback,
  registerStaticFiles,
};

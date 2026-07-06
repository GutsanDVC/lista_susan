/* ============================================
   utils.js - Funciones utilitarias compartidas
   ============================================ */

const Utils = (() => {
  /* =============================================
     CONFIGURACIÓN
     ============================================= */

  // URL del Cloudflare Worker que sirve de proxy de metadata.
  // Cambiar por la URL de tu Worker después de desplegarlo.
  // Si está vacío, se usarán los proxies CORS de fallback.
  const WORKER_URL = '';

  /**
   * Genera un ID único basado en timestamp + random
   * @returns {string} ID único
   */
  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
  }

  /**
   * Extrae el dominio de una URL para mostrar como referencia
   * @param {string} url - URL completa
   * @returns {string} Dominio extraído
   */
  function extractDomain(url) {
    try {
      const domain = new URL(url).hostname;
      return domain.replace('www.', '');
    } catch {
      return url;
    }
  }

  /**
   * Determina la categoría de un producto basado en la URL
   * Usa palabras clave comunes para inferir de qué se trata
   * @param {string} url - URL del producto
   * @returns {string} Emoji representativo
   */
  function getCategoryEmoji(url) {
    const lower = url.toLowerCase();
    const categories = [
      { keywords: ['amazon', 'libro', 'book', 'kindle'], emoji: '📚' },
      { keywords: ['zapatilla', 'shoe', 'nike', 'adidas', 'footwear'], emoji: '👟' },
      { keywords: ['electronics', 'tech', 'apple', 'samsung', 'gadget'], emoji: '📱' },
      { keywords: ['lego', 'juguete', 'toy', 'game'], emoji: '🎮' },
      { keywords: ['ropa', 'clothing', 'fashion', 'shirt'], emoji: '👕' },
      { keywords: ['mochila', 'bag', 'backpack', 'bolsa'], emoji: '🎒' },
      { keywords: ['reloj', 'watch', 'clock'], emoji: '⌚' },
      { keywords: ['auricular', 'headphone', 'audio', 'speaker'], emoji: '🎧' },
      { keywords: ['casa', 'home', 'deco', 'candle', 'vela'], emoji: '🏠' },
      { keywords: ['fitness', 'gym', 'deporte', 'sport'], emoji: '🏋️' },
    ];

    for (const cat of categories) {
      if (cat.keywords.some(kw => lower.includes(kw))) {
        return cat.emoji;
      }
    }
    return '🎁';
  }

  /**
   * Muestra un toast (notificación flotante)
   * @param {string} message - Mensaje a mostrar
   * @param {string} type - Tipo: 'success', 'error', 'info'
   */
  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) {
        toast.remove();
      }
    }, 3000);
  }

  /**
   * Limpia y trunca un texto para mostrar en UI
   * @param {string} text - Texto a limpiar
   * @param {number} maxLength - Longitud máxima
   * @returns {string} Texto limpio
   */
  function cleanText(text, maxLength = 100) {
    if (!text) return '';
    const clean = text
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&#\d+;/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    return clean.length > maxLength
      ? clean.substring(0, maxLength) + '...'
      : clean;
  }

  /* =============================================
     RESOLUCIÓN DE URLs DE IMAGEN
     ============================================= */

  /**
   * Resuelve una URL de imagen manejando casos especiales:
   * - URLs relativas (/img/foto.jpg)
   * - Protocol-relative (//cdn.site.com/img.jpg)
   * - Data URIs (data:image/png;...)
   * @param {string} raw - URL cruda del meta tag
   * @param {string} baseUrl - URL original del sitio para resolver relativos
   * @returns {string} URL absoluta resuelta
   */
  function resolveImageUrl(raw, baseUrl) {
    if (!raw || !raw.trim()) return '';
    const img = raw.trim();

    // Data URI: usar directo
    if (img.startsWith('data:')) return img;

    // URL absoluta: usar directo
    if (img.startsWith('http://') || img.startsWith('https://')) return img;

    // Protocol-relative: //cdn.example.com/img.jpg → https://cdn.example.com/img.jpg
    if (img.startsWith('//')) {
      try {
        const base = new URL(baseUrl);
        return base.protocol + img;
      } catch {
        return 'https:' + img;
      }
    }

    // URL relativa: /img/foto.jpg → https://site.com/img/foto.jpg
    try {
      const base = new URL(baseUrl);
      return new URL(img, base.origin).href;
    } catch {
      return img;
    }
  }

  /* =============================================
     PARSING DE JSON-LD (datos estructurados)
     ============================================= */

  /**
   * Extrae metadata de scripts JSON-LD embebidos en el HTML
   * Busca tipos Product, Offer, Thing, y cualquier schema con name/image
   * @param {Document} doc - Documento DOM parseado
   * @param {string} baseUrl - URL original para resolver imágenes
   * @returns {{title: string, image: string, description: string, price: string}}
   */
  function parseJsonLd(doc, baseUrl) {
    const scripts = doc.querySelectorAll('script[type="application/ld+json"]');
    let bestResult = { title: '', image: '', description: '', price: '' };

    for (const script of scripts) {
      try {
        const data = JSON.parse(script.textContent);
        const items = Array.isArray(data) ? data : [data];

        for (const item of items) {
          const result = extractFromJsonLdItem(item, baseUrl);
          // Priorizar resultados con más información
          if (result.title && (!bestResult.title || result.image)) {
            bestResult = result;
          }
          // Si ya tenemos título e imagen, no seguir buscando
          if (bestResult.title && bestResult.image) break;
        }
        if (bestResult.title && bestResult.image) break;
      } catch {
        // JSON inválido, ignorar
      }
    }

    return bestResult;
  }

  /**
   * Extrae datos de un item JSON-LD individual
   * Soporta: Product, Offer, Thing, y objetos genéricos con @graph
   */
  function extractFromJsonLdItem(item, baseUrl) {
    const result = { title: '', image: '', description: '', price: '' };

    if (!item || typeof item !== 'object') return result;

    // Manejar @graph (array de items anidados)
    if (item['@graph'] && Array.isArray(item['@graph'])) {
      for (const graphItem of item['@graph']) {
        const sub = extractFromJsonLdItem(graphItem, baseUrl);
        if (sub.title && (!result.title || sub.image)) {
          Object.assign(result, sub);
        }
        if (result.title && result.image) break;
      }
      return result;
    }

    // Tipo de schema
    const type = item['@type'] || '';

    // Extraer nombre
    result.title = item.name || item.headline || '';

    // Extraer descripción
    result.description = item.description || '';

    // Extraer imagen
    if (typeof item.image === 'string') {
      result.image = resolveImageUrl(item.image, baseUrl);
    } else if (Array.isArray(item.image) && item.image.length > 0) {
      result.image = resolveImageUrl(item.image[0], baseUrl);
    } else if (item.image && typeof item.image === 'object') {
      result.image = resolveImageUrl(item.image.url || item.image.contentUrl || '', baseUrl);
    }

    // Extraer precio de Offers
    if (item.offers) {
      const offers = Array.isArray(item.offers) ? item.offers[0] : item.offers;
      if (offers) {
        const price = offers.price || offers.lowPrice || '';
        const currency = offers.priceCurrency || '';
        if (price) {
          result.price = currency ? `${currency} ${price}` : String(price);
        }
      }
    }

    // Si el tipo es Product y tiene nombre, es un buen resultado
    // Para tipos genéricos, solo tomar si no tenemos nada mejor
    if (type === 'Product' || type === 'Offer' || result.title) {
      return result;
    }

    return { title: '', image: '', description: '', price: '' };
  }

  /* =============================================
     PARSING DE HTML - META TAGS
     ============================================= */

  /**
   * Parsea HTML para extraer metadata completa:
   * - Open Graph (og:title, og:image, og:description, og:site_name)
   * - Twitter Cards (twitter:title, twitter:image, twitter:description)
   * - HTML estándar (<title>, <meta name="description">)
   * - JSON-LD (datos estructurados de producto)
   *
   * El orden de prioridad es:
   *   OG > Twitter > JSON-LD > HTML estándar
   *
   * @param {string} html - Contenido HTML
   * @param {string} originalUrl - URL original para resolver rutas relativas
   * @returns {{title: string, image: string, description: string, siteName: string}}
   */
  function parseHtmlMetadata(html, originalUrl) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    let title = '';
    let image = '';
    let description = '';
    let siteName = '';

    /* --- TÍTULO --- */
    // og:title → twitter:title → <title> → <meta name="title">
    title =
      getMetaContent(doc, 'meta[property="og:title"]') ||
      getMetaContent(doc, 'meta[name="twitter:title"]') ||
      getTagText(doc, 'title') ||
      getMetaContent(doc, 'meta[name="title"]') ||
      '';

    /* --- IMAGEN --- */
    // og:image → og:image:secure_url → twitter:image → apple-touch-icon → primera img grande
    image =
      resolveImageUrl(getMetaContent(doc, 'meta[property="og:image"]'), originalUrl) ||
      resolveImageUrl(getMetaContent(doc, 'meta[property="og:image:secure_url"]'), originalUrl) ||
      resolveImageUrl(getMetaContent(doc, 'meta[name="twitter:image"]'), originalUrl) ||
      resolveImageUrl(getFirstAppleTouchIcon(doc), originalUrl) ||
      resolveImageUrl(getFirstLargeImage(doc), originalUrl) ||
      '';

    /* --- DESCRIPCIÓN --- */
    // og:description → twitter:description → <meta name="description">
    description =
      getMetaContent(doc, 'meta[property="og:description"]') ||
      getMetaContent(doc, 'meta[name="twitter:description"]') ||
      getMetaContent(doc, 'meta[name="description"]') ||
      '';

    /* --- NOMBRE DEL SITIO --- */
    siteName =
      getMetaContent(doc, 'meta[property="og:site_name"]') ||
      '';

    /* --- JSON-LD (refuerzo) --- */
    // Solo usar JSON-LD si no se encontró algo por OG/Twitter
    const jsonLd = parseJsonLd(doc, originalUrl);
    if (!title && jsonLd.title) title = jsonLd.title;
    if (!image && jsonLd.image) image = jsonLd.image;
    if (!description && jsonLd.description) description = jsonLd.description;

    return {
      title: title.trim(),
      image: image.trim(),
      description: description.trim(),
      siteName: siteName.trim(),
    };
  }

  /**
   * Obtiene el contenido de un atributo content de un meta tag
   * @param {Document} doc - Documento DOM
   * @param {string} selector - Selector CSS del meta tag
   * @returns {string} Valor del atributo content
   */
  function getMetaContent(doc, selector) {
    const el = doc.querySelector(selector);
    return el ? (el.getAttribute('content') || '') : '';
  }

  /**
   * Obtiene el texto de un tag (para <title>)
   * @param {Document} doc - Documento DOM
   * @param {string} tag - Nombre del tag
   * @returns {string} Texto del tag
   */
  function getTagText(doc, tag) {
    const el = doc.querySelector(tag);
    return el ? (el.textContent || '') : '';
  }

  /**
   * Busca el primer <link rel="apple-touch-icon"> con href válido
   * @param {Document} doc - Documento DOM
   * @returns {string} URL del icono
   */
  function getFirstAppleTouchIcon(doc) {
    const icons = doc.querySelectorAll('link[rel="apple-touch-icon"], link[rel="apple-touch-icon-precomposed"]');
    for (const icon of icons) {
      const href = icon.getAttribute('href');
      if (href && href.trim()) return href.trim();
    }
    return '';
  }

  /**
   * Busca la primera imagen "grande" en el body
   * Ignora imágenes menores a 100px de ancho (íconos, avatares pequeños)
   * @param {Document} doc - Documento DOM
   * @returns {string} URL de la imagen
   */
  function getFirstLargeImage(doc) {
    const imgs = doc.querySelectorAll('img[src]');
    for (const img of imgs) {
      const src = img.getAttribute('src') || '';
      if (!src || src.startsWith('data:')) continue;

      const width = parseInt(img.getAttribute('width') || '0', 10);
      const height = parseInt(img.getAttribute('height') || '0', 10);

      // Si tiene dimensiones explícitas, filtrar por tamaño
      if (width > 0 && width < 100) continue;
      if (height > 0 && height < 100) continue;

      // Filtrar imágenes que parecen íconos o trackers
      const lower = src.toLowerCase();
      if (lower.includes('icon') || lower.includes('logo') || lower.includes('pixel')) continue;
      if (lower.endsWith('.svg')) continue;

      return src;
    }
    return '';
  }

  /* =============================================
     FETCH DE METADATA - CADENA DE PROXIES
     ============================================= */

  /**
   * Cadena de proxies para obtener metadata de cualquier URL.
   *
   * Orden de prioridad:
   *   1. Cloudflare Worker (proxy propio, más confiable)
   *   2. allorigins.win (backup gratuito)
   *   3. Dominio de la URL (último recurso)
   *
   * Si el Worker está configurado, devuelve JSON directo.
   * Si se usaallorigins, se parsea el HTML en el cliente.
   *
   * @param {string} url - URL a consultar
   * @returns {Promise<{title: string, image: string, description: string, siteName: string}>}
   */
  async function fetchUrlMetadata(url) {
    // ── 1. Intentar con Cloudflare Worker (devuelve JSON) ──
    if (WORKER_URL) {
      try {
        const workerUrl = `${WORKER_URL}?url=${encodeURIComponent(url)}`;
        const response = await fetch(workerUrl, {
          signal: AbortSignal.timeout(10000),
        });

        if (response.ok) {
          const metadata = await response.json();
          if (metadata.title || metadata.image) {
            console.info('Worker: metadata obtenida exitosamente');
            return metadata;
          }
        } else {
          console.warn(`Worker: HTTP ${response.status}`);
        }
      } catch (err) {
        console.warn('Worker falló:', err.message);
      }
    }

    // ── 2. Fallback: proxies CORS gratuitos (devuelven HTML) ──
    const fallbackProxies = [
      {
        name: 'allorigins-raw',
        buildUrl: (target) =>
          `https://api.allorigins.win/raw?url=${encodeURIComponent(target)}`,
        parse: async (response) => await response.text(),
      },
      {
        name: 'allorigins-get',
        buildUrl: (target) =>
          `https://api.allorigins.win/get?url=${encodeURIComponent(target)}`,
        parse: async (response) => {
          const json = await response.json();
          return json.contents || '';
        },
      },
    ];

    for (const proxy of fallbackProxies) {
      try {
        const response = await fetch(proxy.buildUrl(url), {
          signal: AbortSignal.timeout(8000),
        });

        if (!response.ok) {
          console.warn(`Proxy ${proxy.name}: HTTP ${response.status}`);
          continue;
        }

        const html = await proxy.parse(response);

        if (!html || html.length < 100) {
          console.warn(`Proxy ${proxy.name}: respuesta vacía o muy corta`);
          continue;
        }

        const metadata = parseHtmlMetadata(html, url);

        if (metadata.title || metadata.image) {
          console.info(`Proxy ${proxy.name}: metadata obtenida exitosamente`);
          return metadata;
        }
      } catch (err) {
        console.warn(`Proxy ${proxy.name} falló:`, err.message);
        continue;
      }
    }

    // ── 3. Último recurso: devolver datos básicos de la URL ──
    return {
      title: extractDomain(url),
      image: '',
      description: '',
      siteName: '',
    };
  }

  // Funciones públicas
  return {
    generateId,
    extractDomain,
    getCategoryEmoji,
    showToast,
    fetchUrlMetadata,
    cleanText,
    resolveImageUrl,
    setWorkerUrl: (url) => { WORKER_URL = url; },
    getWorkerUrl: () => WORKER_URL,
  };
})();

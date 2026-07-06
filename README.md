# 🎂 Lista de Deseos de Cumpleaños

Aplicación web estática para gestionar una lista de deseos de cumpleaños.
Diseñada para despliegue sencillo en **GitHub Pages**.

## Características

- **Pública** (`index.html`): Vista de solo lectura con tarjetas bonitas de los deseos
- **Admin** (`admin.html`): Panel completo para agregar, editar y eliminar deseos
- **Auto-detección**: Al pegar un link, obtiene título, imagen y descripción automáticamente
- **Cloudflare Worker**: Proxy propio para sortear protección anti-bot (Falabella, etc.)
- **Fallback**: Si el Worker no está, usa proxies CORS gratuitos
- **Import/Export**: Permite descargar y cargar la lista como archivo JSON
- **Responsive**: Se adapta a móviles y escritorio
- **Sin servidor**: Todo funciona con localStorage en el navegador

## Estructura del proyecto

```
wishlist/
├── index.html              # Página pública (solo lectura)
├── admin.html              # Panel de administración
├── css/
│   ├── style.css           # Estilos compartidos
│   └── admin.css           # Estilos del admin
├── js/
│   ├── utils.js            # Funciones utilitarias
│   ├── storage.js          # Gestión de datos (localStorage)
│   ├── app.js              # Lógica de la página pública
│   └── admin.js            # Lógica del panel admin
├── data/
│   └── wishlist-seed.json  # Datos de ejemplo (opcional)
├── worker/
│   ├── index.js            # Cloudflare Worker (proxy de metadata)
│   ├── wrangler.toml       # Configuración de Wrangler
│   └── package.json        # Dependencias del Worker
└── README.md
```

---

## Despliegue

### 1. Cloudflare Worker (proxy de metadata)

El Worker es un proxy que obtiene la metadata de cualquier URL sin restricciones CORS.
Es **gratuito** (100,000 requests/día) y se despliega con un comando.

#### Requisitos previos
- Cuenta gratuita en [Cloudflare](https://dash.cloudflare.com/sign-up)
- Node.js instalado

#### Pasos

```bash
# 1. Instalar Wrangler (CLI de Cloudflare)
npm install -g wrangler

# 2. Login en Cloudflare desde la terminal
wrangler login

# 3. Ir a la carpeta del worker
cd worker

# 4. Instalar dependencias
npm install

# 5. Desplegar
npx wrangler deploy
```

El comando te dará la URL del Worker, algo como:
```
https://metadata-proxy.tu-usuario.workers.dev
```

#### Configurar en el frontend

Abre `js/utils.js` y pega la URL en la constante `WORKER_URL`:

```javascript
const WORKER_URL = 'https://metadata-proxy.tu-usuario.workers.dev';
```

¡Listo! Ahora el admin usará tu Worker para obtener metadata de cualquier link.

---

### 2. GitHub Pages (la app)

1. Sube todos los archivos a un repositorio de GitHub
2. Ve a **Settings > Pages**
3. Selecciona la rama `main` y la carpeta `/ (root)`
4. Guarda. Tu lista estará disponible en:
   `https://tu-usuario.github.io/tu-repo/`

### Acceso al Admin

El panel de administración se accede directamente por URL:
```
https://tu-usuario.github.io/tu-repo/admin.html
```

---

## Uso

### Agregar un deseo
1. Entra al admin (`admin.html`)
2. Haz clic en **"Agregar Deseo"**
3. Pega el link del producto
4. Haz clic en **"Obtener info del link"** (obtiene título, imagen y descripción)
5. Completa o edita la información manualmente si es necesario
6. Guarda

### Editar / Eliminar
- En la pestaña **"Mis Deseos"**, haz clic en el ícono de editar o eliminar

### Importar / Exportar
- **Exportar**: Descarga tu lista actual como JSON
- **Importar**: Carga un archivo JSON para reemplazar la lista

---

## Cómo funciona la auto-detección

Al pegar un link, la app busca metadata en este orden:

1. **Cloudflare Worker** → Fetch del HTML con headers de navegador, parseo de meta tags
2. **allorigins.win** → Proxy CORS gratuito (backup)
3. **Dominio de la URL** → Último recurso si todo falla

### Meta tags extraídos

| Fuente | Campos |
|--------|--------|
| Open Graph | `og:title`, `og:image`, `og:description`, `og:site_name` |
| Twitter Cards | `twitter:title`, `twitter:image`, `twitter:description` |
| HTML estándar | `<title>`, `<meta name="description">` |
| JSON-LD | `name`, `image`, `description` (productos, artículos) |

### Sitios que requieren el Worker

Algunos sitios (como Falabella) tienen protección anti-bot agresiva que bloquea
los proxies CORS gratuitos. El Worker propio resuelve esto因为他 se ejecuta en
la red de Cloudflare y puede configurarse con headers de navegador reales.

---

## Tecnologías

- HTML5
- CSS3 (custom properties, grid, flexbox)
- JavaScript vanilla (sin dependencias)
- localStorage para persistencia
- Cloudflare Workers para el proxy de metadata

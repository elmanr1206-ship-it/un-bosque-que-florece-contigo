# SOLAZ — dos orillas

Una experiencia regalo pública, hecha a mano en pixel-art, para Mariana.

> Un lago de noche, un hilo de luz por la costa y una bahía al atardecer.

**SOLAZ** es un recorrido narrativo con scroll en diez capítulos. Mariana es la
única protagonista: elige su avatar y lo acompaña en cada escena. Se recolectan
conchas para llenar un frasco, se arma una pulsera con cinco de ellas, se
recorre Taganga y se cierra con un atardecer y una imagen, sin carta ni texto de
confesión. Cada parada pide una interacción pequeña y tranquila: tocar destellos,
sostener, deslizar, saltar entre rocas o cambiar de mirada.

La música vive dentro de la página en una **Dynamic Island** de pixel-art
(sin autoplay): recuerda pista, volumen y tiempo, y deja sitio para un QR futuro.

---

## Cómo verlo

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`. Para la versión final:

```bash
npm run build
npm run preview
```

La carpeta `dist/` es estática y se puede publicar en cualquier hosting
(`base: './'`, así que funciona en la raíz o en una subcarpeta).

> Si `npm run dev` falla con `EMFILE: too many open files` (límite de
> descriptores común en algunas laptops Linux), usa
> `npm run build && npm run preview`, o sube el límite con
> `ulimit -n 8192` antes de arrancar Vite.

---

## Recorrido

| # | Capítulo | Qué pasa |
|---|----------|----------|
| 00 | Portada | Cierre visual como fondo, título y un solo botón para entrar. |
| 01 | Llamada | Intro animada que se contesta sola a los 6,8 s; se puede saltar. |
| 02 | Mariana | Avatar personalizable: peinado, color de pelo, piel, ropa y detalle. |
| 03 | El lago de noche | Cuatro destellos (casita, puente, fuente, árbol) y sostener para calmar el agua. |
| 04 | Hilo de luz | Mapa de la costa; deslizar hasta Taganga pasando por cuatro puntos. |
| 05 | Taganga | Tres rincones: malecón, playa y cerros. |
| 06 | Conchas | Nueve comunes, tres especiales y una dorada opcional tras tres saltos entre rocas. |
| 07 | Pulsera | Elegir cinco conchas, hilo y dije; al anudar queda puesta en las escenas siguientes. |
| 08 | Atardecer | Tres vistas (mirador, playa, malecón); en la playa, sostener la mirada encuentra las dos luces. |
| 09 | Cierre | Mariana en el islote con su pulsera, «Dos orillas / Una misma luz» y «Volver a ver». |

Se avanza con el scroll, con el riel de capítulos de la izquierda (escritorio) o
con los botones «Seguir» de cada parada. El progreso, el avatar, la pulsera y
las preferencias de música se guardan en `localStorage`; «Volver a ver» reinicia
el recorrido conservando avatar y preferencias.

Prioridad **escritorio horizontal**; móvil y tablet están soportados con el
diseño adaptado (isla centrada arriba, paneles apilados y lienzos a pantalla
completa).

---

## Lo que se puede editar

Casi todo lo editable vive en **`src/content.ts`** (textos breves, ids y
configuración):

- **Textos e interfaz** → cadenas de `content` (título, pistas, botones).
  Los textos son mínimos a propósito y hay una prueba que vigila su longitud.
- **Atardecer** → `content.sunset.holdMs` y `content.sunset.views`.
- **Playlist** → `content.playlist.tracks` (id, título, artista, `src` dentro
  de `public/`, `available` y `mood`) y `upcomingSlots` para las ranuras futuras.
- **QR futuro** → `content.qr.url` (vacío por ahora; la isla muestra el hueco
  reservado y «Muy pronto»). Al poner una URL se genera el QR localmente con
  `qrcode`, sin servicios externos.
- **Opciones del avatar** → `src/avatar/options.ts` (`HAIR_STYLES`,
  `HAIR_COLORS`, `SKIN_TONES`, `OUTFITS`, `ACCESSORIES`).
- **Conchas** → `src/shells/data.ts` (13 conchas: 12 obligatorias + dorada).
- **Pulsera** → `src/bracelet/logic.ts` (`THREADS`, `CHARMS`, `BRACELET_SIZE`).
- **Colores y tipografías** → `src/styles/tokens.css`.
- **Metadatos y título de pestaña** → `index.html`.

### Añadir canciones

1. Copia el audio en `public/audio/` (por ejemplo `public/audio/tema-2.mp3`).
2. Añade una entrada a `content.playlist.tracks` con `available: true`,
   `src: 'audio/tema-2.mp3'` y `mood` (`night`, `dusk`, `sea` o `sun`).
3. Las ranuras sin pista se muestran como «Próxima canción» o se omiten según
   `upcomingSlots`. La isla salta automáticamente las pistas no disponibles.

Con una sola pista el reproductor queda en bucle; con varias, avanza a la
siguiente. Nunca reproduce sola: espera un clic en el botón de play.

> **Licencias:** la canción de ejemplo («So Fine», Mint Condition) se usa en
> local y en un enlace privado sin fines comerciales. Antes de publicar el
> sitio abierto, reemplázala por música con licencia compatible o mantén el
> enlace sin difundir.

### Cambiar el QR

Cuando exista el destino (una cápsula del tiempo, una playlist, un álbum),
escribe la URL en `content.qr.url`. El hueco de la isla se convierte en un QR
generado en el navegador. Si se deja vacío, se conserva el marco reservado.

---

## Cómo publicarlo

La build usa rutas relativas (`base: './'`), así que funciona igual en la raíz
o en una subcarpeta. La página está pensada para ser **pública** (no lleva
`noindex`); si prefieres que no se indexe mientras la ajustas, añade
`<meta name="robots" content="noindex, nofollow">` en `index.html` solo durante
las pruebas.

### Netlify / Vercel / GitHub Pages

1. Build command: `npm run build`.
2. Publish directory: `dist`.
3. En GitHub Pages, publica `dist/` en la rama `gh-pages` o usa Actions.

### Servidor propio

Copia `dist/` a cualquier carpeta servida por Nginx, Caddy o similar. No
necesita backend ni base de datos.

---

## Desarrollo

```bash
npm test              # 9 archivos, 59 tests (lógica pura)
npm run test:coverage # cobertura de la lógica (≥ 80 % en todas las métricas)
npm run build         # tsc --noEmit + vite build
```

La cobertura actual se mide sobre contenido, estados, avatar, conchas, pulsera,
playlist, fechas y QR. Las escenas de canvas, el DOM, el audio y la
accesibilidad se validan en navegador real.

### Estructura

```
src/
├── content.ts            # textos, opciones de playlist, QR y tiempos
├── main.ts               # motor de capítulos, scroll, riel, persistencia y replay
├── intro.ts              # intro de la llamada (canvas + órbita)
├── chapters/             # un controlador por capítulo (portada → cierre)
├── world/                # escenas pixel-art: lago, costa, Taganga, atardecer, cierre, obby
│   ├── surface.ts        # base PixelScene (canvas, resize, reduced-motion)
│   ├── avatar.ts         # Mariana, silueta y vista previa
│   ├── shells.ts         # sprites 7×7 de conchas
│   └── bracelet.ts       # vista previa de la pulsera
├── avatar/options.ts     # catálogo y validación del avatar
├── shells/data.ts        # catálogo de conchas y reglas del frasco
├── bracelet/logic.ts     # reglas de la pulsera (5 conchas, hilo, dije)
├── story/                # estado del recorrido y almacenamiento local
├── ui/
│   ├── island.ts         # Dynamic Island: reproductor y QR futuro
│   ├── hold.ts           # botón de sostener (puntero y teclado)
│   └── el.ts             # helpers de DOM
├── lib/
│   ├── playlist.ts       # lógica pura de la playlist
│   ├── dom.ts, math.ts   # utilidades
│   ├── days.ts, qr.ts, qrCard.ts, audio.ts  # legado que sigue compilando
├── styles/
│   ├── tokens.css        # colores, tipografías, easing
│   ├── base.css          # reset, scroll-snap, capas, reduced-motion
│   └── pieces.css        # piezas de interfaz y responsive
├── scenes/               # legado: lago estacional, corazón, fachada (no se importa en main)
├── rose/                 # legado: rosa de texto en 117 idiomas (Three.js)
├── bloom/ + bloom.html   # legado: experimento de bloom
└── ascii/                # legado: utilidades ASCII
scripts/                  # generación de fuentes y palabras (legado)
public/
├── audio/so-fine.mp3     # pista local de la playlist
├── favicon.svg           # icono pixel-art de SOLAZ
├── images/               # fotos originales del lago (legado)
├── content/              # reservado para contenido futuro
└── textures/             # texturas del legado
```

El corazón de glifos, la rosa y el girasol se conservan como legado y siguen
compilando, pero el recorrido actual no los importa.

### Notas técnicas

- **Pixel-art nativo**: todas las escenas se dibujan en Canvas 2D a baja
  resolución lógica y se amplían con `image-rendering: pixelated`. Sin Three.js
  en el recorrido actual; sin peticiones externas en runtime.
- **Movimiento reducido**: con `prefers-reduced-motion`, las escenas dibujan un
  fotograma determinista y las transiciones se acortan.
- **Accesibilidad**: estructura semántica de secciones, riel con `aria-current`,
  pestañas del atardecer con `role="tab"` y navegación por flechas/Home/End,
  botones de sostener operables con puntero y Space/Enter, región
  `aria-live` para anuncios y foco visible.
- **Persistencia**: `src/story/storage.ts` sanea los datos locales (incluido
  `setBracelet`, que añade al frasco las conchas de la pulsera que falten).
- **Rendimiento**: una sola escena activa a la vez; `ResizeObserver` ajusta el
  backing store; las escenas se detienen al salir del capítulo.
- **Privacidad**: sin analytics, sin cookies, sin fuentes externas en runtime y
  sin autoplay.

---

## Créditos y licencias

- **Código, escenas pixel-art, avatar, conchas, pulsera, interfaz y textos**:
  Roberto Rico, 2026.
- **Motor de build**: Vite — MIT. **Lenguaje**: TypeScript — Apache-2.0.
- **QR**: `qrcode` — MIT.
- **Fuentes**: Instrument Serif — SIL OFL; JetBrains Mono — SIL OFL;
  Departure Mono — MIT (empaquetadas con `@fontsource`).
- **Rosa de texto (legado)**: porte y adaptación de
  [Rishisharma029/language-of-love](https://github.com/Rishisharma029/language-of-love)
  — MIT, © 2026 Rishi Sharma. Copia de la licencia en
  `src/rose/LICENSE-files/language-of-love.txt`. Incluye subconjuntos Noto
  (SIL OFL).
- **Corazón (legado)**: concepto `11-heart-matrix` de
  [sapozhkov/ascii-lab-public](https://github.com/sapozhkov/ascii-lab-public)
  — MIT; implementación propia en Canvas 2D.
- **Three.js** (solo legado de la rosa y el bloom) — MIT.
- **«So Fine» — Mint Condition**: reproducción privada, sin fines comerciales;
  revisar licencia antes de publicar el sitio abierto.

No se usó código ni arte de `dwcminh/ascii-art` (su licencia prohíbe el rework
con IA) ni de `ulip-point-lines` (sin licencia).

---

## Pendientes antes de publicarlo

- [ ] Elegir las canciones definitivas de la playlist y confirmar sus licencias.
- [ ] Definir el destino del QR futuro (`content.qr.url`) y probarlo en un
      teléfono real.
- [ ] Probar la experiencia completa en escritorio, tablet y el móvil de
      Mariana, con y sin movimiento reducido.
- [ ] Decidir el hosting y la URL pública.

Hecho con código y cariño.

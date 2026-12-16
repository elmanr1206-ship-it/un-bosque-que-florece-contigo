# SOLAZ

Una experiencia web privada, hecha a mano, para Mariana.

> Hay lugares que se quedan con uno. Este es el nuestro.

**SOLAZ** es un pequeño recorrido nocturno en seis momentos: una llamada que
empieza con «¿Aló?», el lago, un corazón de 15 000 partículas-luz con el
contador vivo de 93 días, un girasol en 3D, una carta y un código QR para
guardar el lugar. La estética mezcla dot-matrix, tipografía editorial y escenas
WebGL, con «So Fine» de Mint Condition como hilo sonoro.

---

## Cómo verlo

```bash
npm install
npm run dev
```

Abre `http://localhost:5173` y pulsa **[ contestar ]** (o cualquier tecla).
El primer clic desbloquea el audio del navegador.

Para generar la versión final:

```bash
npm run build
npm run preview
```

La carpeta `dist/` es estática y se puede publicar en cualquier hosting.

> Si `npm run dev` falla con `EMFILE: too many open files` (límite de
> descriptores del sistema, común en algunas laptops Linux), usa
> `npm run build && npm run preview`, o sube el límite con
> `ulimit -n 8192` antes de arrancar Vite.

---

## Guion

| # | Pantalla | Qué pasa |
|---|----------|----------|
| 00 | Llamada | Intro con «¿Aló?», caller ID y líneas de espera. Al contestar entra el audio y se revela el nombre. |
| 01 | Solaz | El lago de noche, recreado en dot-matrix a partir de una foto real, con parallax, estrellas, luciérnagas y un muelle en primer plano. |
| 02 | Latido | Corazón de 15 000 partículas que late al ritmo de la canción; contador vivo de días desde el 13·09·2026. |
| 03 | Girasol | Campo tridimensional de girasoles; la flor principal gira hacia el puntero. |
| 04 | Carta | Carta con aparición progresiva, posdata y firma. |
| 05 | Para ti | QR para guardar/compartir el lugar, botón de copiar link, créditos y «volver a verlo». |

También hay un easter egg: escribe `alo` (sin tilde) en cualquier momento.

---

## Lo que se puede editar

Casi todo vive en **`src/content.ts`**:

- **La carta** → `content.letter.body` (párrafos), `letter.ps`, `letter.signature`.
- **Fecha de inicio** → `content.meta.startDate` (`YYYY-MM-DD`).
- **Canción** → `content.song` y el archivo `public/audio/so-fine.mp3`.
- **Destino del QR** → `content.final.qrTarget`:
  - `'self'` (por defecto) usa la URL donde esté publicado, sin hash.
  - Una URL absoluta, por ejemplo `'https://...'`.
- **Mostrar la URL bajo el QR** → `content.final.showUrl`.
- **Textos de capítulos, botones y créditos** → el resto de `content.ts`.
- **Foto del lago** → `public/images/lake-night.jpg` (y sus versiones `1600` y `tiny`).
- **Colores y tipografías** → `src/styles/tokens.css`.
- **Título de la pestaña y metadatos** → `index.html`.

### Cambiar la carta

1. Abre `src/content.ts`.
2. Reemplaza los párrafos del borrador en `letter.body`.
3. Ajusta `letter.ps` y `letter.signature`.
4. Guarda: Vite recarga solo. No hace falta tocar nada más.

### Cambiar la canción

1. Reemplaza `public/audio/so-fine.mp3` por tu archivo.
2. Si cambia el nombre, actualiza `content.song.src` (`audio/mi-cancion.mp3`).
3. Ajusta `content.song.volume` si hace falta (0–1).

> La canción se reproduce en local y en un enlace privado, sin fines
> comerciales. Si el proyecto se hace público, conviene usar una canción con
> licencia compatible o mantener el enlace sin indexar.

### Cambiar el QR

- Por defecto apunta a la misma página: publícala primero y luego genera el QR
  desde la pantalla final; así el destino será el correcto.
- Si quieres que apunte a otro sitio (por ejemplo, una playlist privada o un
  álbum), pon la URL en `content.final.qrTarget`.

---

## Cómo publicarlo (privado)

La build usa rutas relativas (`base: './'`), así que funciona igual en la raíz
o en una subcarpeta.

### Netlify / Vercel

1. Conecta el repositorio o arrastra la carpeta `dist/` a Netlify Drop.
2. Build command: `npm run build`.
3. Publish directory: `dist`.
4. Si el plan lo permite, protege el sitio con contraseña o deja el enlace
   sin difundir. `index.html` ya incluye `noindex, nofollow`.

### GitHub Pages

1. Sube el contenido del proyecto a un repositorio.
2. `npm run build`.
3. Publica `dist/` en la rama `gh-pages` (o usa Actions).
4. El QR con `self` tomará automáticamente la URL de Pages.

### Servidor propio

Copia `dist/` a cualquier carpeta servida por Nginx, Caddy o similar. No
necesita backend.

---

## Desarrollo

```bash
npm test              # 26 tests (fechas, QR, contenido)
npm run test:coverage # cobertura de la lógica pura (100% líneas / 86% ramas)
npm run build         # tsc --noEmit + vite build
```

Estructura:

```
src/
├── content.ts          # textos, carta, canción, QR, fechas
├── main.ts             # flujo de pantallas, audio, teclado, easter egg
├── lib/
│   ├── audio.ts        # <audio> + Web Audio (nivel y bandas)
│   ├── days.ts         # contador por día calendario
│   ├── dom.ts          # helpers de DOM y portapapeles
│   └── qr.ts           # QR SVG y resolución del destino
├── scenes/
│   ├── base.ts         # renderer, bucle, puntero, ciclo de vida
│   ├── lake.ts         # shader dot-matrix del lago
│   ├── heart.ts        # partículas del corazón + bloom
│   └── sunflower.ts    # campo de girasoles + bloom
└── styles/             # tokens, base, intro, carta y final
```

### Notas técnicas

- **PC primero**: la composición está pensada para 16:9; en móvil cambia a
  vertical, con el texto del lago arriba y el corazón reducido para dejar
  respirar el contador. En horizontal bajo (teléfono girado) la intro, el
  título y el corazón se compactan para caber completos.
- **Movimiento reducido**: si el sistema pide `prefers-reduced-motion`, las
  transiciones se acortan y el contador aparece sin animación.
- **Audio**: el primer gesto (contestar o tecla) desbloquea el audio; el botón
  de la esquina silencia/activa y las barras reaccionan a la música.
- **Rendimiento**: DPR limitado, píxeles de partículas y escenas que se detienen
  al ocultar la pestaña o cambiar de capítulo.
- **Privacidad**: sin analytics, sin cookies, sin fuentes externas. Las
  tipografías van empaquetadas.

---

## Créditos y licencias

- **Código y escenas**: Roberto Rico, 2026.
- **Fotografía del lago**: Roberto Rico.
- **Motor 3D**: [Three.js](https://threejs.org/) — MIT.
- **QR**: [qrcode](https://github.com/soldair/node-qrcode) — MIT.
- **Instrument Serif** — SIL Open Font License.
- **Departure Mono** — MIT.
- **JetBrains Mono** — SIL Open Font License.
- **«So Fine» — Mint Condition**: reproducción privada, sin fines comerciales.

Las escenas y shaders son propios. No se usó código ni arte de repositorios con
licencias incompatibles.

---

## Pendientes antes de entregarlo

- [ ] Reemplazar el borrador de la carta por la versión definitiva.
- [ ] Confirmar el nombre **SOLAZ**.
- [ ] Escuchar la mezcla en el equipo donde se va a ver y ajustar `volume`.
- [ ] Publicar y comprobar el QR desde un teléfono real.
- [ ] Probar la experiencia completa en su móvil y en un portátil.
- [ ] Decidir si el enlace será privado con contraseña o solo «no indexado».

Hecho con código y cariño.

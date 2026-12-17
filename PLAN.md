# Plan: SOLAZ — regalo interactivo para Mariana

> **Estado v4 — 17-dic-2026 (vigente): «SOLAZ — dos orillas».**
> El prototipo BLOOM (v3: girasol + ASCII/película) y la rosa de 117 idiomas
> quedaron atrás como legado; se conservan compilando, pero el recorrido ya no
> los importa. Las secciones 1–7 de este documento quedan como registro de la
> exploración inicial; lo que sigue es lo implementado.
>
> **Concepto:** *SOLAZ* (descanso, consuelo, refugio) en **pixel-art de
> principio a fin**, romántico y tranquilo, ambientado en el lago nocturno de
> la Universidad del Magdalena y en Taganga.
>
> **Formato:** página pública (sin `noindex`), prioridad escritorio
> horizontal; móvil y tablet como soporte secundario. Sin backend. Scroll
> narrativo con una interacción real en cada parada y replay.
>
> **Narrativa (10 capítulos):** portada → llamada/avatar de Mariana → lago
> nocturno (4 destellos + calmar el agua) → hilo de luz por la costa (4
> waypoints) → Taganga (malecón, playa, cerros) → conchas (9 comunes + 3
> especiales + dorada opcional tras 3 saltos entre rocas) → pulsera (5 conchas,
> hilo y dije, persistente en escenas posteriores) → atardecer (mirador, playa,
> malecón; beso visual en la playa) → cierre visual sin carta ni confesión.
> Mariana es la única protagonista; el beso se sugiere con luz, encuadre y
> símbolos.
>
> **Stack real:** Vite 8 + TypeScript 7, Canvas 2D a baja resolución lógica
> escalado con `image-rendering: pixelated`, DOM/CSS para interfaz, sin
> framework de UI y sin peticiones externas en runtime. `qrcode` (MIT) para el
> QR futuro.
>
> **Dirección de arte:** pixel-art nocturno (azules profundos, luces cálidas)
> para el lago; hilo de luz sobre mapa de la costa; Taganga real (bahía en
> herradura, cerros secos, casas bajas, lanchas de colores, arena gruesa,
> malecón) y atardecer naranja/púrpura. Sin pelícanos, fogatas, tiquetes,
> Buenavista ni confesión.
>
> **Avatar y coleccionables:** avatar personalizable (peinado, color de pelo,
> piel, ropa y detalle); 13 conchas en total (12 para llenar el frasco + 1
> dorada opcional); pulsera de 5 conchas con hilo y dije; estado en
> `localStorage`.
>
> **Playlist local:** Dynamic Island de iPhone en pixel-art (sin logo Apple),
> sin autoplay, con soporte para varias canciones, volumen, progreso y hueco
> reservado para QR futuro (`content.qr.url = ''`). Pista de ejemplo: «So Fine»
> de Mint Condition (`public/audio/so-fine.mp3`), uso local/privado; revisar
> licencia antes de publicar abiertamente.
>
> **Legado que sigue compilando:** corazón de glifos, rosa de texto (117
> idiomas, porte MIT de `Rishisharma029/language-of-love`), girasol/BLOOM,
> lago estacional, `src/ascii/`, `public/textures/bloom`, `scripts/` y
> `bloom.html`. No se borran.
>
> **Pendientes antes de publicar:** confirmar canciones definitivas y sus
> licencias, definir `content.qr.url`, elegir hosting/URL pública y probar en
> el móvil de Mariana.
>
> **Cómo se ejecuta:** `npm run build` + `npm run preview` (o servir `dist/`);
> tests con `npm test`; cobertura con `npm run test:coverage`. El detalle de
> edición y estructura vive en `site/README.md`.

## 1. Resumen de la idea

Crear una **experiencia interactiva en el navegador** (HTML + CSS + JS + Canvas 2D) con estética **ASCII / pixel-art moderno**: fondo oscuro, tipografía monoespaciada, cuadrícula de caracteres con brillo suave, paleta corta y movimiento elegante. Se abre en el celular o en la computadora, se puede compartir con un link o código QR y, si se quiere, también se puede grabar como video vertical para WhatsApp/Instagram.

La referencia visual principal es el estilo de los reels revisados:

- **Tame Impala / denis.ascii**: oscuro, envolvente, con carácter y "moderno".
- **ascii.lab**: ASCII a color con degradados, brillo y composición tipo poster.
- **dwcminh.ascii / pixel-art**: escenas 2D con cuadrícula de puntos, estaciones y nostalgia.
- **toha.did / language-of-love**: flores 3D hechas de puntos o de texto, interactivas.
- **Imagen adjunta**: la escena del lago con el árbol y el filtro verde/VHS (crop de la escena de verano de `dwcminh.ascii`).

## 2. Formato recomendado: web primero, video opcional

| Opción | Ventajas | Desventajas | Uso recomendado |
| --- | --- | --- | --- |
| **Web interactiva** (HTML/CSS/JS + Canvas) | Se comparte con link/QR, funciona en celular y PC, interactiva, se puede actualizar | Requiere probar en móvil y publicar en GitHub Pages/Netlify | **Camino principal** |
| **Video MP4 vertical** (Python/JS + ffmpeg) | Llega directo por WhatsApp/IG, no depende de internet | No es interactivo; más lento de iterar | **Extra**: grabar la experiencia web o generar un clip con Python |

**Decisión:** construir primero la experiencia web y, al final, exportar un video vertical de 20–60 s con la misma escena si se quiere enviar directamente.

## 3. Concepto propuesto: "Para ti, en caracteres"

Una experiencia corta en capítulos, con estética nocturna moderna (negro cálido + rojo/ámbar tipo Tame Impala, o verde fósforo + crema, o azul medianoche + rosa; elegir una paleta).

1. **Intro / terminal**: pantalla negra con un pequeño "sistema" ASCII que escribe el nombre de ella y la fecha. Un toque para entrar.
2. **Capítulo 1 — Nuestro lugar**: escena pixel/dot-matrix en Canvas de un lugar significativo para ambos (lago con árbol y columpio, playa, ciudad, café, parque, etc.). Ciclo día → noche o las cuatro estaciones, con partículas (luciérnagas, hojas, nieve, lluvia) e interacción táctil (tocar genera ondas, viento o destellos).
3. **Capítulo 2 — Lo que siento**: un corazón o flor formada por texto ("te amo" en muchos idiomas, frases de ustedes, fechas, apodos) que se arma y late; alternativa: una habitación ASCII oscura que se llena de pétalos o luces en vez de arena.
4. **Capítulo 3 — Flores**: ramo 3D de flores point-line (estilo `ulip-point-lines`) que gira con el dedo/ratón, o una flor ASCII que florece al tocar.
5. **Final — Carta**: mensaje personal escrito con efecto máquina de escribir, firma y (opcional) música.

> Para no perderse: **primero haremos solo el Capítulo 1 como MVP** (una escena 9:16 con mensaje), lo veremos funcionando en el navegador y luego se agregan capítulos si gusta.

## 4. Stack técnico

- **Base principal:** HTML + CSS + JavaScript puro y `<canvas>` 2D. Sin frameworks ni instalación para ella: se abre en cualquier navegador.
- **Fuentes:** una monoespaciada con buen aspecto (JetBrains Mono, IBM Plex Mono o Space Mono). Se pueden descargar para que funcione sin internet.
- **Efectos visuales:** rejilla de caracteres con `fillText` en Canvas, `shadowBlur` para glow, paleta de 4–6 colores, scanlines/viñeta muy sutiles, movimiento con `requestAnimationFrame`.
- **3D opcional (Capítulo 3):** Three.js o WebGL puro, reutilizando ideas del repo de flores (solo si se decide incluir esa parte).
- **Publicación:** GitHub Pages, Netlify o Vercel (link + QR). También se puede abrir localmente con `python3 -m http.server`.
- **Exportar video (opcional):** capturar frames del Canvas (o renderizar en Python con NumPy/Pillow/OpenCV) y unir con `ffmpeg` en 1080×1920.
- **Alternativa Python** (si se prefiere video en vez de web): NumPy + Pillow/OpenCV o pygame-ce, como los renderers de `ascii.lab`.

## 5. Fases y tiempos estimados

| Fase | Qué se hace | Entregable | Tiempo aprox. |
| --- | --- | --- | --- |
| 0. Definir historia | Nombre, fecha/ocasión, lugar significativo, frases internas, paleta, música | Ficha de contenido | 15 min de conversación |
| 1. Base visual | Revisar repos y previews, elegir paleta, fuente, resolución de cuadrícula y efecto | Moodboard + decisiones | 1 sesión |
| 2. MVP | Escena 9:16 en Canvas con animación y mensaje; probar en escritorio y móvil | `index.html` funcionando | 1–2 sesiones |
| 3. Interacción y capítulos | Toque/scroll, 2–3 capítulos, transiciones, sonido opcional | Experiencia completa | 2–4 sesiones |
| 4. Personalización y pulido | Textos, detalles, responsive, accesibilidad (`prefers-reduced-motion`) | Versión final | 1 sesión |
| 5. Publicar y exportar | Deploy en GitHub Pages/Netlify, QR y MP4 vertical opcional | Link + video | 1 sesión |

## 6. Qué necesito de ti para arrancar

1. Nombre de ella (o cómo le dices) y cómo firmas tú.
2. Fecha u ocasión del regalo (¿cumpleaños, aniversario, San Valentín, sorpresa?).
3. Un lugar o recuerdo importante para representar en la escena (lago, playa, parque, ciudad, café, cuarto, etc.).
4. 2–3 frases, apodos o chistes internos que quieras incluir.
5. Paleta preferida: ¿rojo/ámbar estilo Tame Impala, verde fósforo/crema, azul/rosa, u otra?
6. ¿Quieres link interactivo, video para enviar, o ambos?
7. ¿Tienen una canción especial? (opcional; el audio se puede añadir al video o como botón de play en la web).

## 7. Buena práctica con los repos

- `sapozhkov/ascii-lab-public` es **MIT**: se puede usar y adaptar con atribución.
- `cloneyou/ulip-point-lines` no indica licencia: usarlo como referencia o pedir permiso al autor antes de publicarlo; para un regalo personal se puede usar con crédito.
- `dwcminh/ascii-art` tiene una licencia personal que **prohíbe expresamente** usarlo con IA o reescribirlo con IA; se puede enlazar para que tú lo ejecutes, pero este proyecto no reutilizará su código.
- Las recreaciones de `language-of-love` en GitHub son de la comunidad (una con licencia MIT); la de @arpita_techai no tiene repo oficial encontrado.

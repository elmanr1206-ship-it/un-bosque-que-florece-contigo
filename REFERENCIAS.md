# Referencias y repositorios (reels enviados + investigación)

> **Qué se usa finalmente (v4, 17-dic-2026): «SOLAZ — dos orillas».**
>
> - **Recorrido actual:** pixel-art propio de principio a fin en Canvas 2D
>   (lago nocturno, costa, Taganga, conchas, pulsera, atardecer, cierre,
>   obby y avatar de Mariana), interfaz DOM/CSS propia, Dynamic Island de
>   reproductor local y QR con **qrcode (MIT)**. Sin peticiones externas en
>   runtime; tipografías **Instrument Serif (OFL)**, **JetBrains Mono (OFL)**
>   y **Departure Mono (MIT)** empaquetadas con `@fontsource`. No se copiaron
>   literalmente las fotos del lago ni arte de terceros.
> - **Legado que se conserva compilando (no se importa en el recorrido):**
>   - **Rosa de texto (117 idiomas):** porte y adaptación de
>     [Rishisharma029/language-of-love](https://github.com/Rishisharma029/language-of-love)
>     (**MIT**, © 2026 Rishi Sharma). Licencia en
>     `site/src/rose/LICENSE-files/language-of-love.txt`; incluye
>     subconjuntos locales de **Noto Sans/Serif (OFL)**.
>   - **Corazón:** Canvas 2D propio inspirado en el concepto
>     `11-heart-matrix` de
>     [sapozhkov/ascii-lab-public](https://github.com/sapozhkov/ascii-lab-public)
>     (**MIT**); sin código ni arte copiados.
>   - **Lago estacional, girasol/BLOOM y utilidades ASCII** (experimentos
>     previos, dibujo propio).
> - **No se usó** código ni arte de `dwcminh/ascii-art` (su licencia personal
>   prohíbe el rework con IA) ni de `ulip-point-lines` (sin licencia).
>
> La canción de ejemplo «So Fine» (Mint Condition) se usa en local y en un
> enlace privado sin fines comerciales; revisar su licencia antes de publicar
> el sitio abierto. El detalle de la implementación está en `site/README.md` y
> `PLAN.md`.

## Reels enviados

| # | Reel | Creador | Qué muestra / técnica | Repo oficial o equivalente | Licencia / notas |
| --- | --- | --- | --- | --- | --- |
| 1 | [Dgh6WGWSBXl](https://www.instagram.com/reel/Dgh6WGWSBXl/) | Toha (`toha.did`) | Ramo de flores 3D hecho de puntos y líneas en HTML/WebGL. Interactivo. | [cloneyou/ulip-point-lines](https://github.com/cloneyou/ulip-point-lines) — archivos `botanical-point-lines.html`, `tulip.html`, `pinkblue.html` | Sin licencia. Clon local en `repos/ulip-point-lines/`. Es el repo que pasaste; parece distribución del canal del creador. Crédito a Toha. |
| 2 | [DgZTYmzB4i-](https://www.instagram.com/reel/DgZTYmzB4i-/) | `dwcminh.ascii` | Escena pixel-art/dot-matrix de árbol con columpio y lago a través de las estaciones. Python + NumPy/pygame-ce. La imagen que adjuntaste es la escena de verano con filtro verde. | [dwcminh/ascii-art](https://github.com/dwcminh/ascii-art) — tiene FIELD, FLOWER-BOUQUET, HEART, ROSE-BOUQUET, POOLROOMS, UNIVERSE, etc. **No está aún la escena LAGO/LAKESIDE** (repo actualizado al 15-dic-2026). | Licencia personal: uso personal/no comercial, permite ejecutar y tweakear, **prohíbe usar el código o el arte con IA/rework**. Solo enlace; no clonado en el proyecto. |
| 3 | [DgSvRL2IqWI](https://www.instagram.com/reel/DgSvRL2IqWI/) | `ascii.lab` | Bosque ASCII con rayos de sol, niebla y un pájaro planeando. Python + C++ ray tracer + render a terminal/MP4. | [sapozhkov/ascii-lab-public](https://github.com/sapozhkov/ascii-lab-public) — carpeta `05-bird-canopy/` es exactamente ese reel. Incluye 12 escenas interactivas/renders: `11-heart-matrix` (corazón ASCII + "LOVE YOU"), `06-four-seasons`, `04-lotus`, `02-jellyfish-heart`, etc. | **MIT** (¡la mejor base!). Clon parcial en `repos/ascii-lab-public/`. Galería: https://sapozhkov.github.io/ascii-lab-public/ |
| 4 | [DgkqskuN82R](https://www.instagram.com/reel/DgkqskuN82R/) | `denis.ascii` | Habitación roja ASCII que se llena de arena, inspirada en Tame Impala. Python, a color por caracteres. Estética oscura/moderna. | No se encontró repo público. El creador tiene herramientas en [asciistudio.art](https://asciistudio.art/) (generador ASCII/dot para foto o video). | Código no público. Se puede recrear el concepto con código original. |
| 5 | [Dg7dPisRc1I](https://www.instagram.com/reel/Dg7dPisRc1I/) | `arpita_techai` | Flor 3D hecha de texto: "te amo" / "I love you" en 117 idiomas (22,186 frases). React + Three.js + GLSL. Archivos mostrados: `languageData.json`, `petalCoordinates.js`, `wordShaders.js`. | Sin repo oficial; pide "Comment Hii for code". Recreaciones de la comunidad (creadas el 15-dic-2026): [Rishisharma029/language-of-love](https://github.com/Rishisharma029/language-of-love) (MIT), [0x90-codes/language-of-love](https://github.com/0x90-codes/language-of-love), [DevilRexxx/language-of-love](https://github.com/DevilRexxx/language-of-love). | La recreación MIT está clonada en `repos/language-of-love/` y **adaptada** en `site/src/rose/` (con atribución y licencia MIT). No es código oficial de la creadora. |
| 6 | [Dg8DpWQoOtq](https://www.instagram.com/reel/Dg8DpWQoOtq/) | `_di_piero_` (Vitalii Liashenko) | Flor higanbana / lycoris roja con líneas y partículas en WebGL2 puro, en un solo archivo `lycoris.html`. El creador dice "code on GitHub, link in bio". | No se encontró el GitHub público desde aquí (el link está en su bio de Instagram). Repos parecidos: [Elysian-x-ai/other-shore-lycoris](https://github.com/Elysian-x-ai/other-shore-lycoris) (Three.js, MIT), [cupidbity/spiderlily](https://github.com/cupidbity/spiderlily) (interactivo con MediaPipe, sin licencia). | Pedirle a él el link de su bio si se quiere el original. |
| 7 | [DgpSLGwOdiS](https://www.instagram.com/reel/DgpSLGwOdiS/) | `code._flora` | Gatito pixel/ASCII haciendo un corazón con las manos; HTML/JS local (`Code Flora — Cat ASCII`). | No se encontró repo público. | Se puede hacer una versión propia (pixel-art/ASCII desde imagen o dibujada por código). |

## Repos extra investigados (base visual)

| Repo / recurso | Qué aporta | Licencia | Notas |
| --- | --- | --- | --- |
| [sapozhkov/ascii-lab-public](https://github.com/sapozhkov/ascii-lab-public) | 12 escenas ASCII procedurales con render a terminal/PNG/MP4; paletas y composición modernas | MIT | **Recomendado como base/referencia principal** |
| [metaory/ascii-lab](https://github.com/metaory/ascii-lab) | Efectos ASCII experimentales en JavaScript para navegador | MIT | Demo: https://metaory.github.io/ascii-lab |
| [humanbydefinition/awesome-textmode](https://github.com/humanbydefinition/awesome-textmode) | Lista curada de herramientas/recursos textmode y ASCII | CC0 | Para explorar más estilos y librerías |
| [cloneyou/ulip-point-lines](https://github.com/cloneyou/ulip-point-lines) | Flores 3D point-line en 3 HTML autocontenidos (ramo, tulipán, lily garden) | Sin licencia | Referencia para el capítulo de flores 3D |
| [Rishisharma029/language-of-love](https://github.com/Rishisharma029/language-of-love) | Flor 3D de texto "I love you" en 117 idiomas (React + Three.js + GLSL) | MIT | Recreación de la idea de @arpita_techai; **base adaptada** de la rosa de SOLAZ |
| [dwcminh/ascii-art](https://github.com/dwcminh/ascii-art) | Escenas ASCII/pixel con glow y temáticas (HEART, FLOWER-BOUQUET, POOLROOMS, UNIVERSE...) | Personal, no comercial; **prohíbe uso con IA/rework** | Solo ejecutable por el usuario; no se usa en el código del regalo |
| [asciistudio.art](https://asciistudio.art/studio) | Generador online de ASCII/dot art desde foto o video (de denis.ascii) | Web | Útil para prototipar retratos/escenas |
| [cupidbity/spiderlily](https://github.com/cupidbity/spiderlily) | Flor spider lily interactiva con seguimiento de manos (MediaPipe) | Sin licencia | Referencia de interacción |
| [Elysian-x-ai/other-shore-lycoris](https://github.com/Elysian-x-ai/other-shore-lycoris) | Jardín de lycoris rojas en Three.js, offline | MIT | Referencia 3D |

## Archivos locales

- `repos/ascii-lab-public/` — clon parcial (MIT): `05-bird-canopy`, `11-heart-matrix`, `06-four-seasons`, `04-lotus`, `02-jellyfish-heart`.
- `repos/ulip-point-lines/` — HTML del ramo de flores (Toha).
- `repos/language-of-love/` — recreación MIT de la flor de texto.
- `referencias/reels/` — hojas de contacto (frames) de los 7 reels.
- `referencias/previews/` — previews de escenas de ascii.lab.

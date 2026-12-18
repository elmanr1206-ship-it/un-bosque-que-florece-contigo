# AGENTS.md — Tres IAs en paralelo · «Un bosque que florece contigo»

**Proyecto:** regalo web pixel-art para Mariana. La superficie activa es `site/regalo/` («Un bosque que florece contigo»): un lienzo lógico de 384×216 px (Canvas 2D, pixel-art sin suavizado) con bosque, arroyo, flora/fauna, ciclo de hora × época × clima, brújula e isla de música.

**Objetivo del equipo:** acercar `site/regalo/` a la imagen de referencia sin romper interacciones, accesibilidad, rendimiento ni el resto de la app, con **tres IAs editando a la vez sin pisarse**.

> Este archivo es vinculante para las tres IAs. Léelo entero antes de editar. Si el usuario da una orden que contradice este protocolo, obedece al usuario y anota el cambio en `.agents/board.md` y `.agents/contracts.md` para que las demás lo sepan.

---

## 0. Arranque en 60 segundos

Cada IA, al empezar una sesión:

1. **Identifica tu rol**: `ia1-escena`, `ia2-vida` o `ia3-interfaz-qa`. Si el usuario no te asignó uno, toma el primer rol libre (sin `role-<ia>.lock` en `.agents/locks/`) y regístralo.
2. **Lee en este orden**: este archivo → `.agents/contracts.md` → `.agents/board.md` → `.agents/status/ia1-escena.md`, `ia2-vida.md`, `ia3-interfaz-qa.md`.
3. **Comprueba tu árbol**: `git status --short`, rama y worktree. Si hay cambios ajenos en archivos que pensabas tocar, no los reviertas ni los incluyas en tus commits: anótalo en el tablero y elige otra tarea.
4. **Registra tu estado** en `.agents/status/<tu-ia>.md` con fecha ISO (`date -Iseconds`), rama/worktree, tarea actual y archivos que vas a tocar, **antes** de editar.
5. **Toma lock** solo para recursos compartidos (ver §3). El trabajo normal sobre tus propios archivos no necesita lock.

La carpeta de coordinación compartida es **`/home/rpalencia/regalo-novia/.agents/`** (ignorada por git vía `.git/info/exclude`). Úsala siempre por ruta absoluta, también desde worktrees. No la commitees ni guardes secretos en ella.

---

## 1. Contexto operativo

### Superficie activa y referencia
- Código activo: `site/regalo/` → `index.html`, `regalo.css`, `paletas.js`, `mundo.js`, `bosque-base.js` (base de píxeles), `escena-anclas.js` (si existe), `vida.js`, `brujula.js`, `isla.js`, `regalo.js`, `fuentes/`.
- Imagen de referencia a igualar: `/home/rpalencia/Descargas/WhatsApp Image 2026-12-18 at 1.39.58 PM.jpeg` (2688×1512 = 7× el lienzo lógico 384×216). **No la copies al repo**; extrae crops/tablas de color en `/tmp/opencode/ref/`.
- `PLAN.md`, `REFERENCIAS.md` y `site/README.md` describen la app antigua SOLAZ v4 y pueden estar desactualizados para `site/regalo/`. La fuente de verdad es el código de `site/regalo/` + este archivo + `.agents/contracts.md`.

### Comandos (desde `site/`)
```sh
cd /home/rpalencia/regalo-novia/site
npm run dev                 # Vite en http://127.0.0.1:5173/regalo/ (usa -- --port 5174 --strictPort en worktrees)
npm test                    # Vitest; línea base: 9 archivos, 59/59 tests
npm run build               # tsc --noEmit && vite build
node --check regalo/<archivo>.js   # comprobación sintáctica rápida tras cada edición JS
```

### Reglas duras del producto
- **Solo español** en la UI. Texto visible permitido únicamente en el HUD y, al expandir la isla, el rótulo `So Fine · Mint Condition` y controles. La isla en reposo **no muestra ni una palabra**; nunca hay autoplay.
- **Sin scrollbars ni desbordes** en ninguna ventana (probar 1440×810, 390×844, 768×1024). Lienzo nítido (`imageSmoothingEnabled = false`).
- Comportamiento real por hora; la URL de QA admite `?still=1`, `?fade=0`, `?hora=<0-23>`, `?epoca=brisa|remanso|seca|lluvia`, `?clima=despejado|llovizna|aguacero|niebla|rafaga`, `?sesgo=nino|nina`, `?pinned`.
- **Interacciones que deben seguir funcionando** (API `window.REGALO.vida`, `pointerDown`):
  - setas → esporas (`sporesOn` sube, `puff=1`; `kind 0`);
  - estrella → esporas `kind 2`;
  - agua → ondas (`ringsOn` sube) + pez que cambia `dart`;
  - rana cuando `rain > 0.3`;
  - luciérnagas → baile (`flyState.dance=1`).
- `prefers-reduced-motion: reduce` ⇒ `speed=0` y sin animaciones de interfaz.
- Sin recursos externos en runtime, sin analítica, sin secretos, sin `console.log` en código nuevo.
- **No tocar** `site/src/**` (incluida `site/src/ui/island.ts`), `site/propuestas/**` (incluida `site/propuestas/scenes/arroyo.js`), `site/index.html` ni `site/bloom.html` salvo tarea explícita y registro en `.agents/contracts.md`. Los 59 tests existentes deben seguir pasando.
- Persistencia actual en `localStorage` (isla/preferencias) debe seguir funcionando.

### Línea base QA (18-dic-2026, HEAD `4a5dbd2`)
- `npm test`: **59/59**.
- MAE global contra la referencia (1440×810, `?still=1&fade=0&hora=14&epoca=brisa&clima=despejado`): **18.92/255**. Peores zonas: piedra musgosa 45.33, HUD 37.00, ciervo 35.06, arroyo medio 34.02, hongos rojos 28.99, arroyo alto 28.62, puente 28.00.
- Interacciones: setas 0→6 esporas, agua 0→2 ondas + pez, luciérnaga `dance=1`; móvil 390×844 y 768×1024 sin scroll; reduced `speed=0`.
- Perf headless (1440×810, 4 s tras `resetPerf()`): **60 frames**, `avgDrawMs=4.67`. Medir siempre en condiciones comparables y con `qa.lock`.
- Detalle completo y herramientas: `.agents/qa/BASELINE.md`, `.agents/qa/compare.py`, `.agents/qa/qa-regalo.cjs`, `.agents/qa/shot.cjs`.

---

## 2. Tres roles con propiedad exclusiva de archivos

**Regla de oro: un archivo tiene una sola dueña.** Nadie edita, formatea, renombra ni borra archivos de otra IA. Si necesitas un cambio en un archivo ajeno, abre una petición en `.agents/requests/` (§3) y trabaja mientras en otra cosa.

| Rol / ID | Propiedad exclusiva (solo esta IA edita) | Responsabilidad |
|---|---|---|
| **IA 1 — Escena y luz** · `ia1-escena` | `site/regalo/bosque-base.js`, `site/regalo/escena-anclas.js` (si existe), `site/regalo/paletas.js`, `site/regalo/mundo.js`, `site/regalo/escena-*.js`, `site/tests/escena-*.test.mjs` | Reproducir la composición pixel-art de la referencia (base de píxeles, paleta, cielo, claro, arroyo, puente, piedra, hongos, dosel); gradación de hora/época/clima; publicar las anclas lógicas de la escena. |
| **IA 2 — Vida e interacción** · `ia2-vida` | `site/regalo/vida.js`, `site/regalo/vida-*.js`, `site/tests/vida-*.test.mjs` | Flora y fauna animada (hojas, flores, mariposa, ardilla, ciervo, pez, rana, luciérnagas, polen, sombras/reflejos), partículas y gestos; recolocar según las anclas de IA 1; preservar API y las 5 interacciones. |
| **IA 3 — Interfaz, integración y QA** · `ia3-interfaz-qa` | `site/regalo/isla.js`, `site/regalo/brujula.js`, `site/regalo/regalo.js`, `site/regalo/regalo.css`, `site/regalo/index.html`, `site/regalo/fuentes/*`, `site/scripts/qa/*`, `site/tests/interfaz-*.test.mjs`, `site/tests/regresion-*.test.mjs` | HUD/cápsula y textos de la isla, brújula, shell CSS/HTML, cableado de scripts y bucle principal, tests de UI/regresión, arnés QA, **integradora** de ramas y reportera de QA. |

### Reglas complementarias de propiedad
- **Archivos nuevos**: se registran en `.agents/contracts.md` con su dueña antes de crearlos. Prohibido crear archivos "compartidos" sin dueña única.
- **Tests nuevos de regalo**: `site/tests/<área>-*.test.mjs` (Vitest los ejecuta; al ser `.mjs` no los tensiona `tsc`). Cada IA escribe y mantiene los de su área. Los 59 tests de `site/src/**/*.test.ts` son de solo lectura salvo tarea explícita.
- **Configuración compartida** (`site/package.json`, `package-lock.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`): solo IA 3 y solo si es imprescindible; requiere lock `deps.lock` y aviso en el tablero.
- **`site/regalo/index.html` y `site/regalo/regalo.js`** son de IA 3. IA 1/IA 2 piden ahí el cableado de módulos nuevos (`<script src="bosque-base.js">`, `escena-anclas.js`, etc.) mediante petición; IA 1/IA 2 dejan su módulo funcionando aunque el cableado aún no esté (o esperan la petición resuelta antes de dar la tarea por hecha).
- **Anclas de escena (contrato crítico IA 1 → IA 2)**: IA 1 publica en `.agents/contracts.md` (sección «Anclas») las coordenadas lógicas 384×216 de arroyo (polígono/centro), setas, piedra musgosa, tronco, pradera, zonas de luciérnagas y rana. Si se acuerda un módulo runtime `site/regalo/escena-anclas.js` (propiedad IA 1, expone `window.REGALO.anclas`), IA 3 lo carga antes de `vida.js`; IA 2 consume esas anclas en vez de duplicar coordenadas.
- **`AGENTS.md` y `.agents/`**: los lee todo el mundo; solo IA 3 (o el usuario) los modifica. Las decisiones van en archivos separados `.agents/decisions/NNN-*.md` para no chocar al escribir.

---

## 3. Coordinación sin pisarse (`.agents/`)

```
/home/rpalencia/regalo-novia/.agents/
├── README.md            # resumen del protocolo
├── board.md             # tablero de tareas (fuente de verdad del trabajo)
├── contracts.md         # propiedad de archivos, interfaces y anclas
├── status/<ia>.md       # estado, heartbeat y handoff de cada IA
├── requests/REQ-*.md    # peticiones entre dueñas de archivos
├── reports/qa-*.md      # informes de QA con evidencia
├── decisions/NNN-*.md   # decisiones/ADR breves (un archivo por decisión)
├── locks/               # candados atómicos (mkdir)
└── qa/                  # herramientas y línea base (BASELINE.md, compare.py, qa-regalo.cjs, shot.cjs)
```

### Tareas
- Toda tarea vive en `.agents/board.md` con ID `T-XX`, dueña, archivos, criterio de aceptación y evidencia.
- Estados: `Backlog` → `Tomada` → `En curso` → `Lista para revisar` → `En integración` → `Integrada` (o `Bloqueada`).
- Una IA toma una tarea como máximo a la vez en `En curso` (puede tener otra en `Lista para revisar` esperando integración). Actualiza el tablero al cambiar de estado.

### Candados (solo recursos compartidos)
Crear un lock es atómico con `mkdir`; dentro va `owner.json`. Si `mkdir` falla, el lock está ocupado: no esperes en bucle; sigue con otra tarea o pide en el tablero.

```sh
AG=/home/rpalencia/regalo-novia/.agents
mkdir "$AG/locks/qa.lock" && \
  printf '{"ia":"ia3-interfaz-qa","task":"T-06","at":"%s","ttl_min":30}\n' "$(date -Iseconds)" > "$AG/locks/qa.lock/owner.json"
# ... y al terminar, solo si es tuyo:
rm -rf "$AG/locks/qa.lock"
```

Locks definidos:
- `role-<ia>.lock` — reserva de rol en el arranque (se libera al soltar el rol: `status` en `libre`).
- `board.lock` — edición breve de `board.md` o `contracts.md` (crear con `mkdir`, editar, soltar en el mismo paso).
- `qa.lock` — Puppeteer/capturas/perf/comparación y, en árbol compartido, `npm run build` y `npm test`. **Nunca dos sesiones de Chrome/Puppeteer a la vez** (falsea el rendimiento y mezcla capturas).
- `integracion.lock` — merges, commits en `integracion`/`master`, fast-forward y operaciones de historial.
- `deps.lock` — cambios en `package.json`, configs o instalación de dependencias.
- En **Modo B (árbol compartido)**, además: `file-<ruta-aplanada>.lock` antes de editar cada archivo (aunque seas su dueña), porque otra IA podría estar ejecutando tests/capturas sobre ese árbol.

**Locks huérfanos**: si un lock lleva >45 min (o el `status` de su dueña >20 min sin heartbeat), cualquier IA puede reclamarlo tras comprobar que no hay actividad reciente de archivos y dejando nota en `.agents/board.md`.

### Peticiones entre IAs
Formato en `.agents/requests/REQ-<n>-<de>-a-<para>.md`:

```markdown
# REQ-03 · ia1-escena → ia3-interfaz-qa
- Archivo(s): site/regalo/index.html
- Cambio solicitado: añadir <script src="bosque-base.js"></script> antes de paletas.js
- Motivo: paletas.js lee la base embebida de bosque-base.js
- Bloquea: T-01
- Estado: abierta   # abierta | aceptada | hecha | rechazada
- Respuesta: (la dueña la rellena con commit y evidencia)
```

La dueña responde en el mismo archivo y actualiza el tablero. Quien pide no toca el archivo ajeno.

### Comunicación
- La comunicación oficial es `.agents/`. No asumas que otra IA leyó tu conversación.
- Si te bloqueas, marca la tarea `Bloqueada`, escribe la petición y sigue con otra tarea de tu propiedad. No toques archivos ajenos «para desbloquear».
- Encuentras un bug en archivo ajeno: abre petición con evidencia exacta (`archivo:línea`, captura, comando y salida). No lo arregles tú.
- Heartbeat: actualiza tu `status` al empezar/terminar cada paso relevante (y al menos cada ~10 min de trabajo activo).

### Plantilla de `status/<ia>.md`
```markdown
# ia1-escena
Estado: activa | pausada | bloqueada | libre
Actualizado: 2026-12-18T14:30:00-05:00
Rama/worktree: ia/escena @ /home/rpalencia/regalo-novia-wt/ia1
Tarea actual: T-01 — Escena base fiel a la referencia
Archivos en edición: site/regalo/bosque-base.js, site/regalo/paletas.js
Hecho: ...
Siguiente paso: ...
Bloqueos: ...
Evidencia: ...
```

---

## 4. Modo A (recomendado): worktrees aislados + rama de integración

Cada IA trabaja en su propio worktree y rama; así nadie pisa archivos ni tests de otra. **Requisito**: `AGENTS.md` debe estar en el commit de `master` desde el que se crean los worktrees. Si aún no está commiteado, cópialo a cada worktree desde `/home/rpalencia/regalo-novia/AGENTS.md` (o pide a IA 3 que lo añada a `master`).

```sh
cd /home/rpalencia/regalo-novia
mkdir -p ../regalo-novia-wt
git worktree add ../regalo-novia-wt/ia1 -b ia/escena master
git worktree add ../regalo-novia-wt/ia2 -b ia/vida master
git worktree add ../regalo-novia-wt/ia3 -b ia/interfaz-qa master

# En cada worktree, una sola vez:
cd /home/rpalencia/regalo-novia-wt/ia1/site && npm ci
```

- **Ramas**: `ia/escena`, `ia/vida`, `ia/interfaz-qa`. Cada IA commitea solo en su rama y con `git add <rutas propias>` explícito.
- **Puertos Vite** (sin choques): IA 1 → `5174`, IA 2 → `5175`, IA 3 (y su rama `integracion`) → `5176`; checkout principal (`master`) → `5173`. Lanza `npm run dev -- --port 517N --strictPort` desde el `site/` de tu worktree.
- **Checkout principal `/home/rpalencia/regalo-novia`**: no se usa para editar durante el trabajo simultáneo; queda para coordinación (`.agents/`) y para que IA 3 mueva `master` cuando corresponda.
- **Integración (IA 3)** en su worktree, con `integracion.lock`:
  ```sh
  git switch -c integracion master        # si ya existe: git switch integracion && git merge --ff-only master (solo en el worktree de IA 3 y con el árbol limpio)
  git merge --no-ff ia/escena -m "merge: ia/escena en integracion"
  git merge --no-ff ia/vida -m "merge: ia/vida en integracion"
  git merge --no-ff ia/interfaz-qa -m "merge: ia/interfaz-qa en integracion"
  ```
  Tras cada merge o al final: levantar Vite en `5176` y correr el **gate QA completo** (§7). Si falla, informe en `.agents/reports/` y petición a la dueña; no se toca su código.
- **Conflicto de merge**: IA 3 no resuelve por su cuenta cambios en archivos de otra dueña. Abre petición con el conflicto exacto; la dueña hace `git merge integracion` en su rama, resuelve solo sus archivos y avisa. IA 3 reintenta.
- **`master`**: solo se fast-forwardea con `integracion` verde, checkout principal limpio y autorización explícita del usuario/tablero:
  ```sh
  cd /home/rpalencia/regalo-novia && git status --short   # debe estar limpio
  git merge --ff-only integracion
  ```
  Por defecto, si no hay autorización, IA 3 deja `integracion` verde y lo reporta. Nunca `push`, `rebase` ni `reset --hard` sobre ramas compartidas sin pedirlo.

---

## 5. Modo B (respaldo): mismo árbol de trabajo

Si las tres sesiones abren `/home/rpalencia/regalo-novia` sin worktrees:

1. La propiedad exclusiva de archivos se cumple igual de estricta. **Además**, toma `file-<ruta-aplanada>.lock` en `.agents/locks/` antes de editar cualquier archivo y suéltalo al terminar de guardarlo.
2. Serializa pruebas y QA con `qa.lock`: no lances `npm test`, `npm run build`, Puppeteer ni perf mientras otra IA esté escribiendo archivos o tenga `qa.lock`. No ejecutes capturas mientras se edita (capturarías estados a medias).
3. **Commits en árbol compartido**: solo IA 3 commitea, y solo cuando el árbol esté estable y verde; las demás dejan sus cambios y lo piden en el tablero. Si el usuario pide commit a otra IA, debe usar `git add` explícito de sus rutas propias y verificar `git diff --cached --name-only` antes.
4. Prohibido en árbol compartido: `git add -A`, `git add .`, `git commit -a`, `git checkout -- .`, `git restore .`, `git reset --hard`, `git clean -fd`, `git stash`, formatear/reformatear todo el repo o borrar archivos ajenos.
5. Si `npm test` falla en un archivo que no es tuyo, no lo arregles: repórtalo a su dueña con la salida exacta.

---

## 6. Flujo de trabajo y Definition of Done

### Ciclo por tarea
1. **Tomar**: elige tarea de `Backlog` en tu área (o créala con IA 3/usuario). Pasa a `Tomada`/`En curso` y escribe tu `status`.
2. **Plan corto** (≤10 líneas en `status`): qué vas a cambiar y en qué archivos. Si cambias una interfaz compartida → primero `.agents/contracts.md`; si necesitas archivo ajeno → petición.
3. **Implementar** en commits pequeños y atómicos. Tras cada edición de `.js`: `node --check`. Solo archivos propios.
4. **Verificar en local** según el área (ver §7): sintaxis, tests propios, captura+diff si es visual, interacciones si toca vida/isla/bucle.
5. **Handoff**: estado `Lista para revisar`; en `status` y tablero: rama, commit SHA, archivos, comandos ejecutados, resultados y rutas de capturas. En Modo A, IA 3 integra tu rama.
6. **QA de integración (IA 3)**: merge a `integracion`, gate completo, informe en `.agents/reports/qa-<fecha>-<sha>.md`. Si pasa y hay autorización, fast-forward a `master`; si no, reabrir tarea/petición a la dueña con evidencia.

### Definition of Done (todas las tareas)
- [ ] Solo se editaron archivos propios; archivos nuevos registrados en `contracts.md`.
- [ ] `node --check` OK en cada `.js` tocado; sin `console.log` ni depuración olvidada; sin secretos.
- [ ] `npm test` pasa (59/59 base + tests nuevos del área) y `npm run build` pasa si se tocó HTML/CSS/config/TS o antes de integrar.
- [ ] Sin errores de consola/página (se permite únicamente el `ERR_ABORTED` esperado de `audio/so-fine.mp3`).
- [ ] Interacciones preservadas si el cambio toca `vida.js`, `isla.js` o `regalo.js`.
- [ ] Sin scroll/desbordes en 1440×810, 390×844, 768×1024; `prefers-reduced-motion` ⇒ `speed=0`.
- [ ] Si es visual: informe antes/después de MAE global y por regiones; el MAE global no debe empeorar respecto a la línea base (18.92) salvo tarea ajena a la fidelidad y justificada en el reporte.
- [ ] Rendimiento headless comparable o mejor que la línea base (60 frames/4 s, `avgDrawMs≈4.67` en el mismo entorno y con `qa.lock`); regresión >20% requiere justificación y visto bueno de IA 3.
- [ ] Tablero, `status` y evidencia actualizados; commit con mensaje convencional e ID de tarea.

---

## 7. QA: comandos, métricas y criterios

Herramientas persistentes en `/home/rpalencia/regalo-novia/.agents/qa/` (no se commitean). Define `QA_BASE` con la URL completa hasta `/regalo/` (incluye la barra final). Ejemplo con IA 3 en el puerto `5176` (cada IA usa el suyo: 5174 / 5175 / 5176):

```sh
AG=/home/rpalencia/regalo-novia/.agents
# Captura de un estado
QA_BASE=http://127.0.0.1:5176/regalo/ node "$AG/qa/shot.cjs" \
  "still=1&fade=0&hora=14&epoca=brisa&clima=despejado" \
  /tmp/opencode/qa/ia3-T06-antes.png 1440 810 1200

# Comparación con la referencia (MAE global + regiones)
python3 "$AG/qa/compare.py" /tmp/opencode/qa/ia3-T06-antes.png \
  "/home/rpalencia/Descargas/WhatsApp Image 2026-12-18 at 1.39.58 PM.jpeg" \
  /tmp/opencode/qa/ia3-T06-antes-diff

# Batería funcional: 9 estados + interacciones + móvil + reduced-motion
mkdir -p /tmp/opencode/qa/ia3-T06
QA_BASE=http://127.0.0.1:5176/regalo/ node "$AG/qa/qa-regalo.cjs" \
  --states --interact --reduced --mobile --out /tmp/opencode/qa/ia3-T06

# Rendimiento (con qa.lock tomado; sin otro Chrome/Vite pesado a la vez)
QA_BASE=http://127.0.0.1:5176/regalo/ node "$AG/qa/qa-regalo.cjs" \
  --perf --out /tmp/opencode/qa/ia3-T06
```

Guardas capturas e informes en `/tmp/opencode/qa/` o `.agents/reports/` (nunca en el repo). Los resultados de QA se copian como resumen en `.agents/reports/qa-<AAAAMMDD-HHMM>-<sha>.md`.

Interpretación rápida de `qa-regalo.cjs`:
- `screens[].errors` debe estar vacío; `scroll` debe cumplir `sw<=iw` y `sh<=ih`.
- `interactions.mushroom.after > before`, `water.ringsAfter > ringsBefore`, `firefly.after` con `"dance":1`.
- `reduced.reducedCfg === 0`.
- `perf.perf.frames` y `avgDrawMs` se comparan con la línea base; mide siempre con `qa.lock` y sin otras tareas pesadas.

Tareas visuales: comparar también los estados de `--states` (día, mañana, atardecer, noche, madrugada, lluvia, llovizna, niebla, ráfaga) para no mejorar solo el estado por defecto rompiendo luz/clima.

---

## 8. Git y commits

- Mensajes convencionales: `feat(regalo/escena): ...`, `fix(regalo/vida): ...`, `feat(regalo/interfaz): ...`, `test(regalo): ...`, `docs(agents): ...`. Incluye `[T-XX]` en el cuerpo.
- `git add <archivos propios>` explícito; antes de commitear: `git diff --cached --name-only` (solo archivos propios) y `git diff --stat`.
- No commitear: `.agents/`, capturas, `site/node_modules`, `site/coverage`, `site/dist`, la imagen de referencia, archivos temporales de `/tmp`.
- No `push`, no `--force`, no reescribir historial compartido sin autorización explícita.
- Antes de integrar: `git status --short` limpio en tu worktree y rama actualizada con `master` (merge de `master` en tu rama si hace falta; nunca rebase de ramas ya integradas).

---

## 9. Resolución de conflictos y escalado

1. **Dos IAs quieren el mismo archivo**: gana la dueña actual; la otra abre petición. Transferir propiedad solo se hace escribiendo en `.agents/contracts.md` + nota en tablero + entrega de lock si existe.
2. **Conflicto de merge**: lo resuelve la dueña del archivo en su rama; IA 3 coordina y no reinterpreta cambios ajenos.
3. **Bloqueo >20 min**: marca `Bloqueada` en tablero y `status`, con el motivo exacto; IA 3 triagea y reasigna tareas de `Backlog` que no toquen archivos en disputa.
4. **Decisión técnica/trade-off**: archivo breve en `.agents/decisions/NNN-titulo.md` (contexto, decisión, alternativas, consecuencias); actualiza `contracts.md` si cambia una interfaz.
5. **Conflicto con el usuario**: manda el usuario; se registra el cambio de contrato para que las demás no sigan el protocolo viejo.

---

## 10. Tablero inicial y reparto sugerido

El tablero arranca en `.agents/board.md` con estas tareas en `Backlog` (ajústalas al estado real del repo al empezar; si una tarea ya está hecha en `master`, ciérrala con evidencia):

- **T-01 · ia1-escena** — Base pixel-art fiel a la referencia (`bosque-base.js` + integración en `paletas.js`). Criterio: MAE global < 18.92 y mejora visible en piedra, ciervo, arroyo, dosel, hongos y puente; resto de estados sin romperse.
- **T-02 · ia1-escena** — Publicar anclas lógicas (arroyo, setas, piedra, tronco, pradera, luciérnagas, rana) en `.agents/contracts.md` (o `escena-anclas.js`).
- **T-03 · ia2-vida** — Recolocar flora/fauna y efectos sobre las anclas nuevas de T-02; preservar las 5 interacciones y la API `REGALO.vida`.
- **T-04 · ia3-interfaz-qa** — HUD/cápsula, isla de música, brújula y textos fieles a la referencia (sin texto en reposo; rótulo solo al expandir); CSS/HTML/listeners.
- **T-05 · ia3-interfaz-qa** — Cableado de módulos nuevos en `index.html`/`regalo.js` a petición de IA 1/IA 2 (orden de `<script>`, API `REGALO.*`).
- **T-06 · ia3-interfaz-qa** — Arnés QA y tests de regresión de `site/regalo/` (`site/tests/interfaz-*.test.mjs`, `regresion-*.test.mjs`); informes en `.agents/reports/`.
- **T-07 · cada IA** — Tests unitarios de su área en `site/tests/<área>-*.test.mjs`.

**Orden recomendado**: T-01/T-02 en paralelo con T-04/T-06; T-03 cuando T-02 esté publicada; integración de IA 3 en cuanto haya commits verdes en cualquier rama (no esperar a que las tres terminen) para detectar conflictos pronto.

---

## 11. Checklist de handoff (copiar en `status` o petición)

```markdown
- Tarea: T-XX
- Dueña: iaN-...
- Rama / commit: ia/... @ <sha>
- Archivos tocados: ...
- Comandos ejecutados:
  - node --check ...
  - npm test -> X/Y passed
  - npm run build -> OK/FAIL
  - QA (shot/compare/qa-regalo) -> MAE global antes/después, regiones, interacciones, móvil, reduced, perf
- Evidencia/capturas: /tmp/opencode/qa/... y .agents/reports/...
- Pendiente / riesgos: ...
- Peticiones abiertas: REQ-...
```

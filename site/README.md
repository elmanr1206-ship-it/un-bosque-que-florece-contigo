# Un bosque que florece contigo

Regalo web pixel-art interactivo para Mariana: un claro de bosque vivo con arroyo, fauna, flora, ciclo continuo de hora × época × clima, brújula visual, notas escondidas, visor del cielo nocturno, ambiente sonoro sintetizado e isla de música.

## Comandos (desde `site/`)

```sh
npm run dev      # Servidor Vite en http://127.0.0.1:5173/
npm test         # Suite completa de Vitest
npm run build    # Comprobación TypeScript + build autónomo en site/dist/
npm run preview  # Previsualización del build de producción
```

## Interacciones y atajos

- **Claro interactivo**: toca las setas (esporas), la estrella del suelo, el agua del arroyo (ondas, pez y mecido del barquito), la rana cuando llueve, las luciérnagas (baile), la pradera (plantar flores que crecen de brote a flor plena), el farol, la piedra `M + R`, el `Arcón` (con llave secreta *piedra → farol → cofre*), `La vida`, `Deriva` o `Bitácora`. Al abrir la primera carta comienza a sonar la canción; al descubrir las 5 se revela «Mar».
- **Cielo nocturno**: de noche, toca el claro estrellado para abrir el visor de la Luna; pasa el cursor por Géminis y Piscis para despertar las constelaciones y el puente «M · A · R», haz clic para lanzar una estrella fugaz o 3 clics seguidos para una lluvia de deseos (`Escape` o «Cerrar» para salir).
- **Brújula** (esquina superior derecha): acerca el cursor (o toca la esquina en móvil) para cambiar hora, época, clima o guardar una postal pixel-art del instante.
- **Isla de música** (arriba al centro): en reposo no muestra texto; al abrirse permite reproducir/pausar, buscar y ajustar volumen (también regula el ambiente sonoro y la sinestesia visual del claro).
- **Atajos de teclado**:
  - `Espacio`: reproducir / pausar la música
  - `M`: silenciar / activar el ambiente sonoro
  - `P`: descargar postal pixel-art (`bosque-recuerdo.png`)
  - `F`: entrar / salir de pantalla completa
  - `1`–`4`: amanecer, tarde, atardecer, noche
  - `Escape`: cerrar la nota o el visor nocturno

## Parámetros de URL

`?hora=<0-23>`, `?epoca=brisa|remanso|seca|lluvia`, `?clima=despejado|llovizna|aguacero|niebla|rafaga`, `?sesgo=nino|nina`, `?still=1`, `?fade=0`, `?pinned=1`, `?reduced=1`, `?fs=0`.

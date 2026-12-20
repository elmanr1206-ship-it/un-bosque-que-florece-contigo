/* El camino de los girasoles · textos provisionales (T-19).
   Promesa en cinco pistas y una carta final. Sin fechas ni horas:
   el regalo no depende de un día concreto. Cuando Mariana entregue
   sus textos definitivos solo hay que cambiar este archivo. */
(function () {
  'use strict';
  const R = (window.REGALO = window.REGALO || {});

  R.caminoLetras = {
    pistas: [
      {
        id: 'setas',
        titulo: 'Setas del claro',
        verso: 'Donde la sombra cría esporas, la luz aprende a germinar.',
      },
      {
        id: 'arroyo',
        titulo: 'El arroyo',
        verso: 'Toca el agua con calma: hasta las piedras saben responder.',
      },
      {
        id: 'ardilla',
        titulo: 'La ardilla',
        verso: 'Un salto entre las ramas guarda tu siguiente semilla.',
      },
      {
        id: 'ciervo',
        titulo: 'El ciervo',
        verso: 'Si te acercas sin prisa, el bosque entero te señala el camino.',
      },
      {
        id: 'jardin',
        titulo: 'El jardín',
        verso: 'Cuida lo pequeño y todo el claro florecerá contigo.',
      },
    ],
    carta: {
      titulo: 'Para ti, que haces florecer el bosque',
      saludo: 'Mariana:',
      parrafos: [
        'Este bosque es una manera de decirte lo que a veces cuesta en voz alta: que estar a tu lado vuelve más luminoso cualquier rincón.',
        'Cada pista que encontraste era una excusa para caminar juntos un rato más. Las setas, el agua, la ardilla, el ciervo y el jardín guardaban tu nombre sin decirlo.',
        'Ojalá este sendero te recuerde que siempre hay un claro esperándote, y que alguien se alegra de verlo florecer contigo.',
      ],
      firma: 'Con todo mi cariño, quien te acompaña.',
    },
  };
})();

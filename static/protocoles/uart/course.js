/* UART - plan du cours. "steps" = nombre de sections .step dans la page du chapitre. */
(function () {
  'use strict';
  var P = window.PROTO = window.PROTO || {};
  P.course = {
    id: 'uart',
    title: 'UART',
    sheet: 'aide-memoire.html',
    chapters: [
      { file: '1-fils.html', short: '1', title: 'Deux fils, pas d\'horloge', steps: 3 },
      { file: '2-trame.html', short: '2', title: 'La trame', steps: 4 },
      { file: '3-reception.html', short: '3', title: 'Comment le récepteur lit', steps: 3 },
      { file: '4-cablage.html', short: '4', title: 'Niveaux et câblage', steps: 4 },
      { file: '5-pannes.html', short: '5', title: 'Laboratoire de pannes', steps: 2 }
    ]
  };
})();

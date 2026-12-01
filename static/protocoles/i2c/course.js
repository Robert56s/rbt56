/* I2C - plan du cours. "steps" = nombre de sections .step dans la page du chapitre. */
(function () {
  'use strict';
  var P = window.PROTO = window.PROTO || {};
  P.course = {
    id: 'i2c',
    title: 'I2C',
    sheet: 'aide-memoire.html',
    chapters: [
      { file: '1-bus.html', short: '1', title: 'Deux fils pour tout le monde', steps: 3 },
      { file: '2-trame.html', short: '2', title: 'Start, bits, stop', steps: 4 },
      { file: '3-adresse.html', short: '3', title: 'L\'adresse', steps: 3 },
      { file: '4-transactions.html', short: '4', title: 'Écrire et lire un registre', steps: 3 },
      { file: '5-electrique.html', short: '5', title: 'Résistances et vitesse', steps: 4 },
      { file: '6-avance.html', short: '6', title: 'Quand ça se complique', steps: 3 },
      { file: '7-pannes.html', short: '7', title: 'Laboratoire de pannes', steps: 2 }
    ]
  };
})();

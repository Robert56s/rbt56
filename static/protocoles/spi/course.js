/* SPI - plan du cours. "steps" = nombre de sections .step dans la page du chapitre. */
(function () {
  'use strict';
  var P = window.PROTO = window.PROTO || {};
  P.course = {
    id: 'spi',
    title: 'SPI',
    sheet: 'aide-memoire.html',
    chapters: [
      { file: '1-fils.html', short: '1', title: 'Quatre fils', steps: 3 },
      { file: '2-echange.html', short: '2', title: 'Un échange, pas un envoi', steps: 3 },
      { file: '3-modes.html', short: '3', title: 'Les quatre modes', steps: 3 },
      { file: '4-plusieurs.html', short: '4', title: 'Plusieurs peripherals', steps: 3 },
      { file: '5-cablage.html', short: '5', title: 'Câbler et dépanner', steps: 4 }
    ]
  };
})();

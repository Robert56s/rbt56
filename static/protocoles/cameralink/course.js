/* Camera Link - plan du cours et tables du standard.
   Sources des tables : specification Camera Link (versions 1.0 et 2.0) et fiche technique
   TI DS90CR287 / DS90CR288A. Voir la page aide-memoire pour les liens. */
(function () {
  'use strict';
  var P = window.PROTO = window.PROTO || {};

  /* "steps" = nombre de sections .step dans la page du chapitre */
  P.course = {
    id: 'cameralink',
    title: 'Camera Link',
    sheet: 'aide-memoire.html',
    chapters: [
      { file: '1-image.html', short: '1', title: 'Une image, ce sont des bits', steps: 3 },
      { file: '2-vitesse.html', short: '2', title: 'Envoyer des bits vite', steps: 3 },
      { file: '3-lvds.html', short: '3', title: 'LVDS : la paire différentielle', steps: 4 },
      { file: '4-channel-link.html', short: '4', title: 'Channel Link : 28 bits sur 5 paires', steps: 3 },
      { file: '5-signaux.html', short: '5', title: 'Les 28 bits de Camera Link', steps: 4 },
      { file: '6-commande.html', short: '6', title: 'Parler à la caméra', steps: 3 },
      { file: '7-cable.html', short: '7', title: 'Câble et connecteur', steps: 4 },
      { file: '8-fpga.html', short: '8', title: 'Brancher sur un FPGA', steps: 4 },
      { file: '9-pannes.html', short: '9', title: 'Laboratoire de pannes', steps: 2 }
    ]
  };

  var cl = P.cl = {};

  /* Entree de la puce (TxIN0 a TxIN27) pour chaque signal Camera Link, configuration Base. */
  cl.portA = [0, 1, 2, 3, 4, 6, 27, 5];
  cl.portB = [7, 8, 9, 12, 13, 14, 10, 11];
  cl.portC = [15, 18, 19, 20, 21, 22, 16, 17];
  cl.LVAL = 24; cl.FVAL = 25; cl.DVAL = 26; cl.SPARE = 23;

  cl.name = [];
  cl.portA.forEach(function (t, i) { cl.name[t] = 'A' + i; });
  cl.portB.forEach(function (t, i) { cl.name[t] = 'B' + i; });
  cl.portC.forEach(function (t, i) { cl.name[t] = 'C' + i; });
  cl.name[cl.LVAL] = 'LVAL'; cl.name[cl.FVAL] = 'FVAL'; cl.name[cl.DVAL] = 'DVAL'; cl.name[cl.SPARE] = 'Spare';

  /* Ordre d'envoi sur chaque paire : du premier bit transmis au dernier, dans une periode d'horloge. */
  cl.lanes = [
    { name: 'X0', tx: [7, 6, 4, 3, 2, 1, 0] },
    { name: 'X1', tx: [18, 15, 14, 13, 12, 9, 8] },
    { name: 'X2', tx: [26, 25, 24, 22, 21, 20, 19] },
    { name: 'X3', tx: [23, 17, 16, 11, 10, 5, 27] }
  ];
  /* Forme de l'horloge sur les 7 cases d'un mot : haut, haut, bas, bas, bas, haut, haut. */
  cl.clk = [1, 1, 0, 0, 0, 1, 1];

  /* paire et case de chaque entree */
  cl.where = [];
  cl.lanes.forEach(function (l, k) { l.tx.forEach(function (t, slot) { cl.where[t] = { lane: k, slot: slot }; }); });

  /* 28 bits en entree vers 4 paires x 7 cases */
  cl.serialize = function (tx) {
    return cl.lanes.map(function (l) { return l.tx.map(function (t) { return tx[t] ? 1 : 0; }); });
  };
  cl.deserialize = function (lanes) {
    var rx = [];
    cl.lanes.forEach(function (l, k) { l.tx.forEach(function (t, slot) { rx[t] = lanes[k][slot]; }); });
    return rx;
  };

  /* Brochage du connecteur a 26 broches (MDR-26, et SDR-26 ou HDR-26 en version miniature).
     cam = broche cote camera, fg = broche cote frame grabber. dir : 'in' = de la camera vers le frame grabber. */
  cl.pins = [
    { sig: 'Blindage', cam: 1, fg: 1, grp: 'shield' },
    { sig: 'Blindage', cam: 14, fg: 14, grp: 'shield' },
    { sig: 'X0-', cam: 2, fg: 25, grp: 'data', pair: 'X0' },
    { sig: 'X0+', cam: 15, fg: 12, grp: 'data', pair: 'X0' },
    { sig: 'X1-', cam: 3, fg: 24, grp: 'data', pair: 'X1' },
    { sig: 'X1+', cam: 16, fg: 11, grp: 'data', pair: 'X1' },
    { sig: 'X2-', cam: 4, fg: 23, grp: 'data', pair: 'X2' },
    { sig: 'X2+', cam: 17, fg: 10, grp: 'data', pair: 'X2' },
    { sig: 'Xclk-', cam: 5, fg: 22, grp: 'clk', pair: 'Xclk' },
    { sig: 'Xclk+', cam: 18, fg: 9, grp: 'clk', pair: 'Xclk' },
    { sig: 'X3-', cam: 6, fg: 21, grp: 'data', pair: 'X3' },
    { sig: 'X3+', cam: 19, fg: 8, grp: 'data', pair: 'X3' },
    { sig: 'SerTC+', cam: 7, fg: 20, grp: 'ser', pair: 'SerTC' },
    { sig: 'SerTC-', cam: 20, fg: 7, grp: 'ser', pair: 'SerTC' },
    { sig: 'SerTFG-', cam: 8, fg: 19, grp: 'ser', pair: 'SerTFG' },
    { sig: 'SerTFG+', cam: 21, fg: 6, grp: 'ser', pair: 'SerTFG' },
    { sig: 'CC1-', cam: 9, fg: 18, grp: 'cc', pair: 'CC1' },
    { sig: 'CC1+', cam: 22, fg: 5, grp: 'cc', pair: 'CC1' },
    { sig: 'CC2+', cam: 10, fg: 17, grp: 'cc', pair: 'CC2' },
    { sig: 'CC2-', cam: 23, fg: 4, grp: 'cc', pair: 'CC2' },
    { sig: 'CC3-', cam: 11, fg: 16, grp: 'cc', pair: 'CC3' },
    { sig: 'CC3+', cam: 24, fg: 3, grp: 'cc', pair: 'CC3' },
    { sig: 'CC4+', cam: 12, fg: 15, grp: 'cc', pair: 'CC4' },
    { sig: 'CC4-', cam: 25, fg: 2, grp: 'cc', pair: 'CC4' },
    { sig: 'Blindage', cam: 13, fg: 13, grp: 'shield' },
    { sig: 'Blindage', cam: 26, fg: 26, grp: 'shield' }
  ];
  cl.groups = {
    data: { label: 'Données vidéo (X0 à X3)', dir: 'de la caméra vers le frame grabber', cls: 'f0' },
    clk: { label: 'Horloge (Xclk)', dir: 'de la caméra vers le frame grabber', cls: 'fclk' },
    cc: { label: 'Commande (CC1 à CC4)', dir: 'du frame grabber vers la caméra', cls: 'f2' },
    ser: { label: 'Liaison série (SerTC, SerTFG)', dir: 'SerTC vers la caméra, SerTFG vers le frame grabber', cls: 'f1' },
    shield: { label: 'Blindage', dir: 'relié à la masse', cls: 'mut' }
  };
  /* les 11 paires, vues du recepteur (frame grabber ou FPGA) */
  cl.pairs = [
    { name: 'X0', role: 'données vidéo', toFg: true },
    { name: 'X1', role: 'données vidéo', toFg: true },
    { name: 'X2', role: 'données vidéo et LVAL, FVAL, DVAL', toFg: true },
    { name: 'X3', role: 'données vidéo', toFg: true },
    { name: 'Xclk', role: 'horloge pixel', toFg: true },
    { name: 'CC1', role: 'commande de la caméra', toFg: false },
    { name: 'CC2', role: 'commande de la caméra', toFg: false },
    { name: 'CC3', role: 'commande de la caméra', toFg: false },
    { name: 'CC4', role: 'commande de la caméra', toFg: false },
    { name: 'SerTC', role: 'liaison série vers la caméra', toFg: false },
    { name: 'SerTFG', role: 'liaison série vers le frame grabber', toFg: true }
  ];
})();

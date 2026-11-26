(globalThis.WB = globalThis.WB || {}).CONFIG = {
  defaults: {
    enabled: true,
    until: '2027-01-15',
    thresholds: [5, 10, 20],
    features: {
      village: true,
      hem: true,
      ice: true,
      title: true,
      snowman: true,
      tree: true,
      garland: true,
      motion: true
    }
  },
  titleFontFile: '',
  treeMax: 8,
  scanMinIntervalMs: 150,
  scanBudgetMs: 5,
  ageRescanMs: 5 * 60 * 1000,
  routePollMs: 1000,
  boardWaitMs: 20000,
  tallColumnPx: 240
};

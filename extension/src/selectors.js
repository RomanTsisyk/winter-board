(globalThis.WB = globalThis.WB || {}).SEL = {
  card: [
    '[data-testid="platform-board-kit.ui.card.card"]',
    '[data-vc="business-board-column"] [draggable="true"]',
    '[data-testid*="card"][draggable="true"]',
    '@leafDraggable'
  ],
  cardSurface: [
    '@self',
    '@paintedDescendant',
    '@cardItself'
  ],
  cardAge: [
    '@daysText'
  ],
  column: [
    '[data-vc="business-board-column"]',
    '[data-testid="platform-board-kit.ui.column.draggable-column.styled-wrapper"]',
    '@siblingsOfCard'
  ],
  columnCount: [
    '@numberLeafOutsideCards'
  ],
  title: [
    '@pageHeading'
  ],
  topNav: [
    '[data-testid="page-layout.top-nav"]',
    '@topBanner'
  ],
  ageText: /^\s*(\d{1,4})\s*(d|\u0434|\u0434\u043d\.?|\u0434\u043d\u0456\u0432|\u0434\u043d\u0456|\u0434\u043d\u044f|\u0434\u0435\u043d\u044c|days?)\s*$/i,
  boardUrl: /\/boards\/|RapidBoard/
};

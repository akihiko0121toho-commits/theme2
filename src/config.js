export const config = {
  speed: 280,
  regionSize: 150,
  reach: 68,
  day: {
    budget: 9, start: 480, end: 1260,
    phases: [[0, '朝'], [540, '午前'], [720, '昼'], [900, '午後'], [1080, '夕方'], [1170, '夜']],
  },
  costs: { home: 1, book: 1, cafe: 1, clothes: 1, park: 1, plaza: 1, alley: 1, rain: 1, revisit: 1, common: 1 },
  triggers: {
    rain: { after: 2, chance: 0.65, guaranteedAfter: 4, strength: 1 },
    revisit: { after: 4, priorEvent: 'book', fallbackEvent: 'common', priorCompletions: 2 },
  },
  analysis: {
    prior: 0.5, componentPriors: {}, temperature: 1, minimumOpportunities: 2, fitPower: 1,
    // A zero weight keeps the measurement visible without using it as evidence.
    connections: {
      M02: { enabled: true, targets: { E1: 0.35 } },
      M14: { enabled: true, targets: { E2: 0.65 } },
      m01: { enabled: true, targets: { A1: 1 } },
      m04: { enabled: true, targets: { A3: 1 } },
      m08: { enabled: true, targets: { N1: 1 } },
      m11: { enabled: true, targets: { N2: 0.9, N3: 1 } },
      m15: { enabled: true, targets: { S1: 1 } },
      m16: { enabled: true, targets: { S2: 1 } },
      m23: { enabled: true, targets: { E1: 0.8 } },
      m24: { enabled: true, targets: { E2: 0.8 } },
      m39: { enabled: true, targets: { A2: 0.9 } },
    },
  },
  animals: { 'A1-N3-S2-E2': 'ライオン', 'A2-N2-S1-E1': 'キツネ', 'A3-N1-S2-E1': 'カワウソ', 'A1-N2-S1-E2': 'フクロウ' },
  npcs: [
    { name: '澪', faculty: '文学部', code: 'A1-N2-S1-E2', profile: [0.72,0.18,0.10, 0.15,0.70,0.15, 0.80,0.20, 0.20,0.80] },
    { name: '律', faculty: '工学部', code: 'A2-N2-S1-E1', profile: [0.18,0.67,0.15, 0.18,0.67,0.15, 0.75,0.25, 0.80,0.20] },
    { name: '葵', faculty: '教育学部', code: 'A3-N1-S2-E1', profile: [0.12,0.20,0.68, 0.72,0.18,0.10, 0.25,0.75, 0.78,0.22] },
    { name: '伊織', faculty: '経済学部', code: 'A1-N3-S2-E2', profile: [0.72,0.18,0.10, 0.12,0.18,0.70, 0.25,0.75, 0.23,0.77] },
  ],
};

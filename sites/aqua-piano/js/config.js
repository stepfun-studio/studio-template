export const SITE_CONFIG = {
  id: 't06',
  name: '水面钢琴',
  title: 'Aqua Piano',
  subtitle: '水面钢琴 · 声音的形状',
  midiRange: [48, 96],
  zones: [
    { name: 'C3–B3', label: '低音区', base: 48, high: 59 },
    { name: 'C4–B4', label: '中音区', base: 60, high: 71 },
    { name: 'C5–B5', label: '中高音区', base: 72, high: 83 },
    { name: 'C6–C7', label: '高音区', base: 84, high: 96 }
  ]
};

export const NOTE_NAMES = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const SAMPLE_PCS = ['C','Cs','D','Ds','E','F','Fs','G','Gs','A','As','B'];
export const WHITE_PCS = new Set([0,2,4,5,7,9,11]);
export const ZONE_BASES = [48,60,72,84];
export const ZONE_HIGHS = [59,71,83,96];

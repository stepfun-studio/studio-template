export type Language = 'zh' | 'en'

export interface Poem {
  id: string
  language: Language
  title: string
  titleEn: string
  poet: string
  poetEn: string
  era: string
  excerpt: string
  lines: string[]
  note: string
  noteEn: string
  palette: {
    ink: string
    accent: string
    soft: string
    flower: number[]
  }
}

export const poems: Poem[] = [
  {
    id: 'spring-dawn',
    language: 'zh',
    title: '春晓',
    titleEn: 'Spring Dawn',
    poet: '孟浩然',
    poetEn: 'Meng Haoran',
    era: '唐',
    excerpt: '春眠不觉晓，处处闻啼鸟。',
    lines: ['春眠不觉晓，', '处处闻啼鸟。', '夜来风雨声，', '花落知多少。'],
    note: '春意不必远寻，它藏在一场微雨、一声鸟鸣，也藏在每一个被重新看见的笔画里。',
    noteEn: 'Spring is never far away. It waits in the rain, in a birdcall, and in a stroke seen anew.',
    palette: { ink: '#283a2d', accent: '#7d9276', soft: '#e8ecdf', flower: [1, 2, 7, 9, 13] },
  },
  {
    id: 'red-beans',
    language: 'zh',
    title: '相思',
    titleEn: 'Longing',
    poet: '王维',
    poetEn: 'Wang Wei',
    era: '唐',
    excerpt: '红豆生南国，春来发几枝。',
    lines: ['红豆生南国，', '春来发几枝。', '愿君多采撷，', '此物最相思。'],
    note: '一颗红豆，把说不出口的想念交给春天。让枝叶替你生长，让花开替你说完。',
    noteEn: 'A red bean carries what words cannot. Let the branches grow, and the blossoms speak.',
    palette: { ink: '#51302f', accent: '#a66f67', soft: '#f0e2dc', flower: [3, 5, 10, 15, 18] },
  },
  {
    id: 'willow',
    language: 'zh',
    title: '咏柳',
    titleEn: 'Ode to the Willow',
    poet: '贺知章',
    poetEn: 'He Zhizhang',
    era: '唐',
    excerpt: '碧玉妆成一树高，万条垂下绿丝绦。',
    lines: ['碧玉妆成一树高，', '万条垂下绿丝绦。', '不知细叶谁裁出，', '二月春风似剪刀。'],
    note: '春风像一把温柔的剪刀，裁出细叶，也裁开漫长的冬天。',
    noteEn: 'The spring wind is a gentle pair of scissors, cutting new leaves from the long winter.',
    palette: { ink: '#334735', accent: '#87986a', soft: '#e9edda', flower: [4, 6, 8, 11, 14] },
  },
  {
    id: 'plum-blossom',
    language: 'zh',
    title: '山园小梅',
    titleEn: 'Plum Blossoms',
    poet: '林逋',
    poetEn: 'Lin Bu',
    era: '宋',
    excerpt: '疏影横斜水清浅，暗香浮动月黄昏。',
    lines: ['众芳摇落独暄妍，', '占尽风情向小园。', '疏影横斜水清浅，', '暗香浮动月黄昏。'],
    note: '在万木沉寂时开放，梅花的香与影，是冬天写给春天的信。',
    noteEn: 'When all is still, the plum blossoms write a letter to spring in shadow and scent.',
    palette: { ink: '#4a3540', accent: '#a47d8e', soft: '#eee4e8', flower: [5, 7, 9, 12, 20] },
  },
  {
    id: 'garden-visit',
    language: 'zh',
    title: '游园不值',
    titleEn: 'A Visit to the Garden',
    poet: '叶绍翁',
    poetEn: 'Ye Shaoweng',
    era: '宋',
    excerpt: '春色满园关不住，一枝红杏出墙来。',
    lines: ['应怜屐齿印苍苔，', '小扣柴扉久不开。', '春色满园关不住，', '一枝红杏出墙来。'],
    note: '门没有打开，春天却翻过墙来。每一次遗憾，都可能遇见另一种抵达。',
    noteEn: 'The gate stayed closed, but spring climbed over the wall. Every ending opens elsewhere.',
    palette: { ink: '#5a352d', accent: '#b87769', soft: '#f2e3d9', flower: [3, 5, 10, 15, 19] },
  },
  {
    id: 'light-in-spring',
    language: 'en',
    title: 'A Light Exists in Spring',
    titleEn: 'A Light Exists in Spring',
    poet: 'Emily Dickinson',
    poetEn: 'Emily Dickinson',
    era: '1830—1886',
    excerpt: 'A light exists in spring',
    lines: ['A light exists in spring', 'Not present on the year', 'At any other period—', 'When March is scarcely here'],
    note: '有一种光只存在于春天，它不在年份里，不在别处，只在三月刚刚到来的时候。',
    noteEn: 'A light that belongs to no other season arrives quietly, just as March begins.',
    palette: { ink: '#354438', accent: '#91a178', soft: '#e8eddf', flower: [1, 2, 7, 9, 13] },
  },
  {
    id: 'world-in-a-grain',
    language: 'en',
    title: 'To See a World',
    titleEn: 'To See a World',
    poet: 'William Blake',
    poetEn: 'William Blake',
    era: '1757—1827',
    excerpt: 'To see a world in a grain of sand',
    lines: ['To see a world in a grain of sand', 'And a heaven in a wild flower', 'Hold infinity in the palm of your hand', 'And eternity in an hour'],
    note: '在一粒沙中看见世界，在一朵花里看见天空。微小之处，藏着无限。',
    noteEn: 'A universe rests in the smallest things: a grain of sand, a wild flower, a single hour.',
    palette: { ink: '#3d4050', accent: '#8992aa', soft: '#e7e8ef', flower: [1, 6, 8, 12, 17] },
  },
  {
    id: 'who-has-seen-the-wind',
    language: 'en',
    title: 'Who Has Seen the Wind?',
    titleEn: 'Who Has Seen the Wind?',
    poet: 'Christina Rossetti',
    poetEn: 'Christina Rossetti',
    era: '1830—1894',
    excerpt: 'Who has seen the wind?',
    lines: ['Who has seen the wind?', 'Neither I nor you:', 'But when the leaves hang trembling,', 'The wind is passing through.'],
    note: '风看不见，却让树叶颤抖。有些存在，只有通过万物的变化才能被感知。',
    noteEn: 'We cannot see the wind, only the trembling leaves that reveal its passing.',
    palette: { ink: '#3d4b43', accent: '#86a08e', soft: '#e4ece5', flower: [4, 7, 8, 11, 14] },
  },
  {
    id: 'wandered-lonely',
    language: 'en',
    title: 'I Wandered Lonely as a Cloud',
    titleEn: 'I Wandered Lonely as a Cloud',
    poet: 'William Wordsworth',
    poetEn: 'William Wordsworth',
    era: '1770—1850',
    excerpt: 'I wandered lonely as a cloud',
    lines: ['I wandered lonely as a cloud', 'That floats on high over vales and hills,', 'When all at once I saw a crowd,', 'A host, of golden daffodils;'],
    note: '孤独的行走，忽然被一片金色照亮。自然总在转身之间，赠我们一场盛宴。',
    noteEn: 'A solitary walk becomes a golden feast when a field of daffodils appears.',
    palette: { ink: '#51472e', accent: '#b29b54', soft: '#f1ecd9', flower: [2, 13, 14, 17, 19] },
  },
  {
    id: 'soft-rains',
    language: 'en',
    title: 'There Will Come Soft Rains',
    titleEn: 'There Will Come Soft Rains',
    poet: 'Sara Teasdale',
    poetEn: 'Sara Teasdale',
    era: '1884—1933',
    excerpt: 'There will come soft rains',
    lines: ['There will come soft rains', 'And the smell of the ground,', 'And swallows circling with their shimmering sound;', 'And frogs in the pools singing at night,'],
    note: '雨会轻轻落下，燕子会再次盘旋。无论发生什么，春天从不忘记归来。',
    noteEn: 'Rain will fall softly, swallows will circle, and spring will remember its way home.',
    palette: { ink: '#41463b', accent: '#929b7f', soft: '#e9ecdf', flower: [4, 5, 9, 12, 15] },
  },
]

export const getPoem = (id: string) => poems.find((poem) => poem.id === id) ?? poems[0]

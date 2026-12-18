import type { AppItem, Category, ContentKind, PosterDoc, TemplateId } from '../types'
import { createDefaultDoc } from './defaultProject'
import { defaultFontPairing } from './fonts'
import { uid } from '../lib/id'

/**
 * 作品类内容示例（P3）：电影 / 书 / 音乐。
 *
 * 封面不引用第三方海报，全部用本地生成的抽象图形 data URL：
 * 离线可用、无版权问题，也方便演示「裁切焦点」对画面的影响。
 */

const PALETTES: [string, string, string][] = [
  ['#101d2b', '#2f5d62', '#e9c46a'],
  ['#2b1b1f', '#6d2e46', '#f2cc8f'],
  ['#0b1320', '#1d3f6e', '#7bdff2'],
  ['#1d2a20', '#4f6d4a', '#e8b4b8'],
  ['#221a12', '#7a4e2d', '#f2e8cf'],
  ['#141414', '#3d3d3d', '#e63946'],
]

function hashText(value: string): number {
  let hash = 0
  for (let index = 0; index < value.length; index++) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  return hash
}

function artwork(name: string, variant: number): string {
  const hash = hashText(name)
  const [deep, mid, accent] = PALETTES[(hash + variant) % PALETTES.length]
  const shapes = [
    '<path d="M0 0H400L0 600Z"/><circle cx="265" cy="320" r="105" fill="' + mid + '"/>',
    Array.from(
      { length: 8 },
      (_, i) =>
        '<circle cx="200" cy="300" r="' +
        (30 + i * 27) +
        '" fill="none" stroke="' +
        accent +
        '" stroke-width="' +
        (4 + i) +
        '"/>',
    ).join(''),
    '<path d="M0 475H80V395H160V315H240V235H320V155H400V600H0Z"/><circle cx="104" cy="166" r="54"/>',
    Array.from(
      { length: 12 },
      (_, i) =>
        '<rect x="' +
        (44 + (i % 3) * 110) +
        '" y="' +
        (90 + Math.floor(i / 3) * 110) +
        '" width="92" height="92" rx="' +
        (i % 3) * 18 +
        '" opacity="' +
        (0.2 + ((i + hash) % 6) * 0.15) +
        '"/>',
    ).join(''),
    '<path d="M40 600V275a160 160 0 0 1 320 0V600Z"/><path fill="' +
      deep +
      '" d="M140 600V315a60 60 0 0 1 120 0V600Z"/>',
    Array.from(
      { length: 20 },
      (_, i) =>
        '<path d="M-10 ' +
        (100 + i * 18) +
        ' q130 -155 220 5t220 -10" fill="none" stroke="' +
        accent +
        '" stroke-width="7"/>',
    ).join(''),
  ]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${deep}"/><stop offset="1" stop-color="${mid}"/></linearGradient></defs><rect width="400" height="600" fill="url(#g)"/><g fill="${accent}">${shapes[variant % 6]}</g></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

function workItem(
  id: string,
  name: string,
  subtitle: string,
  rating: number,
  note: string,
  variant: number,
): AppItem {
  return {
    id,
    name,
    subtitle,
    libraryId: null,
    iconSrc: artwork(`${id}-${name}`, variant),
    note,
    rating,
    tags: [],
    focusX: 50,
    focusY: 50,
  }
}

function group(id: string, name: string, apps: AppItem[]): Category {
  return { id, name, apps }
}

function workDoc(
  kind: ContentKind,
  title: string,
  templateId: TemplateId,
  ratio: PosterDoc['ratio'],
  bg: string,
  color: string,
  categories: Category[],
): PosterDoc {
  return {
    ...createDefaultDoc(),
    kind,
    title,
    templateId,
    fontPairing: defaultFontPairing(templateId),
    ratio,
    bg,
    color,
    dim: 0,
    columns: 5,
    iconSize: 120,
    titleSize: 78,
    catSize: 22,
    nameSize: 16,
    exportScale: 2,
    categories,
  }
}

const FILMS: Category[] = [
  group('films-cinema', '院线', [
    workItem('film-1', '沙丘：第二部', '丹尼斯·维伦纽瓦', 5, '沙暴、权力与宿命，值得大银幕。', 0),
    workItem('film-2', '奥本海默', '克里斯托弗·诺兰', 5, '三小时对白，最后二十分钟仍在震。', 1),
    workItem('film-3', '坠落的审判', '茹斯汀·特里耶', 4, '没有真相，只有各自相信的版本。', 2),
    workItem('film-4', '机器人之梦', '巴勃罗·贝格尔', 4, '没有一句台词，却把告别讲透了。', 3),
  ]),
  group('films-stream', '流媒体', [
    workItem('film-5', '利益区域', '乔纳森·格雷泽', 5, '声音比画面更让人不安。', 4),
    workItem('film-6', '首尔之春', '金性洙', 4, '类型片的节奏，历史的重量。', 5),
    workItem('film-7', '周处除三害', '黄精甫', 4, '狠劲和荒诞感都到位。', 0),
    workItem('film-8', '枯叶', '阿基·考里斯马基', 4, '冷幽默里的温柔，刚刚好。', 1),
  ]),
  group('films-rewatch', '重看', [
    workItem('film-9', '花样年华', '王家卫', 5, '每次重看，注意到的都是新的克制。', 2),
    workItem('film-10', '星际穿越', '克里斯托弗·诺兰', 5, '书架背后的时间，还是最浪漫。', 3),
    workItem('film-11', '千与千寻', '宫崎骏', 5, '长大后再看，害怕的东西变了。', 4),
    workItem('film-12', '海上钢琴师', '朱塞佩·托纳多雷', 4, '不下船，也是一种完整。', 5),
  ]),
]

const BOOKS: Category[] = [
  group('books-literature', '文学', [
    workItem('book-1', '活着', '余华', 5, '苦难不解释，只往前走。', 0),
    workItem('book-2', '百年孤独', '加西亚·马尔克斯', 5, '家族的名字会重复，命运也是。', 1),
    workItem('book-3', '我们八月见', '加西亚·马尔克斯', 4, '短，但余味很长。', 2),
    workItem('book-4', '平凡的世界', '路遥', 5, '普通人的尊严，写得踏实。', 3),
    workItem('book-5', '呼兰河传', '萧红', 5, '写得越轻，读着越重。', 4),
    workItem('book-6', '局外人', '阿尔贝·加缪', 4, '冷静到近乎残忍。', 5),
    workItem('book-7', '献给阿尔吉侬的花束', '丹尼尔·凯斯', 5, '聪明不是答案，被爱才是。', 0),
    workItem('book-8', '长日将尽', '石黑一雄', 5, '克制之下的错过。', 1),
    workItem('book-9', '橘子不是唯一的水果', '珍妮特·温特森', 4, '成长就是不断拆掉别人给的答案。', 2),
    workItem('book-10', '山月记', '中岛敦', 4, '因为害怕自己并非明珠，才不敢刻苦。', 3),
  ]),
  group('books-biography', '传记', [
    workItem('book-11', '苏东坡传', '林语堂', 5, '把一生的坎坷写成旷达。', 4),
    workItem('book-12', '曾国藩', '唐浩明', 4, '笨功夫与长期主义。', 5),
    workItem('book-13', '史蒂夫·乔布斯传', '沃尔特·艾萨克森', 4, '天才和难相处，常常是一体两面。', 0),
    workItem('book-14', '埃隆·马斯克传', '沃尔特·艾萨克森', 4, '极限推进的代价写得很直白。', 1),
    workItem('book-15', '成为', '米歇尔·奥巴马', 4, '不是励志，是具体的生活选择。', 2),
    workItem('book-16', '昨日的世界', '斯蒂芬·茨威格', 5, '一个时代的体面如何消失。', 3),
    workItem('book-17', '邓小平时代', '傅高义', 5, '把转折写成了可理解的日常。', 4),
    workItem('book-18', '王鼎钧回忆录', '王鼎钧', 5, '文字干净，情绪克制。', 5),
    workItem('book-19', '列奥纳多·达·芬奇传', '沃尔特·艾萨克森', 4, '好奇心本身就可以是职业。', 0),
    workItem('book-20', '爱因斯坦传', '沃尔特·艾萨克森', 4, '把天才还原成一个固执的人。', 1),
  ]),
  group('books-social', '社科', [
    workItem('book-21', '乡土中国', '费孝通', 5, '理解人情社会的底层结构。', 2),
    workItem('book-22', '枪炮、病菌与钢铁', '贾雷德·戴蒙德', 5, '地理如何改写命运。', 3),
    workItem('book-23', '人类简史', '尤瓦尔·赫拉利', 4, '叙事宏大，细节要自己再核。', 4),
    workItem('book-24', '娱乐至死', '尼尔·波兹曼', 5, '短视频时代重读，更准确。', 5),
    workItem('book-25', '工作、消费主义和新穷人', '齐格蒙特·鲍曼', 5, '为什么我们总觉得自己不够努力。', 0),
    workItem('book-26', '规训与惩罚', '米歇尔·福柯', 4, '难读，但视角一旦打开就回不去。', 1),
    workItem('book-27', '社会学的想象力', 'C. 赖特·米尔斯', 4, '把个人困境放回结构里看。', 2),
    workItem('book-28', '贫穷的本质', '阿比吉特·班纳吉', 4, '善意之外，还需要具体设计。', 3),
    workItem('book-29', '下沉年代', '乔治·帕克', 5, '把宏大变化拆成普通人的一生。', 4),
    workItem('book-30', '中国历代政治得失', '钱穆', 5, '短小，但每页都在纠偏见。', 5),
  ]),
]

const MUSIC: Category[] = [
  group('music-cn', '华语', [
    workItem('music-1', '范特西', '周杰伦', 0, '二十多年后听，编曲还是超前。', 0),
    workItem('music-2', '叶惠美', '周杰伦', 0, '整张循环也不会腻。', 1),
    workItem('music-3', '万能青年旅店', '万能青年旅店', 0, '小号一响，整个北方都亮了。', 2),
    workItem('music-4', '冀西南林路行', '万能青年旅店', 0, '更沉，也更耐听。', 3),
    workItem('music-5', '吉他手', '陈绮贞', 0, '轻，但不轻飘。', 4),
  ]),
  group('music-west', '欧美', [
    workItem('music-6', 'Random Access Memories', 'Daft Punk', 0, '复古不是怀旧，是重新发明。', 5),
    workItem('music-7', 'The Dark Side of the Moon', 'Pink Floyd', 0, '整轨听，才算完整。', 0),
    workItem('music-8', 'OK Computer', 'Radiohead', 0, '焦虑也可以这么美。', 1),
    workItem('music-9', 'Blonde', 'Frank Ocean', 0, '适合深夜，也适合长途。', 2),
  ]),
  group('music-ost', '原声', [
    workItem('music-10', 'Interstellar OST', 'Hans Zimmer', 0, '管风琴一出来就起鸡皮疙瘩。', 3),
    workItem('music-11', 'La La Land OST', 'Justin Hurwitz', 0, '明亮的遗憾。', 4),
    workItem('music-12', 'The Last Emperor OST', '坂本龙一', 0, '宏大与克制同时存在。', 5),
  ]),
]

export function createFilmsDoc(): PosterDoc {
  return workDoc('films', '2026 年度片单', 'coverWall', '4:5', 'midnight', '#f4f0e6', FILMS)
}

export function createBooksDoc(): PosterDoc {
  return workDoc('books', '2026 年度书单', 'shelf', '16:9', 'paper', '#2a241c', BOOKS)
}

export function createMusicDoc(): PosterDoc {
  return workDoc('music', '2026 年度音乐', 'coverWall', '1:1', 'midnight', '#f4f0e6', MUSIC)
}

const BLANK_TITLES: Record<'films' | 'books' | 'music', string> = {
  films: '我的年度片单',
  books: '我的年度书单',
  music: '我的年度音乐',
}

function createWorkBlank(kind: 'films' | 'books' | 'music'): PosterDoc {
  const templateId: TemplateId = kind === 'books' ? 'shelf' : 'coverWall'
  return workDoc(
    kind,
    BLANK_TITLES[kind],
    templateId,
    kind === 'books' ? '16:9' : '4:5',
    kind === 'books' ? 'paper' : 'midnight',
    kind === 'books' ? '#2a241c' : '#f4f0e6',
    [{ id: uid('cat'), name: '新分组', apps: [] }],
  )
}

export const createFilmsBlankDoc = () => createWorkBlank('films')
export const createBooksBlankDoc = () => createWorkBlank('books')
export const createMusicBlankDoc = () => createWorkBlank('music')

// 动作库。要点与肌群命名对齐 free-exercise-db（Unlicense）的同名条目。
const SCENES = [
  { id: 'home',    name: '居家', icon: '🏠', hint: '一张垫子，一平米' },
  { id: 'desk',    name: '工位', icon: '💻', hint: '不出汗、不吵人' },
  { id: 'commute', name: '通勤', icon: '🚇', hint: '站着不扶，练平衡' },
  { id: 'bed',     name: '床上', icon: '🛏️', hint: '睡前躺着练' },
  { id: 'sofa',    name: '沙发', icon: '🛋️', hint: '看电视顺手练' }
];

const MUSCLES = {
  quadriceps: '股四头肌', glutes: '臀大肌', hamstrings: '腘绳肌', calves: '小腿三头肌',
  abdominals: '腹直肌', obliques: '腹斜肌', hipflexors: '髂腰肌', abductors: '臀中肌',
  lowerback: '竖脊肌', rhomboids: '菱形肌', traps: '斜方肌',
  chest: '胸大肌', deltoids: '三角肌', triceps: '肱三头肌'
};

// leg/arm 既可直接给角度 a:[...]，也可给目标点让 IK 反解，保证脚/手不飘。
const STAND = { hip: [150, 180], torso: 181, arm: { a: [12, 8] }, leg: { ankle: [150, 270], foot: 88 } };

const EXERCISES = [
  {
    id: 'squat', name: '徒手深蹲', scene: ['home'], prop: 'mat', phase: ['下蹲', '起身'],
    bpm: 70, bpr: 4, reps: 10, accents: [0, 2],
    muscles: { p: ['quadriceps', 'glutes'], s: ['hamstrings', 'abdominals'] },
    cues: ['膝盖对准脚尖，别内扣', '屁股先往后坐，胸口抬高', '蹲到大腿平行或略低'],
    base: { ...STAND, arm: { a: [95, 85] } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { hip: [150, 222], torso: 148, head: -10, arm: { a: [95, 88] } } },
      { at: 0.55, pose: { hip: [150, 222], torso: 148, head: -10, arm: { a: [95, 88] } } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'chairstand', name: '坐站起身', scene: ['desk'], prop: 'chair', phase: ['起身', '坐下'],
    bpm: 60, bpr: 4, reps: 8, accents: [0, 2],
    muscles: { p: ['glutes', 'quadriceps'], s: ['hamstrings', 'abdominals'] },
    cues: ['不借手撑，脚掌踩实', '先俯身前倾再起身', '起身时夹一下臀'],
    base: { hip: [150, 226], torso: 176, arm: { a: [80, 85] }, leg: { ankle: [196, 270], foot: 88 } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { hip: [192, 182], torso: 181, arm: { a: [85, 80] } } },
      { at: 0.55, pose: { hip: [192, 182], torso: 181, arm: { a: [85, 80] } } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'bridge', name: '臀桥', scene: ['bed', 'sofa', 'home'], prop: 'bed', phase: ['顶髋', '落下'],
    bpm: 64, bpr: 4, reps: 10, accents: [0, 2],
    muscles: { p: ['glutes'], s: ['hamstrings', 'abdominals'] },
    cues: ['脚跟发力，不是腰发力', '顶上停一秒，肋骨别外翻', '下巴微收，脖子别顶地'],
    base: { hip: [162, 262], torso: 270, head: -6, arm: { a: [80, 84] }, leg: { ankle: [208, 266], foot: 92 } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { hip: [150, 225], torso: 306.5, head: -4, arm: { a: [70, 80] } } },
      { at: 0.55, pose: { hip: [150, 225], torso: 306.5, head: -4, arm: { a: [70, 80] } } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'deadbug', name: '死虫式', scene: ['bed'], prop: 'bed', alt: true, phase: ['伸腿', '收回'],
    bpm: 60, bpr: 4, reps: 10, accents: [0, 2],
    muscles: { p: ['abdominals'], s: ['obliques', 'hipflexors'] },
    cues: ['腰背贴紧床面，别拱起来', '对侧手脚慢慢伸远', '呼气时把肋骨压下去'],
    base: { hip: [170, 258], torso: 268, head: -8, arm: { a: [180, 178] }, leg: { ankle: [214, 212], foot: 90 }, legB: { ankle: [214, 212], foot: 90 } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { leg: { ankle: [259, 252], foot: 100 }, arm: { a: [200, 198] } } },
      { at: 0.55, pose: { leg: { ankle: [259, 252], foot: 100 }, arm: { a: [200, 198] } } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'dip', name: '沙发臂屈伸', scene: ['sofa'], prop: 'sofa', phase: ['下压', '撑起'],
    bpm: 66, bpr: 4, reps: 8, accents: [0, 2],
    muscles: { p: ['triceps'], s: ['chest', 'deltoids'] },
    cues: ['手在体侧，肘窝朝前', '下沉时肘不超过 90°', '肩别耸起来'],
    base: { hip: [150, 230], torso: 182, arm: { hand: [138, 232], bend: -1 }, leg: { ankle: [212, 270], foot: 88 } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { hip: [144, 252], torso: 196, head: 6 } },
      { at: 0.55, pose: { hip: [144, 252], torso: 196, head: 6 } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'calfraise', name: '站姿提踵', scene: ['commute'], prop: 'bar', phase: ['提踵', '落跟'],
    bpm: 84, bpr: 2, reps: 16, accents: [0],
    muscles: { p: ['calves'], s: ['hamstrings'] },
    cues: ['脚尖踩实，别晃', '顶上停住，慢慢落', '扶着也不要把重心全压手上'],
    base: { hip: [150, 180], torso: 181, arm: { a: [8, 6] }, leg: { ankle: [150, 270], foot: 88 } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.5,  pose: { hip: [150, 168], arm: { a: [18, 14] }, leg: { ankle: [150, 258], foot: 52 } } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'hipcircle', name: '站姿提膝绕环', scene: ['commute', 'desk'], prop: 'bar', phase: ['抬膝', '落腿'],
    bpm: 72, bpr: 4, reps: 8, accents: [0, 2],
    muscles: { p: ['abductors'], s: ['hipflexors', 'abdominals'] },
    cues: ['支撑腿微屈，别锁死', '膝盖划一个大圈', '上身尽量不晃'],
    base: { hip: [150, 180], torso: 181, arm: { a: [60, 80] }, leg: { ankle: [150, 270], foot: 88 }, legB: { a: [8, 0, 88] } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.5,  pose: { legB: { a: [125, 0, 90] } } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'armcircle', name: '肩前绕环', scene: ['desk', 'commute'], prop: 'none', phase: ['上绕', '下绕'],
    bpm: 68, bpr: 4, reps: 10, accents: [0, 2],
    muscles: { p: ['deltoids'], s: ['traps', 'rhomboids'] },
    cues: ['肩膀放松，不要耸', '手臂伸直画圆', '幅度小一点也算数'],
    base: { hip: [150, 180], torso: 181, arm: { a: [95, 90] }, leg: { ankle: [150, 270], foot: 88 } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.25, pose: { arm: { a: [140, 135] } } },
      { at: 0.5,  pose: { arm: { a: [95, 90] } } },
      { at: 0.75, pose: { arm: { a: [55, 60] } } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'cheststretch', name: '扩胸开合', scene: ['desk'], prop: 'none', phase: ['打开', '合上'],
    bpm: 76, bpr: 2, reps: 12, accents: [0],
    muscles: { p: ['chest'], s: ['rhomboids', 'deltoids'] },
    cues: ['手臂伸直，别甩', '打开时肩胛骨往中间收', '呼吸别憋住'],
    base: { hip: [150, 180], torso: 181, arm: { a: [92, 90] }, leg: { ankle: [150, 270], foot: 88 } },
    keys: [
      { at: 0,   pose: {} },
      { at: 0.5, pose: { arm: { a: [186, 188] }, torso: 178 } },
      { at: 1,   pose: {} }
    ]
  },
  {
    id: 'catcow', name: '猫牛式伸展', scene: ['bed', 'sofa'], prop: 'mat', phase: ['塌背', '拱背'],
    bpm: 60, bpr: 4, reps: 8, accents: [0, 2],
    muscles: { p: ['lowerback'], s: ['abdominals', 'rhomboids'] },
    cues: ['四足撑，手腕在肩下', '拱背时呼气，塌背时吸气', '动作跟着呼吸走'],
    base: { hip: [150, 224], torso: 90, head: 0, arm: { hand: [200, 266], bend: -1 }, leg: { a: [0, -90, 270] } },
    keys: [
      { at: 0,   pose: { torso: 80, head: -18 } },
      { at: 0.5, pose: { torso: 100, head: 26 } },
      { at: 1,   pose: { torso: 80, head: -18 } }
    ]
  },
  {
    id: 'seatedcalf', name: '坐姿踮脚', scene: ['desk'], prop: 'chair', phase: ['提踵', '落跟'],
    bpm: 80, bpr: 2, reps: 16, accents: [0],
    muscles: { p: ['calves'], s: [] },
    cues: ['脚尖踩地不动，脚跟抬到最高', '顶上停半秒再慢慢落', '开会时也能做，不出声'],
    base: { hip: [150, 226], torso: 176, arm: { a: [70, 80] }, leg: { ankle: [196, 270], foot: 88 } },
    keys: [
      { at: 0,   pose: {} },
      { at: 0.5, pose: { hip: [150, 222], leg: { ankle: [200, 258], foot: 52 } } },
      { at: 1,   pose: {} }
    ]
  },
  {
    id: 'seatedknee', name: '坐姿抬膝', scene: ['desk'], prop: 'chair', phase: ['抬膝', '放下'], alt: true,
    bpm: 64, bpr: 4, reps: 10, accents: [0, 2],
    muscles: { p: ['abdominals', 'hipflexors'], s: ['quadriceps'] },
    cues: ['背别靠死椅背，微微收腹', '膝盖抬到接近胸口', '抬的时候呼气'],
    base: { hip: [150, 226], torso: 174, arm: { a: [70, 80] }, leg: { ankle: [196, 270], foot: 88 }, legB: { a: [90, 0, 88] } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { legB: { a: [118, -55, 90] } } },
      { at: 0.55, pose: { legB: { a: [118, -55, 90] } } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'seatedext', name: '坐姿伸膝', scene: ['desk'], prop: 'chair', phase: ['伸膝', '收回'], alt: true,
    bpm: 66, bpr: 4, reps: 10, accents: [0, 2],
    muscles: { p: ['quadriceps'], s: ['abdominals'] },
    cues: ['大腿别离椅面，只动膝盖', '伸到最直停一秒，感受大腿前侧收紧', '慢慢放，别砸下来'],
    base: { hip: [150, 226], torso: 176, arm: { a: [70, 80] }, leg: { ankle: [196, 270], foot: 88 }, legB: { a: [90, 0, 88] } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { legB: { a: [90, 88, 90] } } },
      { at: 0.55, pose: { legB: { a: [90, 88, 90] } } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'goodmorning', name: '站姿早安式', scene: ['home'], prop: 'mat', phase: ['俯身', '起身'],
    bpm: 62, bpr: 4, reps: 10, accents: [0, 2],
    muscles: { p: ['hamstrings', 'lowerback'], s: ['glutes'] },
    cues: ['屁股往后推，不是弯腰', '背保持一条直线', '腘绳肌有拉伸感就够，别硬下'],
    base: { hip: [150, 180], torso: 181, arm: { a: [5, 5] }, leg: { ankle: [150, 270], foot: 88 } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { hip: [150, 186], torso: 135, head: -14 } },
      { at: 0.55, pose: { hip: [150, 186], torso: 135, head: -14 } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'lunge', name: '原地弓步蹲', scene: ['home'], prop: 'mat', phase: ['下蹲', '起身'],
    bpm: 62, bpr: 4, reps: 10, accents: [0, 2],
    muscles: { p: ['quadriceps', 'glutes'], s: ['hamstrings', 'abdominals'] },
    cues: ['前脚膝盖对准脚尖', '后脚脚跟抬起，重心在两腿之间', '上身保持直立'],
    base: { hip: [150, 180], torso: 180, arm: { a: [40, 20] }, leg: { ankle: [196, 270], foot: 88 }, legB: { ankle: [104, 270], foot: 78 } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { hip: [150, 215], torso: 176 } },
      { at: 0.55, pose: { hip: [150, 215], torso: 176 } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'pushup', name: '俯卧撑', scene: ['home'], prop: 'mat', phase: ['下压', '撑起'],
    bpm: 58, bpr: 4, reps: 8, accents: [0, 2],
    muscles: { p: ['chest', 'triceps'], s: ['deltoids', 'abdominals'] },
    cues: ['手在肩正下方，肘往斜后方折', '身体像一块板，屁股别塌', '撑不起来就跪着做'],
    base: { hip: [150, 205], torso: 92, head: -16, arm: { hand: [214, 268], bend: -1 }, leg: { ankle: [112, 262], foot: 255 } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { hip: [150, 232], head: -8 } },
      { at: 0.55, pose: { hip: [150, 232], head: -8 } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'wallpush', name: '推墙俯卧撑', scene: ['desk', 'home'], prop: 'wall', phase: ['下压', '推回'],
    bpm: 66, bpr: 4, reps: 10, accents: [0, 2],
    muscles: { p: ['chest', 'triceps'], s: ['deltoids'] },
    cues: ['手撑墙与肩同高', '身体一条线往下靠', '推回时别锁死肘'],
    base: { hip: [150, 180], torso: 150, head: 8, arm: { hand: [238, 128], bend: -1 }, leg: { ankle: [150, 270], foot: 88 } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { hip: [172, 180] } },
      { at: 0.55, pose: { hip: [172, 180] } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'legcurl', name: '站姿后勾腿', scene: ['commute'], prop: 'bar', phase: ['勾腿', '放下'], alt: true,
    bpm: 68, bpr: 4, reps: 10, accents: [0, 2],
    muscles: { p: ['hamstrings'], s: ['glutes', 'calves'] },
    cues: ['大腿不动，只折小腿', '脚跟往屁股方向勾', '站不稳就扶一下扶手'],
    base: { hip: [150, 180], torso: 181, arm: { a: [60, 75] }, leg: { ankle: [150, 270], foot: 88 }, legB: { a: [6, 0, 88] } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { legB: { a: [0, 190, 180] } } },
      { at: 0.55, pose: { legB: { a: [0, 190, 180] } } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'legraise', name: '仰卧抬腿', scene: ['bed'], prop: 'bed', phase: ['抬腿', '放下'],
    bpm: 60, bpr: 4, reps: 10, accents: [0, 2],
    muscles: { p: ['abdominals'], s: ['hipflexors', 'quadriceps'] },
    cues: ['腰贴住床面，别反弓', '腿伸不直就微屈膝', '放到快贴床再抬起'],
    base: { hip: [170, 258], torso: 268, head: -6, arm: { a: [80, 84] }, leg: { a: [90, 90, 90] } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { leg: { a: [160, 160, 90] } } },
      { at: 0.55, pose: { leg: { a: [160, 160, 90] } } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'birddog', name: '鸟狗式', scene: ['bed'], prop: 'bed', phase: ['伸展', '收回'], alt: true,
    bpm: 56, bpr: 4, reps: 8, accents: [0, 2],
    muscles: { p: ['lowerback', 'glutes'], s: ['abdominals', 'hamstrings'] },
    cues: ['对侧手脚同时伸远', '骨盆别转，像顶着杯子', '伸出去时呼气'],
    base: {
      hip: [150, 200], torso: 90, head: 0,
      arm: { hand: [200, 252], bend: -1 }, armB: { hand: [200, 252], bend: -1 },
      leg: { ankle: [104, 252], foot: 270 }, legB: { ankle: [104, 252], foot: 270 }
    },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { arm: { hand: [266, 180], bend: -1 }, leg: { ankle: [62, 200], foot: 270 }, head: -14 } },
      { at: 0.55, pose: { arm: { hand: [266, 180], bend: -1 }, leg: { ankle: [62, 200], foot: 270 }, head: -14 } },
      { at: 1,    pose: {} }
    ]
  },
  {
    id: 'superman', name: '超人式', scene: ['bed'], prop: 'bed', phase: ['抬起', '落下'],
    bpm: 56, bpr: 4, reps: 8, accents: [0, 2],
    muscles: { p: ['lowerback'], s: ['glutes', 'hamstrings'] },
    cues: ['趴平，额头朝下', '手脚同时离开床面一点就够', '别仰脖子，看地面'],
    base: { hip: [150, 262], torso: 92, head: -6, arm: { a: [95, 92] }, leg: { a: [270, 270, 270] } },
    keys: [
      { at: 0,    pose: {} },
      { at: 0.45, pose: { torso: 86, head: -20, arm: { a: [140, 135] }, leg: { a: [250, 250, 270] } } },
      { at: 0.55, pose: { torso: 86, head: -20, arm: { a: [140, 135] }, leg: { a: [250, 250, 270] } } },
      { at: 1,    pose: {} }
    ]
  }
];

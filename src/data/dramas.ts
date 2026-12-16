export type DramaFormat = '真人剧' | '漫剧' | '精品微剧' | 'AI剧';

export type DramaGenre =
  | '古装'
  | '玄幻'
  | '都市'
  | '甜宠'
  | '悬疑'
  | '逆袭'
  | '年代'
  | '科幻'
  | '轻喜';

export type RankBoardId = 'hot' | 'new' | 'rating' | 'collect' | 'comic';

export type PosterMotif =
  | 'sword-moon'
  | 'crimson-palace'
  | 'neon-rain'
  | 'golden-gourd'
  | 'velvet-rose'
  | 'cyber-rift'
  | 'vintage-lamp'
  | 'eclipse-throne'
  | 'mist-peak'
  | 'starlight-stage'
  | 'rain-alley'
  | 'amber-letter';

export interface DramaPalette {
  bgFrom: string;
  bgMid: string;
  bgTo: string;
  accent: string;
  glow: string;
  ink: string;
}

export interface DramaComment {
  id: string;
  author: string;
  avatarColor: string;
  content: string;
  likes: number;
  time: string;
  episodeTag?: string;
}

export interface DramaSceneLine {
  speaker?: string;
  text: string;
  mood: string;
}

export interface Drama {
  id: string;
  title: string;
  shortTitle: string;
  tagline: string;
  format: DramaFormat;
  genres: string[];
  playCount?: number;
  seasonNumber?: number;
  tags: string[];
  year: number;
  totalEpisodes: number;
  status: '已完结' | '更新中';
  rating: number;
  heat: string;
  heatValue: number;
  collectCount: string;
  likeCount: string;
  commentCount: number;
  isNew?: boolean;
  isFeatured?: boolean;
  director: string;
  cast: string[];
  synopsis: string;
  motif: PosterMotif;
  palette: DramaPalette;
  boards: RankBoardId[];
  danmaku: string[];
  comments: DramaComment[];
  sceneLines: DramaSceneLine[];
  episodeDurationSec: number;
  coverUrl?: string;
  sourceRank?: number;
  sourceFormatKnown?: boolean;
  sourceStatusKnown?: boolean;
}

export const FORMAT_TABS: ('全部' | DramaFormat)[] = [
  '全部',
  '真人剧',
  '漫剧',
  '精品微剧',
  'AI剧',
];

export const GENRE_TABS: ('全部' | DramaGenre)[] = [
  '全部',
  '古装',
  '玄幻',
  '都市',
  '甜宠',
  '悬疑',
  '逆袭',
  '年代',
  '科幻',
  '轻喜',
];

export const RANK_BOARDS: {
  id: RankBoardId;
  label: string;
  subtitle: string;
  accent: string;
}[] = [
  {
    id: 'hot',
    label: '热播总榜',
    subtitle: '基于全站沉浸完播率与实时热度综合排序',
    accent: '#7D95B8',
  },
  {
    id: 'new',
    label: '黑马新剧',
    subtitle: '近 14 日上线即飙升的高口碑新锐短剧',
    accent: '#86A8A0',
  },
  {
    id: 'rating',
    label: '高分必看',
    subtitle: '精选节奏干脆、镜头高级的 9.2 分以上神作',
    accent: '#9E94BC',
  },
  {
    id: 'collect',
    label: '收藏热榜',
    subtitle: '观众反复二刷、加入私人片单最多的剧集',
    accent: '#7CA3BA',
  },
  {
    id: 'comic',
    label: '漫剧风云',
    subtitle: '国风玄幻与高燃末世动态漫剧精选榜单',
    accent: '#B38E9B',
  },
];

export const HOT_SEARCHES = [
  '踏月斩仙',
  '长夜逢春',
  '九重阙',
  '霓虹深处',
  '灵葫问道',
  '八零旧时光',
  '雾城回声',
  '星河逆旅',
];

export const DRAMAS: Drama[] = [
  {
    id: 'ta-yue-zhan-xian',
    title: '踏月问剑：谁教他一剑开天门的',
    shortTitle: '踏月问剑',
    tagline: '藏锋十载下山日，一剑霜寒十四州',
    format: '漫剧',
    genres: ['玄幻', '古装', '逆袭'],
    tags: ['玄幻仙侠', '隐藏实力', '高燃打戏', '国风美学'],
    year: 2026,
    totalEpisodes: 96,
    status: '已完结',
    rating: 9.6,
    heat: '8420万',
    heatValue: 8420,
    collectCount: '412.6万',
    likeCount: '986.4万',
    commentCount: 12840,
    isFeatured: true,
    director: '沈墨',
    cast: ['秦关', '南柔', '谢长风'],
    synopsis:
      '隐世剑修秦关奉师命下山履行旧约，众人皆笑他不过一介布衣凡夫。直到暗夜血月降临、宗门倾覆之际，他轻拂袖口残雪，剑鸣声起，方圆百里云海尽数俯首。',
    motif: 'sword-moon',
    palette: {
      bgFrom: '#171522',
      bgMid: '#261D2F',
      bgTo: '#0B0B10',
      accent: '#F4C47E',
      glow: '#9D6BFF',
      ink: '#FFE4B0',
    },
    boards: ['hot', 'rating', 'collect', 'comic'],
    danmaku: [
      '这个开篇构图电影感拉满！！',
      '剑出鞘那一帧我鸡皮疙瘩起来了',
      '质感绝了，完全不输大制作动画',
      '秦关：我真的只是来退婚的（拔剑）',
      'BGM 卡点太丝滑了，连刷二十集停不下来',
      '这灯光氛围，夜晚窝被窝看太享受了',
      '南柔那个眼神好绝，演技在线',
    ],
    comments: [
      {
        id: 'c1',
        author: '夜航船',
        avatarColor: '#F4C47E',
        content: '前十秒直接把我留住了，完全没有拖泥带水的废话，运镜和留白都很有味道。',
        likes: 3420,
        time: '12分钟前',
        episodeTag: '第1集',
      },
      {
        id: 'c2',
        author: '白露未晞',
        avatarColor: '#A78BFA',
        content: '本来只想随便看两集睡觉，结果一看表已经凌晨两点半了，根本停不下来。',
        likes: 1892,
        time: '48分钟前',
        episodeTag: '第18集',
      },
      {
        id: 'c3',
        author: '长安卖炭翁',
        avatarColor: '#FB923C',
        content: '名场面就在雪夜拔剑那一段，建议开全屏配耳机，氛围感直接封神。',
        likes: 964,
        time: '2小时前',
        episodeTag: '第32集',
      },
    ],
    sceneLines: [
      { speaker: '旁白', text: '那年大雪封山，世人皆以为青云剑脉早已断绝。', mood: '寒月孤影' },
      { speaker: '南柔', text: '你既无灵根，又无靠山，今夜踏入此门可曾想过退路？', mood: '暗流涌动' },
      { speaker: '秦关', text: '我师父说过，手里有剑的人，不必找退路。', mood: '剑意初醒' },
      { speaker: '剑鸣', text: '长剑出鞘半寸，满堂烛火齐熄，十丈飞雪骤停半空。', mood: '高燃爆发' },
    ],
    episodeDurationSec: 158,
  },
  {
    id: 'chang-ye-feng-chun',
    title: '长夜逢春：与君朝朝赴明月',
    shortTitle: '长夜逢春',
    tagline: '朱墙深院一局棋，落子无悔唯卿心',
    format: '真人剧',
    genres: ['古装', '甜宠'],
    tags: ['古风爱情', '先婚后爱', '双向奔赴', '服化道封神'],
    year: 2026,
    totalEpisodes: 82,
    status: '已完结',
    rating: 9.5,
    heat: '7910万',
    heatValue: 7910,
    collectCount: '368.2万',
    likeCount: '874.1万',
    commentCount: 9420,
    isFeatured: true,
    director: '林栖',
    cast: ['沈知微', '萧景辞'],
    synopsis:
      '一纸赐婚将落魄世家嫡女沈知微与权倾朝野的冷面王爷萧景辞绑在同一条船上。人前她温婉藏锋，人后与他共谋天下棋局；待长安灯火漫城，才知这一局他早已输了心。',
    motif: 'crimson-palace',
    palette: {
      bgFrom: '#2A1216',
      bgMid: '#431C1E',
      bgTo: '#0D0809',
      accent: '#F5C17B',
      glow: '#C84B31',
      ink: '#FFE9C6',
    },
    boards: ['hot', 'rating', 'collect'],
    danmaku: [
      '红衣撑伞这一幕太高级了吧！',
      '男女主眼神拉丝，氛围感拿捏死死的',
      '终于不是工业糖精，台词写得真雅致',
      '萧王爷表面冷漠，其实早动心了哈哈哈',
      '每一帧都可以直接截屏当壁纸',
    ],
    comments: [
      {
        id: 'c4',
        author: '青黛',
        avatarColor: '#F87171',
        content: '色调像老电影一样温润，男女主势均力敌的拉扯太上头了，二刷完毕。',
        likes: 2741,
        time: '25分钟前',
        episodeTag: '第12集',
      },
      {
        id: 'c5',
        author: '南风知意',
        avatarColor: '#FBBF24',
        content: '服化道真的用心，灯笼暖光打在脸上太有沉浸感了。',
        likes: 1120,
        time: '1小时前',
        episodeTag: '第5集',
      },
    ],
    sceneLines: [
      { speaker: '沈知微', text: '王爷既说这桩婚事只是各取所需，何必雨夜亲自来接？', mood: '宫灯微雨' },
      { speaker: '萧景辞', text: '长安夜深路滑，本王怕棋子走丢了。', mood: '克制试探' },
      { speaker: '沈知微', text: '那王爷可得握稳了，这枚棋子可不甘只听摆布。', mood: '锋芒暗露' },
      { speaker: '旁白', text: '檐下红灯轻晃，两道身影在雨幕中悄然并肩。', mood: '情愫暗生' },
    ],
    episodeDurationSec: 146,
  },
  {
    id: 'ni-hong-shen-chu',
    title: '霓虹深处：闪婚总裁深夜破防了',
    shortTitle: '霓虹深处',
    tagline: '午夜摩天楼的契约，动心的人先认输',
    format: '真人剧',
    genres: ['都市', '甜宠', '轻喜'],
    tags: ['都市爱情', '高颜值', '反差萌', '爽感拉满'],
    year: 2026,
    totalEpisodes: 78,
    status: '已完结',
    rating: 9.2,
    heat: '7180万',
    heatValue: 7180,
    collectCount: '294.5万',
    likeCount: '731.8万',
    commentCount: 6810,
    isNew: true,
    director: '周屿',
    cast: ['苏晚', '陆砚深'],
    synopsis:
      '独立建筑设计师苏晚阴差阳错与冷静克制的资本掌舵人陆砚深闪婚。本以为是一场相敬如宾的体面交易，却没想到这位向来滴水不漏的陆总，偏偏在她面前频频失控。',
    motif: 'neon-rain',
    palette: {
      bgFrom: '#121829',
      bgMid: '#241B38',
      bgTo: '#090A10',
      accent: '#F6C78A',
      glow: '#EC4899',
      ink: '#FCE7F3',
    },
    boards: ['hot', 'new', 'collect'],
    danmaku: [
      '都市夜景拍得像王家卫！太高级了',
      '陆总表面淡定，耳朵都红透了哈哈哈',
      '女主事业心超强，不恋爱脑看着真爽',
      '这质感不像短剧，像精品迷你剧！',
    ],
    comments: [
      {
        id: 'c6',
        author: '微醺气泡水',
        avatarColor: '#EC4899',
        content: '下班回来配外卖看简直不要太解压，节奏快还不降智！',
        likes: 1620,
        time: '19分钟前',
        episodeTag: '第9集',
      },
    ],
    sceneLines: [
      { speaker: '苏晚', text: '陆先生，协议第三条写得很清楚——互不干涉私人生活。', mood: '落地窗夜景' },
      { speaker: '陆砚深', text: '嗯，所以我现在以投资人的身份，顺路送你回家。', mood: '嘴硬心软' },
      { speaker: '苏晚', text: '……你家明明在城东，我家在城西。', mood: '轻喜交锋' },
      { speaker: '陆砚深', text: '绕城高架夜景不错，值得多看二十分钟。', mood: '心动瞬间' },
    ],
    episodeDurationSec: 138,
  },
  {
    id: 'wu-cheng-hui-sheng',
    title: '雾城回声：第七次目击',
    shortTitle: '雾城回声',
    tagline: '每一帧记忆都在撒谎，直到钟声敲响第七下',
    format: '精品微剧',
    genres: ['悬疑', '都市'],
    tags: ['时间循环', '高能反转', '电影质感', '烧脑'],
    year: 2026,
    totalEpisodes: 64,
    status: '已完结',
    rating: 9.7,
    heat: '6890万',
    heatValue: 6890,
    collectCount: '318.9万',
    likeCount: '695.0万',
    commentCount: 11230,
    isNew: true,
    director: '陈默',
    cast: ['林渡', '程雪'],
    synopsis:
      '法医林渡在雨夜老码头醒来，发现自己被困在同一天晚上 23:47。每一次重启，现场都会多出一张来自未来的证物照片。他必须在第七次钟声敲响前，找出藏在雾里的真凶。',
    motif: 'rain-alley',
    palette: {
      bgFrom: '#0F1B1E',
      bgMid: '#182C30',
      bgTo: '#070A0B',
      accent: '#8CE2D8',
      glow: '#2DD4BF',
      ink: '#E6FFFA',
    },
    boards: ['hot', 'new', 'rating'],
    danmaku: [
      '卧槽第14集这个反转我直接从沙发坐起来了',
      '冷青色调配雨声太绝了，沉浸感爆棚',
      '注意看第3集桌上的怀表，前面全是伏笔！',
      '这才是高级短剧该有的样子！',
    ],
    comments: [
      {
        id: 'c7',
        author: '胶片颗粒',
        avatarColor: '#2DD4BF',
        content: '每集两分半全是有效信息，完全不需要快进，悬疑迷狂喜。',
        likes: 2380,
        time: '34分钟前',
        episodeTag: '第24集',
      },
    ],
    sceneLines: [
      { speaker: '林渡', text: '23点47分……表针又停在了同一个刻度。', mood: '迷雾码头' },
      { speaker: '程雪', text: '别相信楼上穿风衣的人，上一次循环里，他手里拿着你的警徽。', mood: '危机逼近' },
      { speaker: '林渡', text: '你怎么知道上一次循环发生了什么？', mood: '骤然反转' },
      { speaker: '钟声', text: '远处老钟楼回响低沉，雨幕尽头亮起一束冷白车灯。', mood: '悬念拉满' },
    ],
    episodeDurationSec: 165,
  },
  {
    id: 'ling-hu-wen-dao',
    title: '灵葫仙缘：凡夫问道',
    shortTitle: '灵葫仙缘',
    tagline: '只想安静种田的凡人，手里葫芦却比仙帝还硬',
    format: '漫剧',
    genres: ['玄幻', '逆袭', '轻喜'],
    tags: ['法宝神器', '凡人修仙', '反套路', '轻松解压'],
    year: 2026,
    totalEpisodes: 108,
    status: '更新中',
    rating: 9.4,
    heat: '6540万',
    heatValue: 6540,
    collectCount: '322.0万',
    likeCount: '863.3万',
    commentCount: 8940,
    director: '江北',
    cast: ['二狗子', '青鸾'],
    synopsis:
      '山村苦命庄稼汉意外拾得一枚青金古葫芦，能催灵稻、能愈顽疾、更能化作通天法器。他本只想盖间大瓦房安稳度日，却架不住满天仙尊非要上门试剑。',
    motif: 'golden-gourd',
    palette: {
      bgFrom: '#1F190D',
      bgMid: '#362712',
      bgTo: '#0B0906',
      accent: '#FFD98E',
      glow: '#F59E0B',
      ink: '#FFF3D1',
    },
    boards: ['hot', 'collect', 'comic'],
    danmaku: [
      '这葫芦太离谱了，仙帝直接被收进去了哈哈哈',
      '反套路修仙看着太解压了',
      '金光特效好细腻，不刺眼很高级',
    ],
    comments: [
      {
        id: 'c8',
        author: '葫芦娃爷爷',
        avatarColor: '#F59E0B',
        content: '既轻松又爽，主角三观正不磨叽，一口气看了四十集。',
        likes: 1450,
        time: '1小时前',
        episodeTag: '第40集',
      },
    ],
    sceneLines: [
      { speaker: '长老', text: '区区一介种田凡夫，也敢拦我紫霄宗车驾？', mood: '嚣张压境' },
      { speaker: '二狗子', text: '你们踩坏了我三亩刚抽穗的灵稻，赔完再走。', mood: '淡定回怼' },
      { speaker: '青金葫芦', text: '葫芦口金霞漫卷，十万里剑阵瞬息化作漫天萤火。', mood: '法宝显威' },
    ],
    episodeDurationSec: 142,
  },
  {
    id: 'jiu-chong-que',
    title: '九重阙：嫡女归来掌风华',
    shortTitle: '九重阙',
    tagline: '昔日阶下囚，今朝执棋人',
    format: '真人剧',
    genres: ['古装', '逆袭', '悬疑'],
    tags: ['大女主', '宅斗权谋', '爽剧天花板', '步步为营'],
    year: 2026,
    totalEpisodes: 88,
    status: '已完结',
    rating: 9.5,
    heat: '6320万',
    heatValue: 6320,
    collectCount: '285.1万',
    likeCount: '712.4万',
    commentCount: 7430,
    director: '顾清欢',
    cast: ['谢明珠', '裴衍'],
    synopsis:
      '重回及笄之年，谢明珠撕下温顺假面。账本暗账、旧案疑云、朝堂风云，她以柔克刚步步设局，让昔日负她之人尽数自食恶果。',
    motif: 'eclipse-throne',
    palette: {
      bgFrom: '#1C141F',
      bgMid: '#311E33',
      bgTo: '#0A080C',
      accent: '#F4C47E',
      glow: '#C084FC',
      ink: '#FDE8C8',
    },
    boards: ['hot', 'rating', 'collect'],
    danmaku: [
      '女主智商全程在线，一集打脸一次太爽了',
      '构图好对称，中式美学稳稳拿捏',
      '裴大人护妻的方式好体面！',
    ],
    comments: [
      {
        id: 'c9',
        author: '疏影横斜',
        avatarColor: '#C084FC',
        content: '难得看到权谋逻辑经得起推敲的大女主短剧，强推！',
        likes: 1870,
        time: '2小时前',
      },
    ],
    sceneLines: [
      { speaker: '谢明珠', text: '上一世我信了你们的慈悲，这一世，我只信自己手里的筹码。', mood: '觉醒时刻' },
      { speaker: '裴衍', text: '京城风大，姑娘若要掀桌，不妨借我三千玄甲一用。', mood: '强强联手' },
    ],
    episodeDurationSec: 152,
  },
  {
    id: 'ba-ling-jiu-shi-guang',
    title: '八零旧时光：小巷春风暖',
    shortTitle: '八零旧时光',
    tagline: '一盏煤油灯，半碗阳春面，把清贫日子过成诗',
    format: '真人剧',
    genres: ['年代', '甜宠', '逆袭'],
    tags: ['年代致富', '烟火气', '治愈系', '先婚后爱'],
    year: 2026,
    totalEpisodes: 84,
    status: '已完结',
    rating: 9.3,
    heat: '5940万',
    heatValue: 5940,
    collectCount: '241.0万',
    likeCount: '618.9万',
    commentCount: 5320,
    director: '许安',
    cast: ['林穗', '周建明'],
    synopsis:
      '1984 年南方小城，裁缝铺姑娘林穗凭一双巧手与超前眼光，从缝纫机前的小作坊起步，带着全家人一步步走出弄堂，也收获了最炽热踏实的双向奔赴。',
    motif: 'vintage-lamp',
    palette: {
      bgFrom: '#231A12',
      bgMid: '#3C2A1A',
      bgTo: '#0D0A08',
      accent: '#F6C983',
      glow: '#D97706',
      ink: '#FEF3C7',
    },
    boards: ['hot', 'collect'],
    danmaku: [
      '暖黄胶片色调太治愈了，像回到外婆家',
      '男女主一起摆摊那几集看得我姨母笑',
      '没有狗血误会，全员长嘴，好评！',
    ],
    comments: [
      {
        id: 'c10',
        author: '橘子汽水',
        avatarColor: '#D97706',
        content: '烟火气特别足，看年代剧就是图个温暖踏实。',
        likes: 980,
        time: '3小时前',
      },
    ],
    sceneLines: [
      { speaker: '林穗', text: '这批灯芯绒做好了，明早赶头班车去市里百货大楼谈摊位。', mood: '弄堂暖灯' },
      { speaker: '周建明', text: '车票我买好了，干粮也给你烙了葱油饼，我陪你去。', mood: '烟火温情' },
    ],
    episodeDurationSec: 140,
  },
  {
    id: 'xing-he-ni-lv',
    title: '星河逆旅：2099 轨道求生',
    shortTitle: '星河逆旅',
    tagline: '空间站失联倒计时，人类最后的火种在他手中',
    format: 'AI剧',
    genres: ['科幻', '悬疑', '逆袭'],
    tags: ['硬核科幻', '视觉奇观', 'AI电影级', '末世求生'],
    year: 2026,
    totalEpisodes: 60,
    status: '更新中',
    rating: 9.4,
    heat: '5680万',
    heatValue: 5680,
    collectCount: '219.4万',
    likeCount: '542.1万',
    commentCount: 6190,
    isNew: true,
    director: '陆星河',
    cast: ['陈启', 'AI-诺亚'],
    synopsis:
      '近地轨道太阳风暴突袭，深空维修师陈启成为空间站唯一清醒的幸存者。当 AI 领航员宣布启动休眠舱自毁程序，他必须在失重与黑暗中重启核心引擎。',
    motif: 'cyber-rift',
    palette: {
      bgFrom: '#0B1324',
      bgMid: '#152544',
      bgTo: '#06080E',
      accent: '#7DD3FC',
      glow: '#38BDF8',
      ink: '#E0F2FE',
    },
    boards: ['hot', 'new', 'rating'],
    danmaku: [
      'AI剧已经进化到这个水准了吗？！镜头太震撼了',
      '宇宙寂静感配低频音效绝了',
      '每一集都在心跳加速',
    ],
    comments: [
      {
        id: 'c11',
        author: '深空观测站',
        avatarColor: '#38BDF8',
        content: '光影和空间尺度感非常出色，科幻短剧的新标杆。',
        likes: 1520,
        time: '50分钟前',
      },
    ],
    sceneLines: [
      { speaker: 'AI-诺亚', text: '警告：氧气储备剩余 18%，建议立即放弃三号舱段。', mood: '深空警报' },
      { speaker: '陈启', text: '三号舱里有十二万人的基因库，关掉自动锁，我手动接管。', mood: '孤勇逆行' },
    ],
    episodeDurationSec: 150,
  },
  {
    id: 'chu-jian-mei-gui',
    title: '初见玫瑰：晚风知我意',
    shortTitle: '初见玫瑰',
    tagline: '暗恋七年的重逢，他把整个春天的玫瑰都留给了她',
    format: '精品微剧',
    genres: ['都市', '甜宠'],
    tags: ['破镜重圆', '浪漫电影感', '高甜', '声控福利'],
    year: 2026,
    totalEpisodes: 72,
    status: '已完结',
    rating: 9.3,
    heat: '5410万',
    heatValue: 5410,
    collectCount: '264.8万',
    likeCount: '630.5万',
    commentCount: 4890,
    director: '温言',
    cast: ['姜梨', '纪淮'],
    synopsis:
      '大提琴手姜梨回国首演当晚，台下第一排空位上放着一束带露白玫瑰。七年未见的少年如今已是闻名业界的指挥家，重逢第一句却是：“姜梨，这次别再跑了。”',
    motif: 'velvet-rose',
    palette: {
      bgFrom: '#231018',
      bgMid: '#3C1826',
      bgTo: '#0B0709',
      accent: '#FDA4AF',
      glow: '#E11D48',
      ink: '#FFE4E6',
    },
    boards: ['rating', 'collect'],
    danmaku: [
      '音乐厅那段光影美哭了！',
      '暗恋成真的细节太戳人了',
      '救命，这俩人的声线太配了吧',
    ],
    comments: [
      {
        id: 'c12',
        author: '玫瑰气泡酒',
        avatarColor: '#FB7185',
        content: '配乐高级得像院线爱情片，晚上看特别放松。',
        likes: 1210,
        time: '1小时前',
      },
    ],
    sceneLines: [
      { speaker: '纪淮', text: '七年前你欠我一场合奏，今晚正好补上。', mood: '音乐厅余晖' },
      { speaker: '姜梨', text: '纪指挥，我的琴弦可比七年前更难配合。', mood: '温柔拉扯' },
    ],
    episodeDurationSec: 135,
  },
  {
    id: 'gong-lu-qiu-sheng',
    title: '公路求生榜一：第四季',
    shortTitle: '公路求生榜一',
    tagline: '迷雾高速无尽延伸，榜一大佬单车闯 S 级副本',
    format: '漫剧',
    genres: ['科幻', '悬疑', '逆袭'],
    tags: ['末世副本', '规则怪谈', '智斗爽感', '高燃'],
    year: 2026,
    totalEpisodes: 100,
    status: '更新中',
    rating: 9.5,
    heat: '7995万',
    heatValue: 7995,
    collectCount: '349.4万',
    likeCount: '839.3万',
    commentCount: 10450,
    isNew: true,
    director: '陆沉',
    cast: ['独孤求败', '狸猫'],
    synopsis:
      '全人类被卷入无尽迷雾公路求生游戏。独孤求败凭极致冷静与逆天改装越野车，闯入死亡率高达 99% 的 S 级活体夜市副本，在层层诡异规则中杀出一条生路。',
    motif: 'cyber-rift',
    palette: {
      bgFrom: '#10141C',
      bgMid: '#1C2533',
      bgTo: '#07080B',
      accent: '#F4C47E',
      glow: '#F97316',
      ink: '#FFEDD5',
    },
    boards: ['hot', 'new', 'comic'],
    danmaku: [
      '第四季画质全面升级！压迫感太强了',
      'S级副本Boss睁眼那段帅呆了',
      '规则怪谈+公路升级流，完美戳中爽点',
    ],
    comments: [
      {
        id: 'c13',
        author: '夜行改装车',
        avatarColor: '#F97316',
        content: '从第一季追到第四季，节奏依然丝滑不注水。',
        likes: 2150,
        time: '15分钟前',
      },
    ],
    sceneLines: [
      { speaker: '系统提示', text: '已驶入 S 级隐藏副本「百鬼夜市」，请勿在午夜前熄灭车灯。', mood: '迷雾降临' },
      { speaker: '独孤求败', text: '规则越严的地方，奖励越厚。踩油门，直接撞进去。', mood: '高能破局' },
    ],
    episodeDurationSec: 155,
  },
  {
    id: 'yun-shan-jian-ge',
    title: '云山听雨：谪仙下凡日常',
    shortTitle: '云山听雨',
    tagline: '一壶清茶听风雨，半卷道经定乾坤',
    format: 'AI剧',
    genres: ['玄幻', '古装', '轻喜'],
    tags: ['新中式水墨', '治愈玄幻', '东方美学', '慢节奏爽剧'],
    year: 2026,
    totalEpisodes: 66,
    status: '已完结',
    rating: 9.2,
    heat: '4980万',
    heatValue: 4980,
    collectCount: '198.2万',
    likeCount: '476.0万',
    commentCount: 3920,
    director: '清越',
    cast: ['谢青云', '小狐妖'],
    synopsis:
      '天界最懒散的青云剑仙被贬凡间经营一间山顶茶寮，谁知各路妖怪与落魄书生接连上门求助，喝杯茶的工夫便顺手平了人间百态不平事。',
    motif: 'mist-peak',
    palette: {
      bgFrom: '#101D1A',
      bgMid: '#1C342D',
      bgTo: '#070B0A',
      accent: '#A7F3D0',
      glow: '#10B981',
      ink: '#ECFDF5',
    },
    boards: ['rating', 'new'],
    danmaku: [
      '水墨青山画风太洗眼睛了',
      '小狐妖泡茶的样子好可爱',
      '适合睡前看，轻松又有爽点',
    ],
    comments: [
      {
        id: 'c14',
        author: '竹林听风',
        avatarColor: '#10B981',
        content: '东方意境做得太到位了，配色非常克制高级。',
        likes: 890,
        time: '4小时前',
      },
    ],
    sceneLines: [
      { speaker: '谢青云', text: '山外尘嚣太重，进门先喝半盏明前茶，再说你的委屈。', mood: '青山细雨' },
      { speaker: '小狐妖', text: '师父，门外那条恶龙又来要债了！', mood: '轻松日常' },
    ],
    episodeDurationSec: 132,
  },
  {
    id: 'wan-gu-di-yi-zong',
    title: '万古第一宗：从签到召唤开始无敌',
    shortTitle: '万古第一宗',
    tagline: '禁区之上起宗门，一剑压尽诸天圣王',
    format: '漫剧',
    genres: ['玄幻', '逆袭'],
    tags: ['宗门养成', '系统召唤', '奇幻脑洞', '无敌流'],
    year: 2026,
    totalEpisodes: 112,
    status: '更新中',
    rating: 9.1,
    heat: '6140万',
    heatValue: 6140,
    collectCount: '234.6万',
    likeCount: '589.5万',
    commentCount: 6410,
    director: '玄冥',
    cast: ['林玄', '剑灵'],
    synopsis:
      '三日之内剑骨献上，否则灭族。绝境之中少主林玄于万古禁区签到立宗，召唤诸天剑圣坐镇山门。待圣旨压境之日，万剑齐鸣，一夜覆圣朝！',
    motif: 'sword-moon',
    palette: {
      bgFrom: '#1B1410',
      bgMid: '#312116',
      bgTo: '#090706',
      accent: '#F4C47E',
      glow: '#EA580C',
      ink: '#FFEDD5',
    },
    boards: ['hot', 'comic'],
    danmaku: [
      '宗门升起那一刻太燃了！！',
      '无脑爽剧还得看万古第一宗',
      '召唤大帝护徒弟这段反复回看',
    ],
    comments: [
      {
        id: 'c15',
        author: '剑意凌霄',
        avatarColor: '#EA580C',
        content: '下班解压神剧，全程高能无尿点。',
        likes: 1120,
        time: '2小时前',
      },
    ],
    sceneLines: [
      { speaker: '林玄', text: '今日起，万古禁区便是我青玄宗山门。来者是客，犯者必诛。', mood: '宗门初立' },
      { speaker: '剑灵', text: '叮！已召唤远古剑圣降临，敌方阵营威压清零。', mood: '绝对压制' },
    ],
    episodeDurationSec: 148,
  },
  {
    id: 'lu-xiao-jie-li-zhi',
    title: '陆小姐高调离职，全公司都慌了',
    shortTitle: '陆小姐高调离职',
    tagline: '当幕后王牌摘下工牌，谁才是真正的底牌',
    format: '真人剧',
    genres: ['都市', '逆袭', '轻喜'],
    tags: ['职场爽剧', '大女主', '实力打脸', '节奏飞起'],
    year: 2026,
    totalEpisodes: 67,
    status: '已完结',
    rating: 9.1,
    heat: '5260万',
    heatValue: 5260,
    collectCount: '189.0万',
    likeCount: '512.7万',
    commentCount: 4230,
    director: '许知南',
    cast: ['陆知遥', '顾沉'],
    synopsis:
      '撑起集团半壁江山的首席架构师陆知遥被新空降高管架空，她毫不恋战当场递交辞呈。三小时后，核心客户集体解约，全公司连夜堵在楼下求她回头。',
    motif: 'starlight-stage',
    palette: {
      bgFrom: '#161421',
      bgMid: '#25213A',
      bgTo: '#09080E',
      accent: '#F4C47E',
      glow: '#818CF8',
      ink: '#E0E7FF',
    },
    boards: ['collect', 'new'],
    danmaku: [
      '打工人看得极度舒适哈哈哈！',
      '陆姐甩工牌那一刻太帅了',
      '每集都在替打工人出气',
    ],
    comments: [
      {
        id: 'c16',
        author: '准点下班',
        avatarColor: '#818CF8',
        content: '通勤路上看完了，爽感密集又不尴尬。',
        likes: 940,
        time: '5小时前',
      },
    ],
    sceneLines: [
      { speaker: '陆知遥', text: '交接文档发你邮箱了，顺便提醒一句，核心密钥今晚十二点到期。', mood: '优雅反击' },
      { speaker: '顾沉', text: '陆小姐，我的新公司正好缺一位联合创始人，股权对半。', mood: '强强联手' },
    ],
    episodeDurationSec: 128,
  },
  {
    id: 'nan-chu-xiang-wan',
    title: '南初向晚：旧信里的秘密',
    shortTitle: '南初向晚',
    tagline: '一封尘封十年的退信，改写两个人的盛夏',
    format: '精品微剧',
    genres: ['年代', '悬疑', '甜宠'],
    tags: ['文艺治愈', '时光秘密', '高分口碑', '细腻质感'],
    year: 2026,
    totalEpisodes: 64,
    status: '已完结',
    rating: 9.6,
    heat: '4720万',
    heatValue: 4720,
    collectCount: '256.3万',
    likeCount: '594.0万',
    commentCount: 5180,
    director: '宋怀',
    cast: ['南初', '沈向晚'],
    synopsis:
      '老邮局拆迁前夜，文物修复师南初在旧信箱夹层发现一封十年前未能寄出的挂号信。顺着邮戳追溯，她揭开了少年时期那场不告而别背后的温柔真相。',
    motif: 'amber-letter',
    palette: {
      bgFrom: '#1E1612',
      bgMid: '#36241B',
      bgTo: '#0A0807',
      accent: '#F5C484',
      glow: '#D97706',
      ink: '#FEF3C7',
    },
    boards: ['rating', 'collect'],
    danmaku: [
      '好久没看过这么温柔又有悬念的短剧了',
      '每一帧的暖调光影都像电影',
      '看到第45集拆信直接破防',
    ],
    comments: [
      {
        id: 'c17',
        author: '夏夜风铃',
        avatarColor: '#F59E0B',
        content: '安静看完的一部宝藏剧，后劲很足。',
        likes: 1640,
        time: '3小时前',
      },
    ],
    sceneLines: [
      { speaker: '南初', text: '原来十年前那天，你真的在站台等到了最后一班车。', mood: '尘封回响' },
      { speaker: '沈向晚', text: '信迟到了十年，但收信人总算还在眼前。', mood: '盛夏重逢' },
    ],
    episodeDurationSec: 144,
  },
  {
    id: 'jue-xing-wei-shen',
    title: '觉醒伪神：神明弃我，我自为神',
    shortTitle: '觉醒伪神',
    tagline: '凡躯斩落七印剑主，于万丈深渊燃起神火',
    format: '漫剧',
    genres: ['玄幻', '科幻', '逆袭'],
    tags: ['暗黑神话', '高燃群像', '极炫特效', '热门续作'],
    year: 2026,
    totalEpisodes: 90,
    status: '更新中',
    rating: 9.4,
    heat: '7864万',
    heatValue: 7864,
    collectCount: '298.8万',
    likeCount: '796.5万',
    commentCount: 8320,
    isNew: true,
    director: '苍梧',
    cast: ['陈昊宇', '99号'],
    synopsis:
      '龙目城一役，少年陈昊宇以半神之躯越级斩落七印剑主。为夺回伙伴魂魄，他孤身闯入千渊海秘境，在旧神废墟之上重铸属于凡人的新纪元。',
    motif: 'eclipse-throne',
    palette: {
      bgFrom: '#16111D',
      bgMid: '#2E1A36',
      bgTo: '#08060B',
      accent: '#F6C67E',
      glow: '#9333EA',
      ink: '#F3E8FF',
    },
    boards: ['hot', 'new', 'comic'],
    danmaku: [
      '这暗黑金紫配色帅炸了！',
      '陈昊宇单挑神殿那段直接封神',
      '漫剧里打戏最丝滑的一部',
    ],
    comments: [
      {
        id: 'c18',
        author: '千渊行者',
        avatarColor: '#9333EA',
        content: '压迫感和燃点都拉满，每集结尾断章精准到令人抓狂。',
        likes: 1790,
        time: '40分钟前',
      },
    ],
    sceneLines: [
      { speaker: '陈昊宇', text: '神明既以凡人为刍狗，今日便让这神座换个主人。', mood: '神火重燃' },
      { speaker: '99号', text: '核心超载 300%，全员武装展开——准备弑神。', mood: '终极爆发' },
    ],
    episodeDurationSec: 160,
  },
  {
    id: 'xu-ni-xiang-yang',
    title: '许你向阳：日久生情指南',
    shortTitle: '许你向阳',
    tagline: '海边民宿的三十天，把所有遗憾晒成晴天',
    format: '真人剧',
    genres: ['都市', '甜宠', '轻喜'],
    tags: ['海岛治愈', '轻喜剧', '高颜值', '下饭神剧'],
    year: 2026,
    totalEpisodes: 76,
    status: '已完结',
    rating: 9.2,
    heat: '4850万',
    heatValue: 4850,
    collectCount: '210.4万',
    likeCount: '528.9万',
    commentCount: 3650,
    director: '程屿',
    cast: ['向阳', '许清禾'],
    synopsis:
      '辞职散心的摄影师许清禾误入海岛一家濒临歇业的落日民宿，与毒舌却厨艺满分的老板向阳达成“拍照换食宿”协议。海风、吉他与日落，让两颗紧绷的心悄然松绑。',
    motif: 'starlight-stage',
    palette: {
      bgFrom: '#1C1814',
      bgMid: '#3A281D',
      bgTo: '#0A0908',
      accent: '#FBD38D',
      glow: '#F59E0B',
      ink: '#FFFBEB',
    },
    boards: ['collect', 'rating'],
    danmaku: [
      '海边落日的色调太舒服了，好想去度假',
      '这俩人互怼我能看一百集',
      '配乐轻快，吃完晚饭看特别解压',
    ],
    comments: [
      {
        id: 'c19',
        author: '海盐芝士',
        avatarColor: '#FBBF24',
        content: '轻松自然不油腻，小甜剧里的清流。',
        likes: 760,
        time: '6小时前',
      },
    ],
    sceneLines: [
      { speaker: '许清禾', text: '落日还有七分钟，老板麻烦别动，这个逆光绝了。', mood: '海岛余晖' },
      { speaker: '向阳', text: '拍我可以，今晚洗碗归你。', mood: '轻松斗嘴' },
    ],
    episodeDurationSec: 130,
  },
];

export function getEpisodeTitle(drama: Drama, ep: number): string {
  const milestones: Record<number, string> = {
    1: '序幕初启',
    2: '锋芒初露',
    3: '暗夜交锋',
    4: '破局之始',
    5: '风云骤起',
    6: '惊鸿一瞥',
    7: '棋逢对手',
    8: '真相一角',
    9: '孤注一掷',
    10: '名场面高燃',
  };
  const suffix = milestones[((ep - 1) % 10) + 1];
  return `第 ${ep} 集 · ${suffix}`;
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Editable content and defaults. Paths are relative to index.html. */
window.SpaceObservatoryConfig = {
  starfield: "assets/nasa-starfield.jpg",
  physics: {
    dt: 1 / 240,
    sunMass: 1200
  },
  defaults: {
        speed: 1,
        gravity: 1,
        rotationSpeed: 1,
        bloom: 0.85,
        exposure: 1.18,
        starDensity: 14000,
        showOrbits: true,
        showLabels: true,
        showBelt: true,
        autoRotate: true,
        atmosphere: true,
        eclipse: true,
        corona: true,
        follow: true,
        freeFlight: false,
        trails: true,
        prediction: true
      },
  planets: [
        {
          key: "venus", name: "金星", en: "Venus", type: 1, color: "#e7c27d", rgb: "231,194,125",
          orbit: 24, phase: 0.4, mass: 0.006, radius: 2.8, inclination: 3.39, node: 12,
          axialTilt: 177.4, rotationDays: -243, spinRate: -0.022,
          diameter: "12,104 km", period: "224.7 d", day: "243 d", moons: "0",
          copy: "被浓密硫酸云覆盖的炽热世界，逆向自转，表面气压约为地球的 92 倍。"
        },
        {
          key: "earth", name: "地球", en: "Earth", type: 2, color: "#4aa3df", rgb: "74,163,223",
          orbit: 38, phase: 2.2, mass: 0.0072, radius: 3.0, inclination: 0, node: 0,
          axialTilt: 23.44, rotationDays: 1, spinRate: 0.34,
          diameter: "12,742 km", period: "365.25 d", day: "23.9 h", moons: "1",
          copy: "目前唯一已知存在生命的行星，液态水覆盖约 71% 的表面，拥有富含氧气的蓝色大气。"
        },
        {
          key: "mars", name: "火星", en: "Mars", type: 3, color: "#c97142", rgb: "201,113,66",
          orbit: 54, phase: 4.1, mass: 0.00077, radius: 2.5, inclination: 1.85, node: 49,
          axialTilt: 25.19, rotationDays: 1.03, spinRate: 0.33,
          diameter: "6,779 km", period: "687 d", day: "24.6 h", moons: "2",
          copy: "拥有太阳系最高的火山奥林帕斯山，红色来自表面氧化铁，两极保存着水冰与干冰。"
        },
        {
          key: "jupiter", name: "木星", en: "Jupiter", type: 4, color: "#d8b48b", rgb: "216,180,139",
          orbit: 92, phase: 5.4, mass: 1.14, radius: 8.5, inclination: 1.3, node: 100,
          axialTilt: 3.13, rotationDays: 0.41, spinRate: 0.52,
          diameter: "139,820 km", period: "11.86 y", day: "9.9 h", moons: "90+",
          copy: "太阳系最大的气态巨行星，大红斑是持续数百年的巨型反气旋风暴。"
        },
        {
          key: "saturn", name: "土星", en: "Saturn", type: 5, color: "#e3cf9b", rgb: "227,207,155",
          orbit: 132, phase: 1.2, mass: 0.336, radius: 7.2, inclination: 2.49, node: 113,
          axialTilt: 26.73, rotationDays: 0.45, spinRate: 0.49,
          diameter: "116,460 km", period: "29.45 y", day: "10.7 h", moons: "140+",
          copy: "以壮丽的冰质环系闻名，平均密度低于水，极光与六边形北极风暴格外醒目。"
        },
        {
          key: "uranus", name: "天王星", en: "Uranus", type: 6, color: "#8ed7df", rgb: "142,215,223",
          orbit: 178, phase: 3.3, mass: 0.144, radius: 5.2, inclination: 0.77, node: 74,
          axialTilt: 97.77, rotationDays: -0.72, spinRate: -0.4,
          diameter: "50,724 km", period: "84 y", day: "17.2 h", moons: "28",
          copy: "自转轴几乎躺在轨道平面上，像一颗侧滚的冰巨星，大气中的甲烷赋予青蓝色。"
        },
        {
          key: "neptune", name: "海王星", en: "Neptune", type: 7, color: "#4f6fd8", rgb: "79,111,216",
          orbit: 230, phase: 5.8, mass: 0.168, radius: 5.0, inclination: 1.77, node: 131,
          axialTilt: 28.32, rotationDays: 0.67, spinRate: 0.47,
          diameter: "49,244 km", period: "164.8 y", day: "16.1 h", moons: "16",
          copy: "太阳系最外侧的行星，深蓝大气中存在超过 2,000 km/h 的超音速风暴。"
        }
      ],
  galaxies: [
        { key: "milkyway", name: "银河系", en: "Milky Way", type: 100, kind: "spiral", pos: [0, 0, 0], radius: 70, color: "#9fb7d4", rgb: "159,183,212", diameter: "100,000 ly", period: "Local Group", day: "—", moons: "Solar System", copy: "我们所在的棒旋星系，直径约十万光年，太阳系位于猎户臂。" },
        { key: "andromeda", name: "仙女座星系", en: "Andromeda", type: 100, kind: "spiral", pos: [250, 45, -130], radius: 92, color: "#d2bda8", rgb: "210,189,168", diameter: "220,000 ly", period: "2.5 Mly", day: "—", moons: "M31", copy: "本星系群最大的星系，正以约每秒 110 千米接近银河系。" },
        { key: "triangulum", name: "三角座星系", en: "Triangulum", type: 100, kind: "spiral", pos: [-190, -35, -170], radius: 58, color: "#9fc8d8", rgb: "159,200,216", diameter: "60,000 ly", period: "2.7 Mly", day: "—", moons: "M33", copy: "本星系群第三大星系，拥有活跃的恒星形成区。" },
        { key: "whirlpool", name: "涡状星系", en: "Whirlpool", type: 100, kind: "spiral", pos: [135, 125, 195], radius: 62, color: "#b7a7d8", rgb: "183,167,216", diameter: "76,000 ly", period: "23 Mly", day: "—", moons: "M51", copy: "拥有清晰旋臂与伴星系的经典正面螺旋星系。" },
        { key: "sombrero", name: "草帽星系", en: "Sombrero", type: 100, kind: "elliptical", pos: [-275, 85, 135], radius: 54, color: "#d8c7a6", rgb: "216,199,166", diameter: "50,000 ly", period: "29 Mly", day: "—", moons: "M104", copy: "巨大核球与侧向尘埃环构成醒目的草帽轮廓。" },
        { key: "lmc", name: "大麦哲伦云", en: "Large Magellanic Cloud", type: 100, kind: "irregular", pos: [-135, -95, 235], radius: 48, color: "#9fc7b5", rgb: "159,199,181", diameter: "14,000 ly", period: "163 kly", day: "—", moons: "LMC", copy: "银河系的卫星星系，拥有蜘蛛星云与大量新生恒星。" },
        { key: "smallcloud", name: "小麦哲伦云", en: "Small Magellanic Cloud", type: 100, kind: "irregular", pos: [-205, -55, 185], radius: 34, color: "#b8c9e0", rgb: "184,201,224", diameter: "7,000 ly", period: "200 kly", day: "—", moons: "SMC", copy: "与银河系和大麦哲伦云存在引力相互作用的矮星系。" },
        { key: "pinwheel", name: "风车星系", en: "Pinwheel", type: 100, kind: "spiral", pos: [335, -120, 85], radius: 86, color: "#a9c4df", rgb: "169,196,223", diameter: "170,000 ly", period: "21 Mly", day: "—", moons: "M101", copy: "正面朝向地球的巨大旋涡星系，拥有大量明亮恒星形成区。" },
        { key: "centaurusa", name: "半人马座 A", en: "Centaurus A", type: 100, kind: "elliptical", pos: [-355, 150, -225], radius: 66, color: "#d1b58f", rgb: "209,181,143", diameter: "60,000 ly", period: "12 Mly", day: "—", moons: "NGC 5128", copy: "被显著尘埃带贯穿的椭圆星系，中心存在活跃超大质量黑洞。" },
        { key: "sculptor", name: "玉夫座星系", en: "Sculptor", type: 100, kind: "spiral", pos: [85, -220, -285], radius: 56, color: "#b8c9cf", rgb: "184,201,207", diameter: "90,000 ly", period: "11.4 Mly", day: "—", moons: "NGC 253", copy: "邻近的星暴星系，内部正在快速诞生大量新恒星。" },
        { key: "blackeye", name: "黑眼星系", en: "Black Eye", type: 100, kind: "spiral", pos: [-95, 260, 265], radius: 47, color: "#c4b6d8", rgb: "196,182,216", diameter: "52,000 ly", period: "17 Mly", day: "—", moons: "M64", copy: "明亮核球旁有独特暗尘埃带，形似一只黑色眼睛。" },
        { key: "cartwheel", name: "车轮星系", en: "Cartwheel", type: 100, kind: "spiral", pos: [365, 185, -265], radius: 61, color: "#9fc9c4", rgb: "159,201,196", diameter: "150,000 ly", period: "500 Mly", day: "—", moons: "ESO 350-40", copy: "由星系碰撞形成的环状星系，明亮新恒星沿冲击波环分布。" }
      ],
  gallery: [
        {
          key: "ngc3324", title: "船底座的“宇宙悬崖”", subject: "NGC 3324 · 恒星形成区",
          url: "assets/gallery/weic2205a.jpg", credit: "NASA, ESA, CSA, STScI",
          target: { mode: "observation", shape: "pillars" }, distance: "约 7,600 光年", scale: "视场约 35 光年", category: "恒星形成区",
          physics: "新生大质量恒星发出强烈紫外辐射，侵蚀分子云边缘；辐射压力与恒星风继续塑造尘埃柱，并触发局部坍缩。",
          appearance: "韦布近红外影像中，尘埃呈砖红与琥珀色，电离气体与年轻恒星呈青蓝色。",
          model: "以粒子云、尘埃柱和年轻蓝星重建三维结构；颜色为科学可视化伪彩色，并非肉眼所见。",
          source: "https://science.nasa.gov/mission/webb/"
        },
        {
          key: "hcg92", title: "斯蒂芬五重星系", subject: "HCG 92 · 星系相互作用",
          url: "assets/gallery/weic2208a.jpg", credit: "NASA, ESA, CSA, STScI",
          target: { mode: "observation", shape: "quintet" }, distance: "约 2.9 亿光年", scale: "5 个成员星系", category: "致密星系群",
          physics: "其中四个星系处于相近距离，引力潮汐拉出恒星与气体潮汐尾；前景星系 NGC 7320 距离我们更近。",
          appearance: "多个椭圆与旋涡星系紧密聚集，伴生蓝色恒星形成区和细长潮汐弧。",
          model: "使用五组不同形态的粒子星系，并加入潮汐偏移与相互作用弧；不是完整星系并合数值模拟。",
          source: "https://science.nasa.gov/mission/webb/"
        },
        {
          key: "ngc3132", title: "南环状星云", subject: "NGC 3132 · 双星谢幕",
          url: "assets/gallery/weic2207a.jpg", credit: "NASA, ESA, CSA, STScI",
          target: { mode: "observation", shape: "planetary" }, distance: "约 2,500 光年", scale: "直径约 0.5 光年", category: "行星状星云",
          physics: "类太阳恒星在晚期抛射外层，炽热白矮星照亮电离气体；中心双星与喷流影响壳层形状。",
          appearance: "蓝色对应电离氧，红色来自含氮气体与尘埃；内外壳层近似同心。",
          model: "双壳层粒子、中央高温源与尘埃环共同构成；未求解完整辐射流体力学。",
          source: "https://science.nasa.gov/mission/webb/"
        },
        {
          key: "smacs0723", title: "韦布首张深空场", subject: "SMACS 0723 · 引力透镜星系团",
          url: "assets/gallery/weic2209a.jpg", credit: "NASA, ESA, CSA, STScI",
          target: { mode: "observation", shape: "lensing" }, distance: "约 46 亿光年", scale: "大质量星系团", category: "引力透镜",
          physics: "星系团暗物质引力弯曲背景星系光线，形成拉长弧与多重像；透镜本身也在持续并合。",
          appearance: "明亮成员星系周围分布大量弯曲的蓝白色背景星系弧。",
          model: "粒子成员星系加近似爱因斯坦弧；属于科学可视化，不是完整广义相对论光线追踪。",
          source: "https://science.nasa.gov/mission/webb/"
        },
        {
          key: "l1527", title: "原恒星 L1527", subject: "LDN 1527 · 恒星诞生现场",
          url: "assets/gallery/weic2219a.jpg", credit: "NASA, ESA, CSA, STScI",
          target: { mode: "observation", shape: "protostar" }, distance: "约 460 光年", scale: "原恒星系统", category: "恒星诞生",
          physics: "分子云在引力下坍缩，角动量形成吸积盘；双极外流沿盘轴喷出并清空周围空腔。",
          appearance: "中央暗盘两侧出现橙色空腔壁，蓝色区域显示外流与较热气体。",
          model: "暗盘、沙漏状外流与中心原恒星使用粒子近似；颜色对应韦布红外伪彩色。",
          source: "https://science.nasa.gov/mission/webb/"
        },
        {
          key: "wr124", title: "沃尔夫–拉叶星 WR 124", subject: "WR 124 · 尘埃星云",
          url: "assets/gallery/weic2307a.jpg", credit: "NASA, ESA, CSA, STScI",
          target: { mode: "observation", shape: "wolfrayet" }, distance: "约 15,000 光年", scale: "大质量恒星风星云", category: "恒星演化",
          physics: "大质量恒星以高速星风持续剥离外层；碳与硅等物质在冲击波后凝结为星际尘埃。",
          appearance: "中心高温星周围出现层状、丝状尘埃结，显示星风与星际介质相互作用。",
          model: "高温中心源、湍流球壳与丝状尘埃粒子；未做完整磁流体力学求解。",
          source: "https://science.nasa.gov/mission/webb/"
        },
        {
          key: "jupiter", title: "木星极光与云顶", subject: "Jupiter · NIRCam 近红外观测",
          url: "assets/gallery/jupiter-auroras1.jpg", credit: "NASA, ESA, Jupiter ERS Team; processing: Judy Schmidt",
          target: { mode: "solar", key: "jupiter" }, distance: "太阳系", scale: "直径 139,820 km", category: "气态巨行星",
          physics: "木星快速自转并产生强磁场；磁层粒子沿磁场线沉降，在极区激发极光，大红斑是长期存在的反气旋风暴。",
          appearance: "棕白相间的云带、大红斑与极区极光是主要识别特征。",
          model: "沿用太阳系 N 体轨道与气态巨行星程序材质；极光为艺术化增强，未做磁层粒子追踪。",
          source: "https://science.nasa.gov/jupiter/"
        },
        {
          key: "neptune", title: "海王星的光环", subject: "Neptune · 甲烷冰云",
          url: "assets/gallery/weic2214a.jpg", credit: "NASA, ESA, CSA, STScI",
          target: { mode: "solar", key: "neptune" }, distance: "太阳系", scale: "直径 49,244 km", category: "冰巨行星",
          physics: "大气中的甲烷吸收红光，使行星呈蓝色；内部热流驱动超过 2,000 km/h 的风，暗弱环系受引力约束。",
          appearance: "深蓝大气、明亮甲烷冰云与细薄环系是主要特征。",
          model: "沿用 N 体轨道与冰巨星程序材质；环系为近似，云层活动未按真实天气资料实时驱动。",
          source: "https://science.nasa.gov/neptune/"
        }
      ]
};

/* ARES INITIATIVE — editable content, balance, and world configuration. */
window.ARES_CONFIG = (() => {
  'use strict';

  const W = 1080, H = 810, CELL = 90, COLS = W / CELL, ROWS = H / CELL, MAX_BUILDINGS = 24;
  const WORLD_W = 1512, WORLD_H = 1134, GRID_X = (WORLD_W-W)/2, GRID_Y = (WORLD_H-H)/2;
  const STORAGE_KEY = 'ares-colony-builder-v1';
  const LEVEL_THRESHOLDS = [0, 3, 7, 12, 18];
  const LEVEL_NAMES = ['前哨站', '定居点', '殖民地', '生态城', '火星新城'];
  const LEVEL_DESCS = ['等待第一座设施落地', '生命维持网络已建立', '穹顶与生态循环已启用', '植被扩展，城市灯光成网', '自给自足的火星文明起点'];
  // Weather cycle: durations are simulation seconds at 1× speed.
  const ENV_ORDER = ['clear','dust','cold'];
  const ENVIRONMENTS = {
    clear:{name:'晴朗',code:'CLEAR',icon:'sun',color:'#F2C078',duration:45,solar:1.10,lifeDraw:1,comms:1,effect:'光伏 +10% · 适合扩建能源'},
    dust:{name:'沙尘暴',code:'DUST STORM',icon:'wind',color:'#FF784D',duration:30,solar:.65,lifeDraw:1.05,comms:1.25,effect:'光伏 -35% · 通讯合同 +25%'},
    cold:{name:'极寒',code:'DEEP FREEZE',icon:'snow',color:'#83C7D8',duration:35,solar:.95,lifeDraw:1.18,comms:1,effect:'生命维持耗能 +18% · 医疗需求上升'}
  };
  const MIN_ZOOM=1, MAX_ZOOM=2.4, TIME_SCALES=[.5,1,2,4];
  // Sidebar and toast knowledge cards.
  const MARS_FACTS=[
    '火星上的一天约为 24 小时 39 分钟，比地球略长。',
    '奥林帕斯山高约 22 千米，是太阳系已知最高的火山。',
    '水手号峡谷长约 4,000 千米，几乎可以横跨美国大陆。',
    '火星大气主要由二氧化碳组成，地表平均气压不足地球的 1%。',
    '火星土壤含有高氯酸盐，直接种植前需要进行解毒与循环处理。',
    '火星两极和地下都存在水冰，未来殖民地可利用冰层获取水与氧气。',
    '一场全球性沙尘暴可持续数周，并显著削弱太阳能板的输出。',
    '火星重力约为地球的 38%，长期居住会加速肌肉与骨质流失。',
    '火星平均温度约为 −63°C，极寒会让生命维持系统消耗更多能源。',
    '火卫一和火卫二是火星的两颗小卫星，可能由捕获的小行星形成。',
    '火星天空在白天通常呈黄褐色，日落时则会出现淡淡的蓝色光晕。',
    '由于大气稀薄，火星表面的辐射水平远高于地球，医疗站非常重要。',
    '火星车经常在清晨工作，因为此时大气扰动较小，通信链路更稳定。',
    '在火星上制造氧气不仅供呼吸，也能作为火箭氧化剂使用。'
  ];
  // Building catalog: labels, costs, unlock budgets, and displayed stats.
  // Simulation formulas currently live in js/app.js; update both when rebalancing.
  const TYPES = {
    habitat: {
      name:'居住舱', en:'HABITAT MODULE', cost:280, icon:'habitat', color:'#F5EDE5', draw:4, water:0.8, capacity:8,
      desc:'为殖民者提供加压居住空间。人口会随资源条件自动迁入。',
      stats:[['人口容量','+8 人'],['能源需求','4 kW'],['用水','0.8 L/sol']]
    },
    solar: {
      name:'太阳能站', en:'SOLAR ARRAY', cost:220, icon:'solar', color:'#F2C078', gen:42,
      desc:'高效光伏阵列，是殖民地最主要的能源来源。晴朗时增产，沙尘暴时减产。',
      stats:[['能源输出','+42 kW'],['环境加成','晴朗 +10%'],['占地','1 网格']]
    },
    greenhouse: {
      name:'温室', en:'BIODOME GREENHOUSE', cost:300, icon:'greenhouse', color:'#78D6B5', draw:10, water:8, food:32,
      desc:'透明穹顶内进行水培种植，为基地持续生产食物。高等级基地会获得生态穹顶。',
      stats:[['食物产出','+32 kg/sol'],['能源需求','10 kW'],['用水','8 L/sol']]
    },
    water: {
      name:'水循环站', en:'WATER RECLAMATION', cost:260, icon:'water', color:'#83C7D8', draw:8, water:34,
      desc:'从火星冰层与殖民地废水中回收淡水，保障长期生存。',
      stats:[['水资源产出','+34 L/sol'],['能源需求','8 kW'],['循环效率','94%']]
    },
    lab: {
      name:'科研中心', en:'RESEARCH COMPLEX', cost:420, icon:'lab', color:'#FF784D', draw:18, research:1.6,
      desc:'研究火星环境与封闭生态技术，积累科技点并产生研究合同收入。',
      stats:[['研究产出','+1.6/sol'],['能源需求','18 kW'],['合同收入','+0.4 MC/sol']]
    },
    oxygen: {
      name:'制氧站', en:'OXYGEN ISPP', cost:340, icon:'oxygen', color:'#83C7D8', draw:12, oxygen:48,
      desc:'利用火星二氧化碳制备氧气，是人口增长与基地健康的必要设施。',
      stats:[['氧气产出','+48 L/sol'],['能源需求','12 kW'],['人口安全','必需']]
    },
    refinery: {
      name:'矿石精炼厂', en:'REGOLITH REFINERY', cost:520, icon:'refinery', color:'#F2C078', draw:16, credits:22,
      desc:'开采并精炼本地表岩屑，把火星资源转化为稳定预算，但会显著增加能源需求。',
      stats:[['预算收入','+22 MC/sol'],['能源需求','16 kW'],['本地资源','表岩屑']]
    },
    comms: {
      name:'通讯阵列', en:'ORBITAL COMMS', cost:380, icon:'comms', color:'#78D6B5', draw:6, credits:12, research:.4,
      desc:'与轨道中继站签订数据与科研合同，提供稳定收入；沙尘暴期间合同收益提高。',
      stats:[['合同收入','+12 MC/sol'],['能源需求','6 kW'],['研究','+0.4/sol']]
    },
    battery: {
      name:'储能站', en:'POWER RESERVE', cost:320, icon:'battery', color:'#FF784D', battery:800,
      desc:'大型电池阵列扩大能源储备，帮助基地度过夜间、沙尘暴与短时供电峰值。',
      stats:[['储能容量','+800 kWh'],['能源需求','0 kW'],['战略价值','平滑峰值']]
    },
    medical: {
      name:'医疗站', en:'MEDICAL BAY', cost:460, icon:'medical', color:'#78D6B5', draw:10, medical:1,
      desc:'提供火星辐射与低重力防护，加快健康恢复，并提升殖民者活跃度。',
      stats:[['健康恢复','+0.02/s'],['能源需求','10 kW'],['活跃度','+3%']]
    },
    lander: {
      name:'火星登陆舱', en:'MARS LANDER', cost:850, icon:'lander', color:'#FF784D', draw:24, capacity:4, credits:45, unlockBudget:4000,
      desc:'可重复使用的轨道登陆舱，带来移民、补给与高价值货运合同。',
      stats:[['预算收入','+45 MC/sol'],['人口容量','+4 人'],['能源需求','24 kW']]
    },
    rover: {
      name:'自动采矿车', en:'MINING ROVER', cost:680, icon:'rover', color:'#F2C078', draw:12, credits:30, unlockBudget:4500,
      desc:'自动巡视冰矿与岩层，把样本和精炼金属运回基地换取预算。',
      stats:[['预算收入','+30 MC/sol'],['能源需求','12 kW'],['采集范围','12 km']]
    },
    hydro: {
      name:'水培农场', en:'HYDROPONIC FARM', cost:720, icon:'hydro', color:'#78D6B5', draw:20, water:12, food:75, unlockBudget:5000,
      desc:'多层闭环水培系统，以更小占地持续生产大量食物。',
      stats:[['食物产出','+75 kg/sol'],['能源需求','20 kW'],['用水','12 L/sol']]
    },
    geothermal: {
      name:'地热电站', en:'GEOTHERMAL PLANT', cost:980, icon:'geothermal', color:'#FF784D', gen:80, unlockBudget:6000,
      desc:'向火星地壳钻探获取热能，不受沙尘暴影响的稳定基载能源。',
      stats:[['能源输出','+80 kW'],['环境抗性','沙尘暴免疫'],['维护需求','低']]
    },
    observatory: {
      name:'深空天文台', en:'DEEP SPACE OBSERVATORY', cost:880, icon:'observatory', color:'#83C7D8', draw:14, research:3.5, credits:8, unlockBudget:7000,
      desc:'研究火星地质、太阳风暴与深空通信，持续产生科研点和数据收入。',
      stats:[['研究产出','+3.5/sol'],['数据收入','+8 MC/sol'],['能源需求','14 kW']]
    }
  };
  const TYPE_KEYS = Object.keys(TYPES);
  const BUILDING_INTROS = {
    habitat:'殖民者生活与休息的地方。提供居住容量，人口会随水电稳定逐步增长。',
    solar:'基地的能源心脏。把火星阳光变成电力，晴朗时增产，沙尘暴时减产。',
    greenhouse:'透明穹顶里的微型农场。生产食物，也让基地多一点绿色和生机。',
    water:'从冰层与废水中回收淡水。轻量 Demo 中最值得持续关注的生存资源。',
    lab:'研究火星环境与封闭生态技术，积累科技点并产生研究合同收入。',
    oxygen:'利用火星大气制备氧气，为长期居住和基地健康提供支持。',
    refinery:'把火星表岩屑加工成资源订单，是扩大预算最直接的方式之一。',
    comms:'连接轨道中继站，用数据与通讯合同带来稳定收入。',
    battery:'储存多余电力，帮助基地熬过夜间、沙尘暴和短时供电峰值。',
    medical:'照顾殖民者的健康，缓解辐射与低重力带来的影响。',
    lander:'往返轨道与地表的运输节点，带来移民、补给和货运合同。',
    rover:'自动巡视火星地表，采集冰矿与岩层样本并换回预算。',
    hydro:'多层闭环水培农场，用更小占地持续生产大量食物。',
    geothermal:'向地壳钻探获取热能，不受沙尘暴影响的稳定基载能源。',
    observatory:'仰望火星天空的科研设施，持续产出科研点和深空数据收入。'
  };

  // New-colony defaults. Clone this object when resetting or loading a missing save.
  const INITIAL_STATE = {
    version:3, baseName:'新黎明基地', buildings:[], nextId:1, credits:2600, unlocked:[], timeScale:1, paused:false,
    water:720, food:480, oxygen:960, battery:240, population:0, health:100, research:0,
    environment:'clear', envElapsed:0, sol:1, minutes:19*60+10, level:0, score:0, lastEvent:'指挥链路已建立，等待部署指令。'
  };

  return {
    W, H, CELL, COLS, ROWS, MAX_BUILDINGS,
    WORLD_W, WORLD_H, GRID_X, GRID_Y,
    STORAGE_KEY, LEVEL_THRESHOLDS, LEVEL_NAMES, LEVEL_DESCS,
    ENV_ORDER, ENVIRONMENTS, MIN_ZOOM, MAX_ZOOM, TIME_SCALES,
    MARS_FACTS, TYPES, TYPE_KEYS, BUILDING_INTROS, INITIAL_STATE
  };
})();

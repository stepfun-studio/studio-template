/* Y2K DIGITAL PLAYGROUND — editable copy, content, and tuning. */
window.Y2K_CONFIG = {
  modes: {
      marble: { no: '01', name: 'MARBLE', sub: 'CHROME PHYSICS LAB', param: 'LAUNCH POWER', low: 'SOFT', high: 'MEGA', message: 'PULL BACK · RELEASE · COLLECT THE CRYSTALS' },
      maze: { no: '02', name: 'MAZE', sub: 'TRANSPARENT WAYFINDER', param: 'MOVE SPEED', low: 'CHILL', high: 'TURBO', message: 'FIND THE PORTAL · CRYSTALS ARE OPTIONAL' },
      drop: { no: '03', name: 'DROP', sub: 'FUTURE CATCH LAB', param: 'FALL SPEED', low: 'FLOAT', high: 'RAIN', message: 'TARGET 3000 · CATCH TOYS · DODGE GLITCHES' },
      collect: { no: '04', name: 'COLLECT', sub: 'MAGNETIC TOY HUNTER', param: 'TOY DENSITY', low: 'CALM', high: 'CHAOS', message: 'DRAG TO STEER · COLLECT 12 TOYS IN 30 SECONDS' }
    },
  modeOrder: ['marble', 'maze', 'drop', 'collect'],
  guide: {
      marble: { text: '拖拽镀铬弹珠向后拉，松手发射；也可以左右拖动底部托盘调整发射位置。薄荷色 BOOST 柱会额外加速，连续弹跳会累计连弹反馈。方向键微调角度与力度，空格发射。', hint: '拖拽弹珠或底部托盘 · BOOST 柱保持弹跳 · 空格发射', chips: ['MOUSE 拖拽弹珠 / 托盘', 'BOOST 薄荷柱额外加速', 'KEY 方向键 + 空格'] },
      maze: { text: '用方向键、WASD、点击想要移动的方向，或在游戏区域滑动。选择方向后小球会自动跑到墙边；途中可以随时换向。把小球带到右下角出口，沿途水晶为可选加分。', hint: '点击方向 / 方向键 / WASD / 滑动 · 自动跑到墙边', chips: ['MOUSE 点击方向', 'KEY 方向键 / WASD', 'TOUCH 滑动 / 方向键'] },
      drop: { text: '移动鼠标、在游戏区域拖动，或按 A D / 左右方向键来接住玩具。避开紫色故障碎片，漏接会损失能量。', hint: '移动鼠标 / 拖动 / A D · 接住玩具，避开故障', chips: ['MOUSE 移动 / 拖动', 'KEY A D / 左右键', 'TOUCH 拖动 / 按钮'] },
      collect: { text: '移动鼠标、在游戏区域拖动，或用 WASD / 方向键引导磁力球。30 秒内收集 12 件玩具，避开紫色故障星。', hint: '移动鼠标 / 拖动 / WASD · 30 秒收集 12 件', chips: ['MOUSE 移动 / 拖动', 'KEY WASD / 方向键', 'P 暂停 · R 重置'] }
    },
  help: {
      marble: { title: 'MARBLE / 弹珠实验室', text: '像弹弓一样拉回镀铬弹珠，松手发射。利用重力、透明墙壁和薄荷色 BOOST 柱让弹珠持续反弹，击中全部 5 颗水晶。', list: ['鼠标或手指拖拽弹珠，反向拉得越远力度越大', '底部托盘可以左右拖动，调整发射位置', '薄荷色 BOOST 柱会额外加速，连续弹跳会累计连弹', '键盘：方向键调整角度与力度，空格发射', '每颗水晶 +100，完成后触发水晶球成绩画面'] },
      maze: { title: 'MAZE / 水晶迷宫', text: '在每次重新生成的透明迷宫中，把镀铬小球带到薄荷色出口。选择方向后会自动跑到墙边，途中可以随时换向。', list: ['方向键 / WASD、点击方向、滑动或屏幕方向键均可移动', '每次选择方向后自动跑到墙边，不需要连续点击', '途中可以随时改变方向，利用岔路收集水晶', '每颗水晶 +150，抵达出口即完成'] },
      drop: { title: 'DROP / 接住未来', text: '移动玻璃接取盘，接住从未来掉落的数码玩具。不同玩具分值不同，连续接取会提高倍率。', list: ['鼠标移动 / 触摸拖动 / A D 或左右方向键控制', '珍珠 60、星星 130、泡泡 100、CD 180', '避开紫色故障碎片；漏掉好玩具或碰到碎片会损失能量'] },
      collect: { title: 'COLLECT / 磁力收藏家', text: '驾驶磁力小球在 30 秒内收集 12 件漂浮玩具。紫色故障星体会扣除 2 秒，绕开它们。', list: ['鼠标移动或手指拖动来引导磁力球', '也可以使用方向键 / WASD', '收集目标玩具，躲开故障星体，完成磁力收藏'] }
    },
  tuning: {
    marbleTargets: [{ nx: .17, ny: .10 }, { nx: .38, ny: .025 }, { nx: .61, ny: .08 }, { nx: .82, ny: .16 }, { nx: .50, ny: .30 }],
    dropGoal: 3000,
    dropTypes: [
      { kind: 'pearl', value: 60, r: 14, weight: .38 },
      { kind: 'bubble', value: 100, r: 18, weight: .32 },
      { kind: 'cd', value: 180, r: 21, weight: .18 },
      { kind: 'star', value: 130, r: 17, weight: .12 }
    ],
    collectGoal: 12,
    collectTime: 30
  }
};

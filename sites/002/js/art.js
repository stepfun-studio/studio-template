/* ============================================================
   Cyanotype Lab — SVG 图形资源
   按需注入内联 SVG（俯视视角、写实插画风）
   所有图形均为独立函数，便于后续替换或做交互绑定
   ============================================================ */

const SVG_ASSETS = {
  /* ---------- 蕨类叶片：羽状复叶，俯视平躺 ---------- */
  fern: `
  <svg viewBox="0 0 64 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="蕨类标本">
    <defs>
      <linearGradient id="fernG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#6f8f5e"/>
        <stop offset="0.5" stop-color="#5b7f4d"/>
        <stop offset="1" stop-color="#7a9666"/>
      </linearGradient>
    </defs>
    <g fill="url(#fernG)" stroke="#4a6b45" stroke-width="0.5" stroke-opacity="0.55">
      <!-- 主脉两侧的羽片，自下而上逐渐缩短 -->
      <g transform="translate(32 0)">
        <!-- 左侧 -->
        <path d="M-0.8 40 C-10 44 -18 50 -21 58 C-14 57 -5 52 -0.7 46 Z"/>
        <path d="M-0.8 56 C-12 60 -24 68 -29 80 C-19 79 -6 71 -0.7 62 Z"/>
        <path d="M-0.8 74 C-13 78 -28 88 -34 103 C-22 102 -7 92 -0.7 81 Z"/>
        <path d="M-0.8 93 C-13 97 -29 108 -35 125 C-22 123 -7 112 -0.7 100 Z"/>
        <path d="M-0.8 112 C-12 116 -27 128 -32 145 C-20 143 -6 132 -0.7 119 Z"/>
        <path d="M-0.8 131 C-10 135 -23 146 -27 162 C-17 160 -5 150 -0.7 138 Z"/>
        <path d="M-0.8 149 C-8 152 -18 161 -21 174 C-13 172 -4 164 -0.7 155 Z"/>
        <path d="M-0.6 165 C-5 167 -12 173 -14 183 C-8 181 -2 175 -0.5 169 Z"/>
        <!-- 右侧 -->
        <path d="M0.8 40 C10 44 18 50 21 58 C14 57 5 52 0.7 46 Z"/>
        <path d="M0.8 56 C12 60 24 68 29 80 C19 79 6 71 0.7 62 Z"/>
        <path d="M0.8 74 C13 78 28 88 34 103 C22 102 7 92 0.7 81 Z"/>
        <path d="M0.8 93 C13 97 29 108 35 125 C22 123 7 112 0.7 100 Z"/>
        <path d="M0.8 112 C12 116 27 128 32 145 C20 143 6 132 0.7 119 Z"/>
        <path d="M0.8 131 C10 135 23 146 27 162 C17 160 5 150 0.7 138 Z"/>
        <path d="M0.8 149 C8 152 18 161 21 174 C13 172 4 164 0.7 155 Z"/>
        <path d="M0.6 165 C5 167 12 173 14 183 C8 181 2 175 0.5 169 Z"/>
      </g>
    </g>
    <!-- 主脉与叶柄 -->
    <path d="M32 184 C32 150 31 110 32 66 C32.6 46 32 30 32 16"
          fill="none" stroke="#54774a" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M32 184 L32 190" stroke="#54774a" stroke-width="1.1" stroke-linecap="round"/>
  </svg>`,

  /* ---------- 银杏叶：扇形，带波状裂口 ---------- */
  ginkgo: `
  <svg viewBox="0 0 100 86" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="银杏叶标本">
    <defs>
      <linearGradient id="ginkG" x1="0.2" y1="0" x2="0.8" y2="1">
        <stop offset="0" stop-color="#a8b96a"/>
        <stop offset="0.55" stop-color="#8ea853"/>
        <stop offset="1" stop-color="#7d9548"/>
      </linearGradient>
    </defs>
    <path d="M50 78
             C50 62 44 52 36 44
             C24 34 12 22 16 10
             C20 0 34 2 44 8
             C46 2 54 2 56 8
             C66 2 80 0 84 10
             C88 22 76 34 64 44
             C56 52 50 62 50 78 Z"
          fill="url(#ginkG)" stroke="#6c8340" stroke-width="0.7" stroke-opacity="0.6"/>
    <!-- 中央裂口 -->
    <path d="M50 14 C50 28 50 40 50 52" fill="none" stroke="#f0e6cc" stroke-width="1.4" stroke-linecap="round" opacity="0.85"/>
    <!-- 放射细脉 -->
    <g stroke="#6c8340" stroke-width="0.45" stroke-opacity="0.42" fill="none">
      <path d="M50 70 C42 56 30 40 22 16"/>
      <path d="M50 70 C45 54 38 38 33 14"/>
      <path d="M50 70 C49 54 47 38 45 12"/>
      <path d="M50 70 C51 54 53 38 55 12"/>
      <path d="M50 70 C55 54 62 38 67 14"/>
      <path d="M50 70 C58 56 70 40 78 16"/>
    </g>
    <!-- 叶柄 -->
    <path d="M50 78 L50 84" stroke="#7d9548" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,

  /* ---------- 三叶草：三枚心形小叶 ---------- */
  clover: `
  <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="三叶草标本">
    <defs>
      <linearGradient id="clovG" x1="0" y1="0" x2="0.6" y2="1">
        <stop offset="0" stop-color="#88a875"/>
        <stop offset="1" stop-color="#5d804f"/>
      </linearGradient>
    </defs>
    <g fill="url(#clovG)" stroke="#4a6b45" stroke-width="0.5" stroke-opacity="0.5">
      <path d="M50 52 C40 40 26 40 24 30 C22 21 34 16 44 27 C46 29 48 32 50 34 C52 32 54 29 56 27 C66 16 78 21 76 30 C74 40 60 40 50 52 Z" transform="rotate(0 50 50) translate(0 -4)"/>
      <path d="M50 52 C40 40 26 40 24 30 C22 21 34 16 44 27 C46 29 48 32 50 34 C52 32 54 29 56 27 C66 16 78 21 76 30 C74 40 60 40 50 52 Z" transform="rotate(120 50 54)"/>
      <path d="M50 52 C40 40 26 40 24 30 C22 21 34 16 44 27 C46 29 48 32 50 34 C52 32 54 29 56 27 C66 16 78 21 76 30 C74 40 60 40 50 52 Z" transform="rotate(240 50 54)"/>
    </g>
    <!-- 小叶中脉 -->
    <g stroke="#456640" stroke-width="0.6" stroke-opacity="0.45" fill="none">
      <path d="M50 54 L50 20"/>
      <path d="M50 54 L80 70" transform="rotate(-0 50 54)"/>
      <path d="M50 54 L22 70"/>
    </g>
    <path d="M50 54 L50 96" stroke="#5d804f" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="50" cy="54" r="2.2" fill="#4a6b45" opacity="0.55"/>
  </svg>`,

  /* ---------- 雏菊：白色舌状花瓣 + 黄色花心 ---------- */
  daisy: `
  <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="雏菊标本">
    <g id="petals">
      <g fill="#fbf7ea" stroke="#cfc4a4" stroke-width="0.5">
        <ellipse cx="50" cy="24" rx="7.2" ry="16" transform="rotate(0 50 50)"/>
        <ellipse cx="50" cy="24" rx="7.2" ry="16" transform="rotate(30 50 50)"/>
        <ellipse cx="50" cy="24" rx="7.2" ry="16" transform="rotate(60 50 50)"/>
        <ellipse cx="50" cy="24" rx="7.2" ry="16" transform="rotate(90 50 50)"/>
        <ellipse cx="50" cy="24" rx="7.2" ry="16" transform="rotate(120 50 50)"/>
        <ellipse cx="50" cy="24" rx="7.2" ry="16" transform="rotate(150 50 50)"/>
        <ellipse cx="50" cy="24" rx="7.2" ry="16" transform="rotate(180 50 50)"/>
        <ellipse cx="50" cy="24" rx="7.2" ry="16" transform="rotate(210 50 50)"/>
        <ellipse cx="50" cy="24" rx="7.2" ry="16" transform="rotate(240 50 50)"/>
        <ellipse cx="50" cy="24" rx="7.2" ry="16" transform="rotate(270 50 50)"/>
        <ellipse cx="50" cy="24" rx="7.2" ry="16" transform="rotate(300 50 50)"/>
        <ellipse cx="50" cy="24" rx="7.2" ry="16" transform="rotate(330 50 50)"/>
      </g>
    </g>
    <circle cx="50" cy="50" r="11" fill="#d9b04c"/>
    <circle cx="50" cy="50" r="11" fill="none" stroke="#b8912f" stroke-width="0.7" stroke-opacity="0.5"/>
    <g fill="#b8912f" opacity="0.55">
      <circle cx="46" cy="46" r="1.1"/><circle cx="53" cy="45" r="1.1"/>
      <circle cx="50" cy="50" r="1.1"/><circle cx="45" cy="53" r="1.1"/>
      <circle cx="55" cy="52" r="1.1"/><circle cx="50" cy="56" r="1.0"/>
    </g>
  </svg>`,

  /* ---------- 蒲公英：深裂叶片 + 绒球种子头 ---------- */
  dandelion: `
  <svg viewBox="0 0 120 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="蒲公英标本">
    <defs>
      <linearGradient id="dandG" x1="0" y1="0" x2="1" y2="0.8">
        <stop offset="0" stop-color="#75945f"/>
        <stop offset="0.5" stop-color="#52784a"/>
        <stop offset="1" stop-color="#88a36a"/>
      </linearGradient>
      <radialGradient id="seedG">
        <stop offset="0" stop-color="#8d927e"/>
        <stop offset="0.3" stop-color="#c6c7b2"/>
        <stop offset="1" stop-color="#c6c7b2" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- 主茎 -->
    <path d="M58 182 C56 144 60 105 62 68" fill="none" stroke="#6b8854" stroke-width="1.8" stroke-linecap="round"/>
    <!-- 深裂基生叶 -->
    <g fill="url(#dandG)" stroke="#4a6b45" stroke-width="0.5" stroke-opacity="0.55">
      <path d="M56 174 C40 170 25 164 14 150 L29 146 L18 136 L35 133 L27 121 L43 124 L39 110 L51 120 L50 107 L57 125 L64 107 L65 121 L77 110 L72 125 L85 123 L76 136 L92 140 L78 150 C70 160 64 168 60 177 Z"/>
      <path d="M58 176 C67 169 78 163 91 159 L78 153 L89 146 L74 143 L83 133 L68 135 L75 124 L62 133 L63 122 L56 139 Z" opacity="0.8"/>
    </g>
    <g stroke="#456640" stroke-width="0.6" stroke-opacity="0.55" fill="none">
      <path d="M57 176 L26 137"/><path d="M57 176 L45 124"/><path d="M57 176 L75 133"/>
    </g>
    <!-- 种子绒球 -->
    <circle cx="62" cy="56" r="31" fill="url(#seedG)" opacity="0.55"/>
    <g stroke="#a9ad99" stroke-width="0.65" fill="none">
      <path d="M62 56 L62 25"/><path d="M62 56 L80 28"/><path d="M62 56 L95 37"/>
      <path d="M62 56 L100 54"/><path d="M62 56 L94 72"/><path d="M62 56 L77 83"/>
      <path d="M62 56 L62 87"/><path d="M62 56 L44 84"/><path d="M62 56 L26 74"/>
      <path d="M62 56 L23 54"/><path d="M62 56 L29 36"/><path d="M62 56 L44 28"/>
    </g>
    <g stroke="#bbbca7" stroke-width="0.55" stroke-linecap="round">
      <path d="M62 25 L59 20 M62 25 L65 20 M62 25 L62 18 M62 25 L56 22"/>
      <path d="M80 28 L77 22 M80 28 L82 21 M80 28 L85 25 M80 28 L75 25"/>
      <path d="M95 37 L95 30 M95 37 L100 34 M95 37 L92 29 M95 37 L103 39"/>
      <path d="M100 54 L107 52 M100 54 L103 60 M100 54 L104 48 M100 54 L94 48"/>
      <path d="M94 72 L100 74 M94 72 L97 80 M94 72 L102 68 M94 72 L90 79"/>
      <path d="M77 83 L80 90 M77 83 L72 88 M77 83 L84 86 M77 83 L70 84"/>
      <path d="M62 87 L58 94 M62 87 L66 94 M62 87 L62 96 M62 87 L68 90"/>
      <path d="M44 84 L38 90 M44 84 L43 92 M44 84 L36 86 M44 84 L40 80"/>
      <path d="M26 74 L19 76 M26 74 L23 82 M26 74 L20 69 M26 74 L30 66"/>
      <path d="M23 54 L16 52 M23 54 L20 60 M23 54 L16 47 M23 54 L29 46"/>
      <path d="M29 36 L24 30 M29 36 L31 28 M29 36 L23 34 M29 36 L35 39"/>
      <path d="M44 28 L42 21 M44 28 L48 21 M44 28 L38 24 M44 28 L49 32"/>
    </g>
    <circle cx="62" cy="56" r="3.2" fill="#8b9079"/>
  </svg>`,

  /* ---------- 细枝：带对生小叶的纤细枝条 ---------- */
  twig: `
  <svg viewBox="0 0 120 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="细枝标本">
    <defs>
      <linearGradient id="twigG" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#91a677"/>
        <stop offset="1" stop-color="#4f7146"/>
      </linearGradient>
    </defs>
    <path d="M54 186 C56 147 58 100 60 64 C61 45 65 31 70 17"
          fill="none" stroke="#7e6746" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M54 186 C56 147 58 100 60 64" fill="none" stroke="#b39a73" stroke-width="0.7" stroke-opacity="0.7"/>
    <g fill="url(#twigG)" stroke="#4a6b45" stroke-width="0.5" stroke-opacity="0.6">
      <path d="M58 153 C41 155 27 148 20 135 C35 133 50 138 58 149 Z"/>
      <path d="M58 149 C74 150 87 142 92 129 C77 128 64 135 58 145 Z"/>
      <path d="M59 126 C44 125 31 117 26 103 C41 104 53 111 59 122 Z"/>
      <path d="M59 121 C73 120 84 111 88 98 C74 100 63 107 59 117 Z"/>
      <path d="M60 100 C48 98 37 90 34 77 C48 80 57 87 60 96 Z"/>
      <path d="M60 95 C73 92 81 83 83 70 C70 74 63 82 60 91 Z"/>
      <path d="M61 76 C51 72 43 64 42 52 C53 57 59 64 61 72 Z"/>
      <path d="M62 71 C72 67 78 58 78 47 C68 53 63 61 62 67 Z"/>
      <path d="M65 48 C61 39 62 29 68 20 C71 31 70 40 66 47 Z"/>
    </g>
    <g stroke="#456640" stroke-width="0.45" stroke-opacity="0.5" fill="none">
      <path d="M56 150 L26 138"/><path d="M58 145 L87 132"/>
      <path d="M58 123 L31 107"/><path d="M59 117 L83 102"/>
      <path d="M60 97 L38 81"/><path d="M60 92 L78 74"/>
      <path d="M61 73 L46 56"/><path d="M62 68 L74 51"/>
    </g>
    <!-- 枝节 -->
    <g fill="#6f593c">
      <circle cx="58" cy="147" r="1.5"/><circle cx="59" cy="119" r="1.5"/>
      <circle cx="60" cy="93" r="1.4"/><circle cx="62" cy="69" r="1.3"/>
    </g>
  </svg>`,

  /* ---------- 曝光计时器：复古机械计时器，俯视 ---------- */
  timer: `
  <svg viewBox="0 0 130 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="曝光计时器">
    <defs>
      <radialGradient id="timerFace" cx="0.38" cy="0.32" r="0.72">
        <stop offset="0" stop-color="#fbf6e8"/>
        <stop offset="1" stop-color="#dfd3b8"/>
      </radialGradient>
      <linearGradient id="timerBody" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#a5a28e"/>
        <stop offset="0.5" stop-color="#777a69"/>
        <stop offset="1" stop-color="#555b4d"/>
      </linearGradient>
    </defs>
    <ellipse cx="65" cy="137" rx="45" ry="7" fill="#6d5436" opacity="0.16"/>
    <path d="M65 20 L65 7" stroke="#555b4d" stroke-width="4" stroke-linecap="round"/>
    <circle cx="65" cy="6" r="5" fill="none" stroke="#555b4d" stroke-width="3"/>
    <circle cx="65" cy="78" r="57" fill="url(#timerBody)"/>
    <circle cx="65" cy="78" r="50" fill="#c9c3ae" stroke="#e4ddc9" stroke-width="1"/>
    <circle cx="65" cy="78" r="44" fill="url(#timerFace)" stroke="#8b8a76" stroke-width="1"/>
    <circle class="timer-progress" cx="65" cy="78" r="52" fill="none" stroke="#12356b" stroke-width="3" stroke-linecap="round" stroke-dasharray="326.73" stroke-dashoffset="326.73" transform="rotate(-90 65 78)"/>
    <g stroke="#6d6c5c" stroke-width="1.2">
      <path d="M65 37 L65 43"/><path d="M65 113 L65 119"/>
      <path d="M24 78 L30 78"/><path d="M100 78 L106 78"/>
      <path d="M36 49 L40 53"/><path d="M90 103 L94 107"/>
      <path d="M94 49 L90 53"/><path d="M40 103 L36 107"/>
    </g>
    <g fill="#6d6c5c">
      <circle cx="65" cy="47" r="1.3"/><circle cx="65" cy="109" r="1.3"/>
      <circle cx="34" cy="78" r="1.3"/><circle cx="96" cy="78" r="1.3"/>
    </g>
    <path class="timer-hand timer-hand--hour" d="M65 78 L65 51" stroke="#3c443a" stroke-width="2.2" stroke-linecap="round"/>
    <path class="timer-hand timer-hand--minute" d="M65 78 L84 89" stroke="#3c443a" stroke-width="1.8" stroke-linecap="round"/>
    <circle cx="65" cy="78" r="3.5" fill="#555b4d"/>
    <circle cx="65" cy="125" r="3.5" fill="#4d5347" stroke="#c9c3ae" stroke-width="1"/>
  </svg>`,

  /* ---------- 毛刷：扁头刷，俯视侧躺 ---------- */
  brush: `
  <svg viewBox="0 0 220 76" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="毛刷">
    <defs>
      <linearGradient id="brushHandle" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#c9a271"/>
        <stop offset="0.45" stop-color="#a87e50"/>
        <stop offset="1" stop-color="#7d5a34"/>
      </linearGradient>
      <linearGradient id="brushFerrule" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#e6dcc6"/>
        <stop offset="0.5" stop-color="#b9ab8e"/>
        <stop offset="1" stop-color="#8a7b5f"/>
      </linearGradient>
      <linearGradient id="brushBristle" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#e8dcc0"/>
        <stop offset="0.5" stop-color="#cdbc96"/>
        <stop offset="1" stop-color="#9d8a63"/>
      </linearGradient>
    </defs>
    <!-- 笔杆 -->
    <path d="M92 30 L206 24 C215 23.4 217 32 216 38.5 C215 45 211 51 203 51 L92 47 Z" fill="url(#brushHandle)"/>
    <path d="M92 32 L205 26" stroke="#e0c19a" stroke-width="1.6" stroke-opacity="0.55" fill="none"/>
    <path d="M96 44 L202 47" stroke="#6b4c2b" stroke-width="1.2" stroke-opacity="0.35" fill="none"/>
    <!-- 金属箍 -->
    <path d="M62 26 L94 24.5 L94 52.5 L62 51 C57 40 57.5 34 62 26 Z" fill="url(#brushFerrule)"/>
    <path d="M64 29 L64 49" stroke="#9c8d70" stroke-width="0.9" opacity="0.7"/>
    <path d="M70 28 L70 50" stroke="#d9cfb8" stroke-width="0.9" opacity="0.6"/>
    <path d="M88 27 L88 51" stroke="#9c8d70" stroke-width="1.1" opacity="0.7"/>
    <!-- 刷毛 -->
    <path class="brush-bristle" d="M62 27 C48 26 30 25 18 27.5 C10 29 8 37 10 42 C13 49 28 51 40 51.5 C50 52 58 51 62 50 Z" fill="url(#brushBristle)"/>
    <g stroke="#a08e66" stroke-width="0.5" stroke-opacity="0.55" fill="none">
      <path d="M60 29 C46 28 30 27.5 18 29.5"/>
      <path d="M60 33.5 C46 33 30 32.5 15 34"/>
      <path d="M60 38 C46 38 30 38 12 38.5"/>
      <path d="M60 42.5 C46 43 30 43.5 14 43.5"/>
      <path d="M60 47 C46 48 30 48.5 17 47.5"/>
    </g>
    <!-- 刷毛前沿阴影 -->
    <path d="M18 27.5 C10 29 8 37 10 42 C13 49 28 51 40 51.5 C28 50 16 47 14 40 C13 34 15 30 18 27.5 Z" fill="#8d7a55" opacity="0.3"/>
  </svg>`,

  /* ---------- 感光药剂瓶：普鲁士蓝玻璃滴瓶 ---------- */
  bottle: `
  <svg viewBox="0 0 120 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="感光药剂瓶">
    <defs>
      <linearGradient id="glassBody" x1="0" y1="0" x2="1" y2="0.25">
        <stop offset="0" stop-color="#1b4483"/>
        <stop offset="0.22" stop-color="#2a5c9e"/>
        <stop offset="0.55" stop-color="#12356b"/>
        <stop offset="0.82" stop-color="#0c2550"/>
        <stop offset="1" stop-color="#163a72"/>
      </linearGradient>
      <linearGradient id="liquid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f2c96a" stop-opacity="0.95"/>
        <stop offset="1" stop-color="#d9a63f" stop-opacity="0.95"/>
      </linearGradient>
      <linearGradient id="cap" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3d3327"/>
        <stop offset="0.5" stop-color="#241d15"/>
        <stop offset="1" stop-color="#14100b"/>
      </linearGradient>
      <radialGradient id="glint" cx="0.3" cy="0.22" r="0.4">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/>
        <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- 瓶身 -->
    <path d="M44 62 L44 76 C30 84 22 100 22 122 L22 166 C22 174 28 180 36 180 L84 180 C92 180 98 174 98 166 L98 122 C98 100 90 84 76 76 L76 62 Z"
          fill="url(#glassBody)"/>
    <!-- 液体 -->
    <path d="M22 132 C46 128 74 128 98 132 L98 166 C98 174 92 180 84 180 L36 180 C28 180 22 174 22 166 Z" fill="url(#liquid)" opacity="0.92"/>
    <path d="M22 132 C46 128 74 128 98 132" fill="none" stroke="#fbe3a8" stroke-width="1.2" stroke-opacity="0.7"/>
    <!-- 瓶颈高光 -->
    <path d="M48 64 L48 78 C42 82 38 88 36 96 L36 168" fill="none" stroke="#7fa6dc" stroke-width="2.4" stroke-opacity="0.42" stroke-linecap="round"/>
    <path d="M88 84 C92 94 94 106 94 120 L94 164" fill="none" stroke="#8fb4e4" stroke-width="1.2" stroke-opacity="0.28"/>
    <ellipse cx="44" cy="104" rx="24" ry="26" fill="url(#glint)"/>
    <!-- 标签纸 -->
    <path d="M26 138 L94 138 L94 168 L26 168 Z" fill="#efe6d0" opacity="0.93"/>
    <path d="M26 138 L94 138" stroke="#cdbf9f" stroke-width="0.8"/>
    <path d="M33 148 L86 148" stroke="#12356b" stroke-width="0.65" stroke-opacity="0.55"/>
    <text x="60" y="160" text-anchor="middle" font-family="Cormorant Garamond, serif" font-size="8.5"
          letter-spacing="1.6" fill="#12356b" opacity="0.85">FERRI</text>
    <!-- 瓶口螺纹 -->
    <rect x="42" y="56" width="36" height="9" rx="2" fill="#0d2750"/>
    <!-- 瓶盖 -->
    <path d="M40 22 L80 22 C82 22 83 24 83 27 L83 47 C83 51 81 53 78 53 L42 53 C39 53 37 51 37 47 L37 27 C37 24 38 22 40 22 Z" fill="url(#cap)"/>
    <path d="M40 34 L80 34" stroke="#5a4a36" stroke-width="0.8" stroke-opacity="0.6"/>
    <path d="M42 24 L78 24" stroke="#6b5943" stroke-width="1" stroke-opacity="0.5"/>
    <!-- 滴管尖 -->
    <path d="M57 56 L63 56 L62 63 L58 63 Z" fill="#1c3f75"/>
    <!-- 瓶底柔和反光 -->
    <ellipse cx="60" cy="177" rx="34" ry="4" fill="#0a1f42" opacity="0.35"/>
  </svg>`,

  /* ---------- 玻璃压板：覆膜玻璃片，斜置 ---------- */
  glass: `
  <svg viewBox="0 0 230 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="玻璃压板">
    <defs>
      <linearGradient id="glassPane" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f2f6f8" stop-opacity="0.75"/>
        <stop offset="0.42" stop-color="#dfeaf0" stop-opacity="0.45"/>
        <stop offset="1" stop-color="#eef4f7" stop-opacity="0.62"/>
      </linearGradient>
      <linearGradient id="glassEdge" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.95"/>
        <stop offset="1" stop-color="#b9c8cf" stop-opacity="0.7"/>
      </linearGradient>
      <linearGradient id="glassSheen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.75"/>
        <stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <!-- 玻璃厚度投影 -->
    <path d="M30 34 L206 16 L216 150 L40 168 Z" fill="#8fa3ad" opacity="0.22" transform="translate(4 6)"/>
    <!-- 主体 -->
    <path d="M30 34 L206 16 L216 150 L40 168 Z" fill="url(#glassPane)" stroke="url(#glassEdge)" stroke-width="2"/>
    <!-- 边缘厚度线 -->
    <path d="M30 34 L206 16" stroke="#ffffff" stroke-width="2.6" stroke-opacity="0.9"/>
    <path d="M206 16 L216 150" stroke="#e7f0f4" stroke-width="1.6" stroke-opacity="0.85"/>
    <path d="M40 168 L216 150" stroke="#b9c8cf" stroke-width="1.4" stroke-opacity="0.7"/>
    <!-- 切角 -->
    <path d="M30 34 L48 30 L46 47 Z" fill="#ffffff" opacity="0.3"/>
    <!-- 斜向高光 -->
    <path d="M44 40 L120 30 L96 120 L36 128 Z" fill="url(#glassSheen)" opacity="0.55"/>
    <path d="M150 26 L176 137 L162 139 L136 28 Z" fill="#ffffff" opacity="0.3"/>
    <!-- 边缘小反光点 -->
    <circle cx="198" cy="24" r="2.6" fill="#ffffff" opacity="0.85"/>
    <circle cx="208" cy="140" r="1.8" fill="#ffffff" opacity="0.6"/>
  </svg>`,

  /* ---------- 小型按压喷壶：显影阶段由水洗托盘变形而来 ---------- */
  wateringCan: `
  <svg viewBox="0 0 120 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="小型按压喷壶">
    <defs>
      <linearGradient id="sprayBody" x1="0" y1="0" x2="1" y2="0.2">
        <stop offset="0" stop-color="#8fb4c5"/>
        <stop offset="0.32" stop-color="#c5dbe2"/>
        <stop offset="0.68" stop-color="#82aabb"/>
        <stop offset="1" stop-color="#4d7c94"/>
      </linearGradient>
      <linearGradient id="sprayHead" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#e4eff2"/>
        <stop offset="1" stop-color="#7fa8ba"/>
      </linearGradient>
      <linearGradient id="sprayLabel" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f8f4e8"/>
        <stop offset="1" stop-color="#ddd4bd"/>
      </linearGradient>
    </defs>
    <ellipse cx="58" cy="181" rx="37" ry="6" fill="#6d5436" opacity="0.18"/>
    <!-- 瓶身 -->
    <path d="M31 79C31 70 38 64 47 64L73 64C82 64 89 70 89 79L89 161C89 172 81 178 70 178L50 178C39 178 31 172 31 161Z" fill="url(#sprayBody)" stroke="#4d7c94" stroke-width="1.3"/>
    <path d="M38 88C36 108 36 142 40 160" fill="none" stroke="#eef7f8" stroke-width="3.4" stroke-linecap="round" opacity=".58"/>
    <path d="M82 92C85 116 85 142 82 162" fill="none" stroke="#3f6f86" stroke-width="1.6" stroke-linecap="round" opacity=".32"/>
    <!-- 瓶口与泵头 -->
    <rect x="47" y="53" width="26" height="15" rx="3" fill="#6f97aa" stroke="#4d7c94" stroke-width="1"/>
    <rect x="55" y="20" width="10" height="36" rx="3" fill="url(#sprayHead)" stroke="#6f97aa" stroke-width="1"/>
    <rect x="40" y="13" width="40" height="11" rx="4" fill="url(#sprayHead)" stroke="#6f97aa" stroke-width="1.1"/>
    <path d="M38 37L86 37C92 37 96 41 96 47L96 51L38 51Z" fill="url(#sprayHead)" stroke="#6f97aa" stroke-width="1.1"/>
    <path d="M94 41L113 45L111 52L94 50Z" fill="#b5d0d9" stroke="#6f97aa" stroke-width="1"/>
    <circle cx="111" cy="48.5" r="2.6" fill="#5f8ca1"/>
    <!-- 扳机 -->
    <path d="M69 52C84 55 91 65 87 79L78 74C80 66 76 61 67 59Z" fill="#6f97aa" stroke="#4d7c94" stroke-width="1.1"/>
    <!-- 标签 -->
    <rect x="38" y="103" width="44" height="43" rx="2" fill="url(#sprayLabel)" stroke="#b7ab90" stroke-width=".7"/>
    <path d="M45 113H75" stroke="#12356b" stroke-width=".8" stroke-opacity=".45"/>
    <text x="60" y="132" text-anchor="middle" font-family="Cormorant Garamond, serif" font-size="13" letter-spacing="1" fill="#12356b">H₂O</text>
    <path d="M48 139H72" stroke="#12356b" stroke-width=".6" stroke-opacity=".3"/>
    <!-- 喷出的水雾 -->
    <g fill="#6f9bb0" opacity=".55">
      <circle cx="117" cy="44" r="1.2"/><circle cx="113" cy="39" r=".9"/><circle cx="116" cy="54" r=".9"/>
    </g>
  </svg>`,

  /* ---------- 水洗托盘：搪瓷浅盘，俯视 ---------- */
  tray: `
  <svg viewBox="0 0 300 210" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="水洗托盘">
    <defs>
      <linearGradient id="trayBody" x1="0" y1="0" x2="0.3" y2="1">
        <stop offset="0" stop-color="#f6f2e6"/>
        <stop offset="0.55" stop-color="#e7e0cd"/>
        <stop offset="1" stop-color="#cfc5ad"/>
      </linearGradient>
      <linearGradient id="trayRim" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff"/>
        <stop offset="0.6" stop-color="#ece5d2"/>
        <stop offset="1" stop-color="#c3b89e"/>
      </linearGradient>
      <linearGradient id="water" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0" stop-color="#a9c4cf"/>
        <stop offset="0.4" stop-color="#6f9bb0"/>
        <stop offset="1" stop-color="#4d7c94"/>
      </linearGradient>
      <radialGradient id="trayGlint" cx="0.28" cy="0.2" r="0.55">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.55"/>
        <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <!-- 落地阴影 -->
    <ellipse cx="152" cy="196" rx="132" ry="12" fill="#7a5c38" opacity="0.16"/>
    <!-- 外沿 -->
    <path d="M18 100 C18 44 76 20 150 20 C224 20 282 44 282 100 C282 156 224 186 150 186 C76 186 18 156 18 100 Z"
          fill="url(#trayRim)"/>
    <path d="M18 100 C18 44 76 20 150 20 C224 20 282 44 282 100 C282 156 224 186 150 186 C76 186 18 156 18 100 Z"
          fill="none" stroke="#b8ac90" stroke-width="1.2" stroke-opacity="0.65"/>
    <!-- 内壁 -->
    <path d="M34 100 C34 54 84 34 150 34 C216 34 266 54 266 100 C266 146 216 168 150 168 C84 168 34 146 34 100 Z"
          fill="url(#trayBody)"/>
    <!-- 水面 -->
    <path d="M48 101 C48 63 90 46 150 46 C210 46 252 63 252 101 C252 139 210 158 150 158 C90 158 48 139 48 101 Z"
          fill="url(#water)"/>
    <!-- 水波纹 -->
    <g fill="none" stroke="#cfe2e9" stroke-opacity="0.5">
      <path d="M62 104 C60 78 94 58 150 58 C206 58 240 78 238 104" stroke-width="1.1"/>
      <path d="M74 112 C72 92 104 74 150 74 C196 74 228 92 226 112" stroke-width="0.9" stroke-opacity="0.32"/>
    </g>
    <!-- 水面反光 -->
    <ellipse cx="112" cy="86" rx="52" ry="24" fill="url(#trayGlint)"/>
    <path d="M96 132 C120 140 172 140 200 130" fill="none" stroke="#dcecf1" stroke-width="1.4" stroke-opacity="0.35"/>
    <!-- 内壁高光 -->
    <path d="M40 88 C44 60 82 38 128 34" fill="none" stroke="#ffffff" stroke-width="2" stroke-opacity="0.65" stroke-linecap="round"/>
    <path d="M262 118 C258 142 226 160 186 166" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-opacity="0.3" stroke-linecap="round"/>
    <!-- 搪瓷小缺口，增加真实感 -->
    <path d="M34 78 C38 74 44 75 45 80 C42 82 37 82 34 78 Z" fill="#9c8f74" opacity="0.55"/>
  </svg>`
};

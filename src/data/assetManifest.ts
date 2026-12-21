/**
 * ============================================================================
 * 2.5D 场景底图与热区坐标锚点清单 (4:3 老 iPad 黄金比例主舞台)
 * ============================================================================
 * 所有坐标均采用相对 4:3 舞台容器的百分比 (0~100)，保证在老 iPad (4:3)、
 * 电脑横屏、手机横屏等比例缩放下，人物、宠物、菜地与家具网格严丝合缝。
 * ============================================================================
 */

export const SCENE_ASSETS = {
  exteriorManor: '/assets/scenes/exterior-manor.webp',
  interiorRoom: '/assets/scenes/interior-room.webp',
  styleBibleCharacters: '/assets/reference/style-bible-characters.webp',
} as const;

/**
 * 室外《暖阳童话大庄园》关键舞台锚点（对应 exterior-manor.webp）
 */
export const EXTERIOR_ANCHORS = {
  /** 小女孩站在拱门石板路前的脚底中心点 */
  girlFoot: { xPct: 49.5, yPct: 68.5, heightPct: 20 },
  /** 随行小宠物站在小女孩身旁的脚底中心点 */
  petFoot: { xPct: 56.5, yPct: 69.5, heightPct: 11.5 },
  /** 点击红瓦木屋大门进入室内盒屋的热区 */
  houseDoorHotspot: { leftPct: 45, topPct: 46, widthPct: 12, heightPct: 20 },
  /** 左下角 3x3 立体木栅栏九宫格菜地交互热区 */
  gardenBedZone: { leftPct: 1.5, topPct: 68, widthPct: 31, heightPct: 29 },
  /** 右侧风车旋转中心点（供叠加轻量 CSS 旋转风车或点击彩蛋） */
  windmillHotspot: { leftPct: 80, topPct: 18, widthPct: 16, heightPct: 32 },
} as const;

/**
 * 室内《U 型三面墙大别墅房间》网格与锚点映射（对应 interior-room.webp）
 * 严格避开左侧石阶拱门与右上木楼梯阁楼，映射在宽敞的中央木地板区域。
 */
export const INTERIOR_ANCHORS = {
  /** 8x5 地面与地毯可摆放网格的舞台百分比边界 */
  floorGridBounds: {
    leftPct: 19.5,
    topPct: 47.5,
    widthPct: 62.5,
    heightPct: 33.5,
  },
  /** 后墙可挂装饰（挂钟/画框/架子）的水平条带边界 */
  backWallBounds: {
    leftPct: 25.5,
    topPct: 24.5,
    widthPct: 30.5,
    heightPct: 20.5,
  },
  /** 小女孩在屋内默认站位 */
  girlFoot: { xPct: 50, yPct: 74, heightPct: 22 },
  /** 随行宠物在屋内默认站位 */
  petFoot: { xPct: 58.5, yPct: 75, heightPct: 12.5 },
  /** 左侧石阶拱门点击返回室外小院的热区 */
  exitDoorHotspot: { leftPct: 15, topPct: 37, widthPct: 11, heightPct: 28 },
} as const;

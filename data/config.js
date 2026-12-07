(function (global) {
  const PetShop = (global.PetShop = global.PetShop || {});

  PetShop.CONFIG = {
    SHOP_NAME: '華醫寵物旅館店',
    SHOP_SUBTITLE: 'Hwai Pet Hotel & Shop',

    EXPANSIONS: [
      {
        star: 1, cols: 10, rows: 10, cost: 0, rent: 250, label: '10×10 街角小店',
        districtName: '社區溫馨巷口', spendMult: 1.0, vipWeightMult: 1.0,
        districtDesc: '溫馨平價鄰里商圈，租金最親民'
      },
      {
        star: 3, cols: 14, rows: 12, cost: 2800, rent: 500, label: '14×12 複合美容旅館',
        districtName: '大學城人氣商圈', spendMult: 1.15, vipWeightMult: 1.35,
        districtDesc: '年輕飼主與學生滿滿，消費力 +15%、貴賓客增加'
      },
      {
        star: 5, cols: 18, rows: 14, cost: 6500, rent: 850, label: '18×14 夢幻毛孩旗艦館',
        districtName: '信義精品旗艦商圈', spendMult: 1.35, vipWeightMult: 1.8,
        districtDesc: '頂級毛孩貴婦雲集，消費力 +35%、貴賓客大幅提升'
      }
    ],

    START_MONEY: 5000,
    START_REPUTATION: 10,
    BASE_UTILITY: 80,
    EXTRA_UTILITY_PER_EQUIP: 30,
    WHOLESALE_FREE_SHIPPING_MIN: 1000,
    WHOLESALE_SHIPPING_FEE: 80,
    EMERGENCY_RESTOCK_MULT: 1.2,

    OPEN_MINUTE: 9 * 60,
    LAST_SPAWN_MINUTE: 21 * 60,
    CLOSE_MINUTE: 22 * 60,
    MINUTES_PER_SECOND_1X: 10,

    SPAWN_INTERVAL_MIN: 20,
    SPAWN_INTERVAL_MAX: 38,
    MAX_CUSTOMERS_IN_SHOP: 14,
    MAX_QUEUE_PER_CHECKOUT: 4,
    BASE_CHECKOUT_SEC: 2.0,

    STAR_LEVELS: [
      { star: 1, title: '1星・街角小店', reqRep: 0, reqRev: 0, maxStaff: 2, maxGroomers: 0 },
      { star: 2, title: '2星・社區好評店', reqRep: 35, reqRev: 4500, maxStaff: 4, maxGroomers: 0 },
      { star: 3, title: '3星・複合美容旅館屋', reqRep: 90, reqRev: 15000, maxStaff: 6, maxGroomers: 1 },
      { star: 4, title: '4星・城市人氣名店', reqRep: 180, reqRev: 45000, maxStaff: 8, maxGroomers: 2 },
      { star: 5, title: '5星・夢幻毛孩旗艦館', reqRep: 320, reqRev: 100000, maxStaff: 10, maxGroomers: 3 }
    ],

    PRODUCTS: {
      dog_food: {
        id: 'dog_food', name: '經典狗飼料', unit: '包',
        shelfGroup: 'dry', unlockStar: 1, cost: 120, price: 180, maxStock: 10, color: '#d97706'
      },
      cat_food: {
        id: 'cat_food', name: '挑嘴貓飼料', unit: '包',
        shelfGroup: 'dry_cat', unlockStar: 1, cost: 130, price: 195, maxStock: 10, color: '#db2777'
      },
      cat_litter: {
        id: 'cat_litter', name: '豆腐貓砂', unit: '包',
        shelfGroup: 'dry_cat', unlockStar: 1, cost: 90, price: 145, maxStock: 12, color: '#8b5cf6'
      },
      pet_snack: {
        id: 'pet_snack', name: '雞肉條／貓肉泥', unit: '份',
        shelfGroup: 'snack', unlockStar: 1, cost: 25, price: 45, maxStock: 24, color: '#059669'
      },
      dental_chew: {
        id: 'dental_chew', name: '耐咬潔牙骨', unit: '份',
        shelfGroup: 'snack', unlockStar: 1, cost: 45, price: 80, maxStock: 18, color: '#f59e0b'
      },
      cat_teaser: {
        id: 'cat_teaser', name: '羽毛逗貓棒', unit: '支',
        shelfGroup: 'snack', unlockStar: 1, cost: 40, price: 75, maxStock: 16, color: '#ec4899'
      },
      fresh_meal: {
        id: 'fresh_meal', name: '手作鮮食餐盒', unit: '盒',
        shelfGroup: 'fridge', unlockStar: 2, cost: 85, price: 150, maxStock: 15, color: '#0284c7'
      },
      luxury_harness: {
        id: 'luxury_harness', name: '精品胸背帶', unit: '件',
        shelfGroup: 'boutique', unlockStar: 4, cost: 220, price: 380, maxStock: 8, color: '#9333ea'
      }
    },

    FACILITIES: {
      checkout: {
        type: 'checkout', category: 'ops', name: '收銀台',
        desc: '幫客人結帳收錢，最多排 4 人',
        width: 2, height: 1, price: 800, unlockStar: 1,
        shelfGroup: null, defaultProduct: null, maxStock: 0, extraUtility: 0,
        color: '#8b5e3c', topColor: '#f4d9b5', glb: 'checkout_counter'
      },
      dog_shelf: {
        type: 'dog_shelf', category: 'retail', name: '狗飼料架',
        desc: '陳列狗飼料或主食大包商品',
        width: 2, height: 1, price: 350, unlockStar: 1,
        shelfGroup: 'dry', defaultProduct: 'dog_food', maxStock: 10, extraUtility: 0,
        color: '#d97706', topColor: '#fde68a', glb: 'dog_food_shelf'
      },
      cat_shelf: {
        type: 'cat_shelf', category: 'retail', name: '貓咪主食砂架',
        desc: '可擺放挑嘴貓飼料或豆腐貓砂',
        width: 2, height: 1, price: 350, unlockStar: 1,
        shelfGroup: 'dry_cat', defaultProduct: 'cat_food', maxStock: 10, extraUtility: 0,
        color: '#db2777', topColor: '#fbcfe8', glb: 'cat_food_shelf'
      },
      snack_shelf: {
        type: 'snack_shelf', category: 'retail', name: '零食玩具架',
        desc: '可擺放肉泥、潔牙骨或逗貓棒',
        width: 1, height: 1, price: 250, unlockStar: 1,
        shelfGroup: 'snack', defaultProduct: 'pet_snack', maxStock: 20, extraUtility: 0,
        color: '#059669', topColor: '#a7f3d0', glb: 'snack_shelf'
      },
      warehouse_rack: {
        type: 'warehouse_rack', category: 'ops', name: '補貨倉庫架',
        desc: '存放批發進貨，供店員自動搬去補架',
        width: 2, height: 2, price: 500, unlockStar: 1,
        shelfGroup: null, defaultProduct: null, maxStock: 0, extraUtility: 0,
        color: '#475569', topColor: '#cbd5e1', glb: 'warehouse_rack'
      },
      trash_bin: {
        type: 'trash_bin', category: 'ops', name: '清潔垃圾桶',
        desc: '擺放後店員清掃地板髒污速度加倍，維持整潔不扣口碑！',
        width: 1, height: 1, price: 150, unlockStar: 1,
        shelfGroup: null, defaultProduct: null, maxStock: 0, extraUtility: 0,
        color: '#0d9488', topColor: '#99f6e4', glb: 'trash_bin'
      },
      fridge_shelf: {
        type: 'fridge_shelf', category: 'retail', name: '鮮食冷藏櫃',
        desc: '2 星解鎖！販售高毛利手作鮮食餐盒（水電 +$30/日）',
        width: 2, height: 1, price: 900, unlockStar: 2,
        shelfGroup: 'fridge', defaultProduct: 'fresh_meal', maxStock: 15, extraUtility: 30,
        color: '#0284c7', topColor: '#bae6fd', glb: 'fridge_shelf'
      },
      cat_tree: {
        type: 'cat_tree', category: 'ops', name: '豪華貓跳台',
        desc: '2 星解鎖！提升店內舒適度，減緩排隊耐心流失',
        width: 1, height: 1, price: 450, unlockStar: 2,
        shelfGroup: null, defaultProduct: null, maxStock: 0, extraUtility: 0,
        color: '#ec4899', topColor: '#fce7f3', glb: 'cat_tree'
      },
      groom_desk: {
        type: 'groom_desk', category: 'service', name: '美容住宿預約櫃檯',
        desc: '3 星解鎖！接待洗澡美容與毛孩寄宿預約客',
        width: 1, height: 1, price: 1200, unlockStar: 3,
        shelfGroup: null, defaultProduct: null, maxStock: 0, extraUtility: 0,
        color: '#f472b6', topColor: '#fdf2f8', glb: 'groom_desk'
      },
      bath_tub: {
        type: 'bath_tub', category: 'service', name: '寵物洗澡檯',
        desc: '3 星解鎖！美容第一站：泡澡沖洗搓泡泡（水電 +$30/日）',
        width: 2, height: 1, price: 2000, unlockStar: 3,
        shelfGroup: null, defaultProduct: null, maxStock: 0, extraUtility: 30,
        color: '#38bdf8', topColor: '#e0f2fe', glb: 'bath_tub'
      },
      groom_table: {
        type: 'groom_table', category: 'service', name: '美容吹剪桌',
        desc: '3 星解鎖！美容第二站：吹毛修剪變漂亮（水電 +$30/日）',
        width: 2, height: 1, price: 2500, unlockStar: 3,
        shelfGroup: null, defaultProduct: null, maxStock: 0, extraUtility: 30,
        color: '#c084fc', topColor: '#f3e8ff', glb: 'groom_table'
      },
      pet_hotel_room: {
        type: 'pet_hotel_room', category: 'service', name: '豪華寵物住宿套房',
        desc: '3 星解鎖！接待毛孩住宿過夜，每間每日賺 $600 住宿費！',
        width: 2, height: 1, price: 2600, unlockStar: 3,
        shelfGroup: null, defaultProduct: null, maxStock: 0, extraUtility: 30,
        color: '#b45309', topColor: '#fef3c7', glb: 'pet_hotel_room'
      },
      boutique_shelf: {
        type: 'boutique_shelf', category: 'retail', name: '精品展示櫃',
        desc: '4 星解鎖！販售高單價精品胸背帶，單件大賺 $160',
        width: 1, height: 1, price: 1100, unlockStar: 4,
        shelfGroup: 'boutique', defaultProduct: 'luxury_harness', maxStock: 8, extraUtility: 0,
        color: '#7e22ce', topColor: '#f3e8ff', glb: 'boutique_shelf'
      }
    },

    STAFF_TYPES: {
      part_timer: {
        role: 'part_timer', name: '全能工讀生', wage: 350, unlockStar: 1,
        speed: 2.3, checkoutSpeedMult: 1.1, maxStamina: 65,
        desc: '主動巡店掃地、去倉庫搬貨補架，收銀大排長龍時還會自動支援！'
      },
      cashier: {
        role: 'cashier', name: '專職收銀員', wage: 500, unlockStar: 2,
        speed: 2.5, checkoutSpeedMult: 1.6, maxStamina: 95,
        desc: '2 星解鎖！專門守在收銀台，結帳速度比一般快 60%。'
      },
      stocker: {
        role: 'stocker', name: '專業理貨清潔員', wage: 480, unlockStar: 2,
        speed: 3.0, checkoutSpeedMult: 1.0, maxStamina: 110,
        desc: '2 星解鎖！走路飛快，主動把倉庫貨搬上貨架並清理地板。'
      },
      groomer: {
        role: 'groomer', name: '持證寵物美容師', wage: 850, unlockStar: 3,
        speed: 2.6, checkoutSpeedMult: 1.0, maxStamina: 90,
        desc: '3 星解鎖！負責操作洗澡檯與吹剪桌（有美容師才能接美容單）。'
      }
    },

    GROOM_SERVICES: [
      { id: 'basic', name: '基礎洗香香', price: 450, supplyCost: 40, bathSec: 4.5, trimSec: 3.5 },
      { id: 'styling', name: '全身精緻造型', price: 850, supplyCost: 80, bathSec: 6.0, trimSec: 5.5 },
      { id: 'spa', name: '大型犬深層SPA', price: 1200, supplyCost: 120, bathSec: 7.5, trimSec: 6.5 }
    ],

    HOTEL_SERVICE: { price: 600, supplyCost: 60 },

    CUSTOMER_ARCHETYPES: [
      {
        id: 'office', label: '金毛上班族', unlockStar: 1,
        shirtColor: '#3b82f6', hairColor: '#3f2e21', glb: 'char_office',
        petType: null, speed: 2.3, patience: 32, priceSensitivity: 1.0,
        wants: [
          { productId: 'dog_food', weight: 0.25 },
          { productId: 'cat_food', weight: 0.25 },
          { productId: 'cat_litter', weight: 0.25 },
          { productId: 'pet_snack', weight: 0.25 }
        ]
      },
      {
        id: 'cat_lover', label: '布偶貓客', unlockStar: 1,
        shirtColor: '#ec4899', hairColor: '#5b3a29', glb: 'char_cat_lover',
        petType: 'cat', petColor: '#fb923c', speed: 2.5, patience: 26, priceSensitivity: 0.9,
        wants: [
          { productId: 'cat_food', weight: 0.35 },
          { productId: 'cat_litter', weight: 0.25 },
          { productId: 'pet_snack', weight: 0.2 },
          { productId: 'cat_teaser', weight: 0.2 }
        ]
      },
      {
        id: 'dog_owner', label: '哈士奇運動客', unlockStar: 1,
        shirtColor: '#10b981', hairColor: '#27272a', glb: 'char_dog_owner',
        petType: 'dog', petColor: '#d97706', speed: 2.2, patience: 35, priceSensitivity: 1.0,
        wants: [
          { productId: 'dog_food', weight: 0.45 },
          { productId: 'dental_chew', weight: 0.3 },
          { productId: 'pet_snack', weight: 0.15 },
          { productId: 'fresh_meal', weight: 0.1 }
        ]
      },
      {
        id: 'vip', label: '波斯貓 VIP', unlockStar: 2,
        shirtColor: '#a21caf', hairColor: '#3b2314', glb: 'char_vip',
        petType: 'poodle', petColor: '#fafaf9', speed: 2.1, patience: 22, priceSensitivity: 0.5,
        wants: [
          { productId: 'fresh_meal', weight: 0.45 },
          { productId: 'luxury_harness', weight: 0.35 },
          { productId: 'pet_snack', weight: 0.2 }
        ]
      }
    ],

    EVENTS: [
      { id: 'sunny', title: '☀️ 晴朗好天氣', desc: '毛孩們出門散步的好日子，客流量穩定。', spawnMult: 1.0, buyExtraChance: 0.45 },
      { id: 'rain', title: '🌧 午後雷陣雨', desc: '路上行人變少 25%，但進店客人在店裡逛更久、更愛買零食逗貓棒。', spawnMult: 0.75, buyExtraChance: 0.78 },
      { id: 'market', title: '🎪 週末毛孩市集', desc: '附近公園辦活動！來店客潮暴增 70%，記得檢查貨架與店員體力！', spawnMult: 1.7, buyExtraChance: 0.55 },
      { id: 'corgi', title: '📸 網紅柯基打卡', desc: '可愛網紅來店光顧！今天服務讓客人滿意，明天粉絲會來朝聖！', spawnMult: 1.25, buyExtraChance: 0.6 },
      { id: 'rival', title: '🏪 對手大賣場促銷', desc: '附近「汪喵大賣場」降價搶客，客人對漲價更敏感（建議打 9 折促銷）。', spawnMult: 0.9, buyExtraChance: 0.4, rivalPenalty: true },
      { id: 'fans', title: '🌟 網紅粉絲朝聖潮', desc: '昨天網紅打卡好評發酵！今天客流大爆滿，營業額衝刺日！', spawnMult: 1.85, buyExtraChance: 0.7 }
    ],

    INITIAL_LAYOUT: [
      { type: 'checkout', x: 2, y: 7, rotation: 0, stock: 0, productId: null },
      { type: 'dog_shelf', x: 2, y: 2, rotation: 0, stock: 7, productId: 'dog_food' },
      { type: 'cat_shelf', x: 6, y: 2, rotation: 0, stock: 7, productId: 'cat_food' },
      { type: 'snack_shelf', x: 5, y: 5, rotation: 0, stock: 14, productId: 'pet_snack' },
      { type: 'warehouse_rack', x: 0, y: 0, rotation: 0, stock: 0, productId: null },
      { type: 'trash_bin', x: 9, y: 0, rotation: 0, stock: 0, productId: null }
    ],

    INITIAL_WAREHOUSE: {
      dog_food: 10,
      cat_food: 10,
      cat_litter: 8,
      pet_snack: 20,
      dental_chew: 10,
      cat_teaser: 10,
      fresh_meal: 0,
      luxury_harness: 0
    },

    MASCOT: {
      defaultName: '豆漿',
      defaultBreed: 'dog',
      maxLevel: 10,
      breeds: {
        dog: { id: 'dog', label: '柴犬', glb: 'shiba_dog', sprite: 'dog' },
        cat: { id: 'cat', label: '胖橘貓', glb: 'orange_cat', sprite: 'cat' },
        poodle: { id: 'poodle', label: '白貴賓', glb: 'poodle_dog', sprite: 'dog' }
      },
      actions: {
        pet: { id: 'pet', label: '摸頭誇獎', cost: 0, exp: 15, mood: 20, hunger: 0, cooldownSec: 4 },
        feed: { id: 'feed', label: '餵高級點心', cost: 30, exp: 32, mood: 15, hunger: 40, cooldownSec: 2 },
        play: { id: 'play', label: '陪玩逗球', cost: 20, exp: 26, mood: 30, hunger: -10, cooldownSec: 3 }
      },
      expPerLevel(level) {
        return 50 + (level - 1) * 35;
      }
    },

    STAFF_UPGRADE: {
      maxLevel: 5,
      titles: ['菜鳥實習', '熟練夥伴', '資深達人', '店內王牌', '傳說神隊友'],
      costs: [0, 450, 950, 1800, 3200], // index 1 -> 升級到 Lv.2 需要 $450
      speedBonusPerLevel: 0.12,
      effBonusPerLevel: 0.16,
      staminaBonusPerLevel: 18
    },

    FACILITY_UPGRADE: {
      maxLevel: 3,
      stockMult: [1.0, 1.4, 1.8],
      speedMult: [1.0, 1.35, 1.75],
      feeMult: [1.0, 1.33, 1.75],
      costMult: [0, 1.2, 2.2]
    },

    DAILY_QUEST_TEMPLATES: [
      { id: 'serve', metric: 'customersServed', label: '熱情服務客人結帳', targets: [6, 12, 20], rewardMoney: [260, 480, 820], rewardRep: [3, 6, 10] },
      { id: 'items', metric: 'itemsSold', label: '賣出寵物用品與零食', targets: [8, 16, 28], rewardMoney: [240, 460, 780], rewardRep: [3, 5, 9] },
      { id: 'rev', metric: 'dailyGross', label: '今日營業總收入達標', targets: [900, 2200, 4500], rewardMoney: [300, 620, 1200], rewardRep: [4, 7, 12] },
      { id: 'mascot', metric: 'mascotCares', label: '照顧互動看板店寵', targets: [2, 3, 4], rewardMoney: [180, 260, 380], rewardRep: [3, 4, 6] },
      { id: 'restock', metric: 'restockActions', label: '補滿賣場貨架次數', targets: [2, 4, 6], rewardMoney: [200, 350, 560], rewardRep: [2, 4, 6] },
      { id: 'clean', metric: 'cleanedMesses', label: '維持店內整潔清掃', targets: [1, 2, 4], rewardMoney: [180, 320, 520], rewardRep: [3, 5, 8] }
    ],

    ENCYCLOPEDIA: [
      { key: 'office', name: '金毛上班族', role: '常客', desc: '穿藍襯衫提帆布袋，最常固定回來買貓狗主食與貓砂。', tiers: [5, 18, 40], rewards: [250, 600, 1200] },
      { key: 'cat_lover', name: '布偶貓客人', role: '常客', desc: '奶油毛色配粉紅連帽衣，店裡乾淨貨齊時特別愛掃貨。', tiers: [5, 18, 40], rewards: [250, 600, 1200] },
      { key: 'dog_owner', name: '哈士奇運動客', role: '常客', desc: '穿薄荷綠運動外套，喜歡大包狗飼料、潔牙骨跟 SPA 美容。', tiers: [5, 18, 40], rewards: [280, 650, 1300] },
      { key: 'vip', name: '波斯貓 VIP', role: '貴賓', desc: '戴草帽墨鏡的挑剔貴賓！專挑鮮食跟精品，給的小費口碑都超高。', tiers: [3, 10, 25], rewards: [450, 1000, 2200] },
      { key: 'pet_dog', name: '隨行小柴犬', role: '毛孩', desc: '最喜歡在店裡逛街的小柴犬，對狗飼料跟肉泥毫無抵抗力。', tiers: [5, 15, 35], rewards: [220, 520, 1100] },
      { key: 'pet_cat', name: '隨行胖橘貓', role: '毛孩', desc: '蓬鬆大尾巴的橘貓，特別鍾情羽毛逗貓棒與豆腐貓砂。', tiers: [5, 15, 35], rewards: [220, 520, 1100] },
      { key: 'pet_poodle', name: '隨行白貴賓', role: '毛孩', desc: '頭頂粉紅蝴蝶結的小貴賓，愛吃手作鮮食也愛泡澡剪造型！', tiers: [3, 10, 25], rewards: [350, 800, 1800] }
    ],

    DECOR_THEMES: {
      warm_wood: {
        id: 'warm_wood', name: '溫馨原木風', price: 0, unlockStar: 1, ambianceBonus: 6,
        desc: '經典溫暖木質調，毛孩最放鬆',
        colors: {
          bg: '#faefd9', bg2dTop: '#fdf6e9', bg2dBot: '#f3e5cc',
          base: '#b08968', baseSide: '#c4a484',
          tileEven: '#fffaf0', tileOdd: '#f7e1be',
          wallLeft: '#f6d5a9', wallRight: '#ffe5c2', wallStroke: '#d4a373',
          signBg: '#7c2d12', signBorder: '#fbbf24'
        }
      },
      macaron_pink: {
        id: 'macaron_pink', name: '粉嫩馬卡龍風', price: 800, unlockStar: 1, ambianceBonus: 15,
        desc: '夢幻草莓奶油色系，打卡拍照超吸睛',
        colors: {
          bg: '#fff1f5', bg2dTop: '#fff5f8', bg2dBot: '#fce7f3',
          base: '#db2777', baseSide: '#ec4899',
          tileEven: '#ffffff', tileOdd: '#fce7f3',
          wallLeft: '#fbcfe8', wallRight: '#fdf2f8', wallStroke: '#f472b6',
          signBg: '#9d174d', signBorder: '#fbcfe8'
        }
      },
      zen_tatami: {
        id: 'zen_tatami', name: '日式和風木屋', price: 1500, unlockStar: 2, ambianceBonus: 22,
        desc: '清新抹茶與原木格調，質感倍增',
        colors: {
          bg: '#f2f5ea', bg2dTop: '#f7fee7', bg2dBot: '#e4edd4',
          base: '#65a30d', baseSide: '#84cc16',
          tileEven: '#f7fee7', tileOdd: '#d9f99d',
          wallLeft: '#d6c3a5', wallRight: '#e7d8c0', wallStroke: '#a18867',
          signBg: '#365314', signBorder: '#bef264'
        }
      },
      royal_luxury: {
        id: 'royal_luxury', name: '精品奢華旗艦風', price: 2800, unlockStar: 3, ambianceBonus: 30,
        desc: '大理石磚配皇家深藍金招牌，VIP 最愛！',
        colors: {
          bg: '#eef2ff', bg2dTop: '#f8fafc', bg2dBot: '#e2e8f0',
          base: '#334155', baseSide: '#475569',
          tileEven: '#f8fafc', tileOdd: '#e2e8f0',
          wallLeft: '#cbd5e1', wallRight: '#f1f5f9', wallStroke: '#94a3b8',
          signBg: '#1e1b4b', signBorder: '#fbbf24'
        }
      }
    },

    AC_MODES: {
      cool: {
        id: 'cool', label: '❄️ 強冷 22°C', dailyCost: 40,
        idealEvents: ['sunny', 'market', 'corgi', 'fans'],
        desc: '適合大太陽與人潮爆滿日'
      },
      comfort: {
        id: 'comfort', label: '🍃 舒適 25°C', dailyCost: 20,
        idealEvents: ['sunny', 'rival'],
        desc: '日常省電又舒適的標準溫度'
      },
      dry_warm: {
        id: 'dry_warm', label: '☀️ 除濕暖風 27°C', dailyCost: 35,
        idealEvents: ['rain'],
        desc: '下雨天除濕防滑，毛孩不著涼'
      },
      off: {
        id: 'off', label: '🔌 省電關閉', dailyCost: 0,
        idealEvents: [],
        desc: '省電但會降低店內氣氛與客人耐心'
      }
    },

    AD_CAMPAIGNS: {
      flyers: {
        id: 'flyers', name: '街頭發傳單', cost: 220, days: 1, unlockStar: 1,
        spawnBonus: 0.30, vipBonus: 0.05,
        desc: '在路口發毛孩傳單，今日來客 +30%'
      },
      social: {
        id: 'social', name: '社群萌寵貼文', cost: 550, days: 2, unlockStar: 1,
        spawnBonus: 0.45, vipBonus: 0.15,
        desc: '在地毛孩社團推廣，連續 2 天來客 +45%'
      },
      magazine: {
        id: 'magazine', name: '寵物雜誌專欄', cost: 1200, days: 3, unlockStar: 2,
        spawnBonus: 0.65, vipBonus: 0.30,
        desc: '人氣雜誌推薦，連續 3 天來客 +65%、VIP 大增'
      },
      tv_special: {
        id: 'tv_special', name: '電視毛孩專題', cost: 2600, days: 3, unlockStar: 3,
        spawnBonus: 0.95, vipBonus: 0.45,
        desc: '黃金時段專題報導，連續 3 天人潮 +95%！'
      }
    },

    STAFF_MOOD: {
      bonusCost: 120,
      bonusMood: 28,
      bonusStamina: 25,
      raiseStep: 60,
      raiseMood: 35
    },

    REPAIR_COST: 80,
    REPAIRABLE_TYPES: ['checkout', 'fridge_shelf', 'bath_tub', 'groom_table', 'pet_hotel_room']
  };
})(window);

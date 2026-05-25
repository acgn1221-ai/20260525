let marketTable;
let statusMsg = "正在載入地圖資料...";
let myMap;
let canvas;
const mappa = new Mappa('Leaflet');
let searchInput; // 搜尋框變數
let searchSelect; // 下拉選單變數
let categorySelect; // 類型分類選單
let processedData = []; // 儲存預處理後的乾淨資料

// 定義類型、關鍵字與顏色的對照表
const categoryConfig = {
  "餐飲美食": { keywords: ["餐廳", "廚房", "料理", "牛排", "定食", "火鍋", "盅", "焢肉", "餐飲", "燒肉", "飯", "麵", "肉", "食堂", "屋", "小吃", "担仔麵", "米糕", "串燒", "泡菜", "燒酒雞"], color: [255, 0, 0] }, 
  "咖啡": { keywords: ["咖啡", "cafe", "茶館", "mezamashikohi"], color: [255, 150, 0] },
  "甜點冰品": { keywords: ["餅", "糖", "蛋糕", "禮盒", "瓦片", "芋圓", "乳酪", "冰", "巧克力", "菓子", "仙草", "烘培", "麵包", "泡芙"], color: [0, 180, 200] }, // 青色
  "伴手禮": { keywords: ["食品", "名產", "肉鬆", "香腸", "蜂蜜", "名店", "本家", "老店", "手信"], color: [0, 200, 0] },
  "交通租賃": { keywords: ["計程車", "租車", "租賃", "車隊", "無線電台", "機車", "直航", "泰欣", "小馬", "車河", "和運", "Gogoro"], color: [0, 0, 255] },
  "百貨商場": { keywords: ["百貨", "outlet", "廣場", "mall", "中心", "誠品", "特力屋", "hola", "NOVA", "遠百"], color: [150, 0, 255] },
  "生活藝文": { keywords: ["書局", "書", "藥", "皂", "補習班", "古董", "雜貨", "SPA", "文化", "館", "美學", "工務所", "工坊", "手作", "婚紗", "命相"], color: [255, 80, 150] }, // 粉色
  "休閒住宿": { keywords: ["農場", "森林", "園區", "樂園", "別館", "旅館", "旅店", "旅人", "漫步", "微旅", "會館", "HOTELS"], color: [50, 150, 50] } // 深綠色
};

// 地圖初始設定：台中市中心
const options = {
  lat: 24.1477,
  lng: 120.6736,
  zoom: 12,
  style: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
};

function setup() {
  canvas = createCanvas(windowWidth, windowHeight);
  textFont('sans-serif');

  // 建立類型分類選單
  categorySelect = createSelect();
  categorySelect.position(240, 18);
  categorySelect.size(80);
  categorySelect.style('z-index', '1000');
  categorySelect.option('全部');
  for (let cat in categoryConfig) {
    categorySelect.option(cat);
  }
  categorySelect.changed(handleSearch); // 分類改變時重新過濾搜尋結果

  // 建立搜尋框，並確保它在最上層
  searchInput = createInput('');
  searchInput.position(330, 18); // 調整位置
  searchInput.size(120);
  searchInput.attribute('placeholder', '輸入店名搜尋...');
  searchInput.style('z-index', '1000'); // 關鍵：確保在地面圖層之上
  searchInput.input(handleSearch); // 綁定輸入事件

  // 建立下拉選單，並確保它在最上層
  searchSelect = createSelect();
  searchSelect.position(460, 18); // 調整位置
  searchSelect.size(180);
  searchSelect.style('z-index', '1000'); // 關鍵：確保在地面圖層之上
  searchSelect.option('-- 請選擇搜尋結果 --', '');
  searchSelect.changed(handleSelectChange); // 綁定選取事件

  // --- 重要：在此處初始化地圖 ---
  myMap = mappa.tileMap(options);
  myMap.overlay(canvas);

  // 讀取位於 opendata 資料夾內的 CSV 檔案 (請先將 Excel 另存為 CSV)
  // 參數: 路徑, 類型, 是否有標題列, 成功回呼, 失敗回呼
  marketTable = loadTable('opendate/台中市消費.CSV', 'csv', 'header', 
    () => {
      processCSVData(); // 執行預處理
      statusMsg = ""; 
    },
    (err) => {
      statusMsg = "檔案讀取失敗，請確認 opendate/台中市消費.CSV 是否存在或格式是否正確。";
      console.error(err);
    }
  );
}

function draw() {
  // 使用 clear() 確保畫布透明，才能看到底下的地圖層
  clear();
  
  // 檢查連線狀態
  if (statusMsg !== "") {
    background(245);
    fill(200, 0, 0);
    text(statusMsg, 30, 80);
    return;
  }

  // 繪製地圖上的標記
  let currentCategory = categorySelect.value();
  
  for (let item of processedData) {
    // 加入類型過濾判斷
    if (currentCategory !== '全部' && item.category !== currentCategory) continue;

    if (item.lat && item.lng) {
      // 使用 myMap 將經緯度轉換為螢幕像素座標
      let pos = myMap.latLngToPixel(item.lat, item.lng);

      // 1. 根據類別繪製不同顏色的點
      let c = item.color;
      
      // 滑鼠懸停效果：如果滑鼠靠近，點位變大
      let d = dist(mouseX, mouseY, pos.x, pos.y);
      let r = d < 10 ? 20 : 12;
      
      fill(c[0], c[1], c[2], 180);
      noStroke();
      ellipse(pos.x, pos.y, r, r);

      // 2. 標示站名 (僅在靠近時或特定縮放層級顯示，減少畫面雜亂)
      if (d < 15 || myMap.map.getZoom() > 15) {
        fill(0);
        stroke(255);
        strokeWeight(3);
        textSize(14);
        textStyle(BOLD);
        text(item.title, pos.x + 10, pos.y + 5);
      }
        
    }
  }

  // 繪製頂部固定標題裝飾
  drawUI();
}

function drawUI() {
  noStroke();
  fill(255, 255, 255, 200);
  rect(0, 0, width, 60);
  fill(33);
  textSize(18);
  textStyle(BOLD);
  text("台中市消費地圖分佈", 20, 38);
  
  textSize(12);
  textStyle(NORMAL);
  text("選擇類型或搜尋店名，點擊紅點查看資訊", 20, 53);

  // --- 繪製顏色圖例 (Legend) ---
  let legX = 20;
  let legY = height - 160; // 距離底部 160 像素
  let itemHeight = 22;
  let totalItems = Object.keys(categoryConfig).length + 1; // 包含「其他」
  let legW = 100;
  let legH = totalItems * itemHeight + 35;

  // 偵測滑鼠是否在圖例範圍內
  let isHover = mouseX > legX - 10 && mouseX < legX - 10 + legW && 
                mouseY > legY - 25 && mouseY < legY - 25 + legH;
  
  // 根據是否懸浮設定透明度：懸浮時 50 (更透明)，平常 180
  let bgAlpha = isHover ? 50 : 180;
  let txtAlpha = isHover ? 70 : 255; // 文字也同步變淡，視覺更一致

  // 1. 繪製圖例背景容器
  noStroke();
  fill(255, 255, 255, bgAlpha);
  rect(legX - 10, legY - 25, legW, legH, 10);

  // 2. 繪製圖例標題
  fill(33, txtAlpha);
  textSize(14);
  textStyle(BOLD);
  text("分類圖例", legX, legY - 5);

  // 3. 遍歷配置繪製各類別顏色與文字
  textSize(12);
  textStyle(NORMAL);
  let i = 0;
  for (let cat in categoryConfig) {
    let c = categoryConfig[cat].color;
    fill(c[0], c[1], c[2], txtAlpha); // 點位顏色也跟著變淡
    ellipse(legX + 5, legY + i * itemHeight + 10, 10, 10);
    fill(33, txtAlpha);
    text(cat, legX + 22, legY + i * itemHeight + 14);
    i++;
  }
  // 4. 繪製「其他」類別 (灰色)
  fill(180, 180, 180, txtAlpha);
  ellipse(legX + 5, legY + i * itemHeight + 10, 10, 10);
  fill(33, txtAlpha);
  text("其他", legX + 22, legY + i * itemHeight + 14);
}

// 預處理資料：在讀取 CSV 後立即計算分類與顏色，避免 draw() 每秒執行上萬次字串比對
function processCSVData() {
  processedData = [];
  let rows = marketTable.getRows();
  for (let row of rows) {
    let lat = Number(row.get("緯度"));
    let lng = Number(row.get("經度"));
    if (!lat || !lng) continue;

    let cat = getCategoryOfRow(row);
    processedData.push({
      title: row.get("標題"),
      lat: lat,
      lng: lng,
      category: cat,
      color: categoryConfig[cat] ? categoryConfig[cat].color : [180, 180, 180],
      desc: row.get("簡介說明") || "無簡介說明",
      parking: row.get("停車資訊") || "無資料"
    });
  }
}

// 搜尋邏輯：即時更新下拉選單內容
function handleSearch() {
  let query = searchInput.value().trim().toLowerCase();
  // 清空選單內容，只保留預設提示
  searchSelect.elt.innerHTML = '<option value="">-- 請選擇搜尋結果 --</option>';
  if (query === "") return;

  let currentCategory = categorySelect.value();
  let matchCount = 0;

  for (let item of processedData) {
    // 使用預處理過的資料進行過濾，效能更好
    if ((currentCategory === '全部' || item.category === currentCategory) &&
        item.title.toLowerCase().includes(query)) {
      searchSelect.option(item.title);
      matchCount++;
    }
    if (matchCount > 30) break;
  }
}

// 選單切換邏輯：點選後跳轉地圖
function handleSelectChange() {
  let selectedTitle = searchSelect.value();
  if (selectedTitle === "" || selectedTitle.startsWith("--")) return;

  let item = processedData.find(d => d.title === selectedTitle);
  if (item) {
    myMap.map.flyTo([item.lat, item.lng], 17);
  }
}

function getCategoryOfRow(row) {
  let title = row.get("標題");
  let desc = row.get("簡介說明") || "";
  let content = (title + desc).toLowerCase();
  for (let cat in categoryConfig) {
    if (categoryConfig[cat].keywords.some(k => content.includes(k.toLowerCase()))) {
      return cat;
    }
  }
  return "其他";
}

function windowResized() {
  // 當視窗大小改變時，重新調整畫布大小
  resizeCanvas(windowWidth, windowHeight);
}

function mouseWheel(event) {
  // Mappa 會自動處理 Leaflet 的縮放，這裡保持空白即可
}

function mousePressed() {
  if (statusMsg === "") {
    let currentCategory = categorySelect.value();
    for (let item of processedData) {
      if (currentCategory !== '全部' && item.category !== currentCategory) continue;

      let pos = myMap.latLngToPixel(item.lat, item.lng);
      if (dist(mouseX, mouseY, pos.x, pos.y) < 20) {
        alert("【" + item.title + "】\n\n類別：" + item.category + "\n\n簡介：\n" + item.desc + "\n\n停車資訊：\n" + item.parking);
        break;
      }
    }
  }
}

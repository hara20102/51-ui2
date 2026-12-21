const adjectiveField = document.querySelector(".adjective-field");

if (!(adjectiveField instanceof HTMLElement)) {
    throw new Error("形容詞跑馬燈所需的頁面元素不存在。");
}

const positiveAdjectives = [
    "溫柔", "勇敢", "樂觀", "堅強", "冷靜", "熱情", "謙虛", "自信",
    "細心", "活潑", "開朗", "外向", "理性", "感性", "幽默", "認真",
    "勤奮", "獨立", "隨和", "果斷", "善良", "體貼", "真誠", "坦率",
    "成熟", "純真", "浪漫", "務實", "好奇", "專注", "沉穩", "親切",
    "大方", "自在", "自由", "堅定", "靈巧", "敏捷", "慷慨", "忠誠",
    "負責", "踏實", "爽朗", "細膩", "包容", "清醒", "迷人", "知性",
    "博學", "友善", "豪爽", "寬厚", "嚴謹", "明亮", "溫和", "活躍",
    "果敢", "穩重", "心思細膩", "外柔內剛", "表裡如一", "熱情洋溢",
    "沉著冷靜", "自由奔放", "樂觀開朗", "善解人意", "細心周到",
    "積極進取", "獨立自主", "溫文儒雅", "直率坦誠", "寬容大度",
    "謹慎周密", "富有創意", "充滿好奇", "安然自若", "神采奕奕",
    "一絲不苟", "坦蕩磊落", "堅忍不拔", "精力充沛", "樂於助人",
    "善於傾聽", "文靜內斂", "風趣幽默", "情感豐沛", "沉穩可靠",
    "謙和有禮", "聰慧敏銳", "思慮周全", "勇於嘗試", "專注投入",
    "風度翩翩", "才思敏捷", "心胸開闊", "溫暖可靠", "清新脫俗",
    "朝氣蓬勃", "勤勉踏實", "柔中帶剛", "樂於分享", "從容不迫",
    "謙遜有禮"
];
const positiveAppearanceAdjectives = [
    "整潔", "俐落", "清爽", "得體", "妝容清淡", "髮型清爽",
    "衣著得體", "穿搭俐落"
];
const negativeAdjectives = [
    "悲觀", "脆弱", "粗心", "慵懶", "猶豫", "迷惘", "高冷",
    "沉默寡言", "不拘小節", "拖延", "倦怠", "分心", "冷淡",
    "疲憊", "憔悴", "凌亂", "不講究", "穿搭普通", "表情嚴肅",
    "衣著隨意", "不夠自信", "不善表達", "疏離", "散漫",
    "消極", "敏感多慮", "心不在焉", "懶散", "拘謹", "過度謹慎"
];
const positiveDescriptions = [
    "習慣先聽再回答", "願意慢慢理解他人", "能在忙亂中找回節奏",
    "總為細節多停留", "把承諾放在心上", "願意為重要的人留時間",
    "對未知保持好奇", "總能看見微小光亮", "用行動替代漂亮承諾",
    "在沉默裡保留溫度", "喜歡替生活保留餘地", "能把複雜事情簡化",
    "即使疲憊也記得照顧人", "有自己的步調與界線", "會為喜歡的事著迷",
    "習慣從不同角度思考", "願意承認尚未知道", "在變化之中保持彈性",
    "比起熱鬧更愛深談", "讓人感到安心可靠"
];
const positiveAppearanceDescriptions = [
    "衣著整潔大方", "髮型清爽俐落", "妝容清淡自然", "神采看來明亮",
    "整體風格乾淨俐落", "儀容顯得清爽", "穿搭簡約得體", "整體打扮自然舒服"
];
const negativeDescriptions = [
    "容易陷入悲觀情緒", "偶爾顯得猶豫不決", "做事有時不夠細心",
    "容易因小事分心", "不太容易敞開心扉", "偶爾顯得冷淡疏離",
    "常把事情拖到最後一刻", "有時會低估自己的能力",
    "偶爾因猶豫而錯失時機", "做事偶爾顯得有些散漫",
    "神情略顯疲憊憔悴", "髮型有時稍顯凌亂", "穿搭偶爾不太講究",
    "表情常顯得嚴肅", "衣著風格有些普通", "偶爾顯得心事重重",
    "有時難以維持專注", "容易受負面情緒影響",
    "打扮常顯得過於隨意", "偶爾給人難以親近的感覺",
    "看起來常有些疲憊", "情緒低落時較少說話",
    "常陷入猶豫之中", "偶爾顯得缺乏精神", "對自己容易缺乏信心"
];
const positiveTemplates = [
    (adjective, detail) => `${adjective}，${detail}`,
    (adjective, detail) => `${adjective}氣質，${detail}`,
    (adjective, detail, other) => `${adjective}也${other}，總讓人印象深刻`,
    (adjective, detail, other) => `在旁人眼中，${adjective}又${other}`,
    (adjective, detail, other) => `${adjective}而${other}，總能讓人感到安心`
];
const darkBackgroundColorCombinations = [
    ["#FFFFFF", "#FFD166", "#7FDBFF"],
    ["#FFFFFF", "#FF8A65", "#8CE99A"],
    ["#FFFFFF", "#FF80AB", "#64DFDF"],
    ["#FFFFFF", "#FFB703", "#A0C4FF"],
    ["#FFFFFF", "#E9FF70", "#FF8FAB"]
];
const lightBackgroundColorCombinations = [
    ["#000000", "#005A9C", "#B23A48"],
    ["#000000", "#5C3D99", "#006B5F"],
    ["#000000", "#A23B00", "#006B3C"],
    ["#000000", "#8A2E6D", "#005B73"],
    ["#000000", "#8C4A00", "#315A9B"]
];
const colorCombinations = document.body.classList.contains("final-stage")
    ? lightBackgroundColorCombinations
    : darkBackgroundColorCombinations;
const compactLayout = window.matchMedia("(max-width: 600px)").matches;
const lineSizes = shuffle(
    compactLayout
        ? [1.5, 1.6, 1.7, 1.8, 1.9, 2, 2.1, 2.2, 2.3, 2.4, 2.5]
        : [1.5, 1.7, 1.9, 2.1, 2.3, 2.5, 2.65, 2.8, 3, 3.2, 3.4].map(
            (size) => Math.max(size + 0.25, 2.5)
        )
);
const lineCount = lineSizes.length;
const phrasesPerLine = 8;
const phrasesPerType = phrasesPerLine / 4;
const usedPhrases = new Set();

function updateResponsiveLineSizes() {
    const gestureHintElement = adjectiveField.querySelector(".gesture-hint");
    const hintHeight = gestureHintElement
        ? gestureHintElement.getBoundingClientRect().height
        : 0;
    const fieldHeight = adjectiveField.getBoundingClientRect().height;
    const availableHeight = Math.max(1, fieldHeight - hintHeight);
    const heightLimitedSize = availableHeight / (lineCount * 1.05);
    const rootFontSize = parseFloat(
        getComputedStyle(document.documentElement).fontSize
    ) || 16;

    adjectiveField.querySelectorAll(".marquee-row").forEach((row, index) => {
        const preferredSize = lineSizes[index] * rootFontSize;
        const minimumSize = rootFontSize * 0.75;
        const lineSize = Math.min(
            Math.max(minimumSize, preferredSize),
            heightLimitedSize
        );
        row.style.setProperty("--line-size", `${lineSize.toFixed(2)}px`);
    });
}

function choose(items) {
    return items[Math.floor(Math.random() * items.length)];
}

const selectedColorCombination = choose(colorCombinations);
const lineColors = shuffle(
    Array.from(
        { length: lineCount },
        (_, index) => selectedColorCombination[index % selectedColorCombination.length]
    )
);

function shuffle(items) {
    for (let index = items.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [items[index], items[randomIndex]] = [items[randomIndex], items[index]];
    }
    return items;
}

function createPositiveDescription() {
    if (Math.random() < 0.3) {
        return choose(positiveAppearanceDescriptions);
    }

    const adjective = choose(positiveAdjectives);
    const otherAdjective = choose(positiveAdjectives);
    const detail = choose(positiveDescriptions);
    return choose(positiveTemplates)(adjective, detail, otherAdjective);
}

function createUniquePhrases(createPhrase, count) {
    return Array.from({ length: count }, () => {
        let phrase = createPhrase();
        let attempts = 0;

        while (usedPhrases.has(phrase) && attempts < 20) {
            phrase = createPhrase();
            attempts += 1;
        }
        usedPhrases.add(phrase);
        return phrase;
    });
}

function createSegment(phrases, isDuplicate) {
    const segment = document.createElement("div");
    segment.className = "marquee-segment";
    if (isDuplicate) {
        segment.setAttribute("aria-hidden", "true");
    }

    phrases.forEach((phrase) => {
        const item = document.createElement("span");
        item.className = "marquee-item";
        item.textContent = phrase;
        segment.append(item);
    });
    return segment;
}

const rowFragment = document.createDocumentFragment();
const hasHandCamera = document.getElementById("next-hand-camera") instanceof HTMLVideoElement;
const gestureHint = document.createElement("div");
gestureHint.className = "gesture-hint";
gestureHint.setAttribute("role", "listitem");
gestureHint.setAttribute("aria-live", "polite");

for (let index = 0; index < lineCount; index += 1) {
    const phrases = shuffle([
        ...createUniquePhrases(
            () => choose([...positiveAdjectives, ...positiveAppearanceAdjectives]),
            phrasesPerType
        ),
        ...createUniquePhrases(() => choose(negativeAdjectives), phrasesPerType),
        ...createUniquePhrases(createPositiveDescription, phrasesPerType),
        ...createUniquePhrases(() => choose(negativeDescriptions), phrasesPerType)
    ]);
    const row = document.createElement("div");
    row.className = `marquee-row${index % 2 ? " marquee-row--reverse" : ""}`;
    row.setAttribute("role", "listitem");
    row.setAttribute("aria-label", phrases.join("；"));
    row.style.setProperty("--line-color", lineColors[index]);
    row.style.setProperty("--line-weight", index % 3 === 0 ? "900" : "700");

    const track = document.createElement("div");
    track.className = "marquee-track";
    track.setAttribute("aria-hidden", "true");
    track.append(createSegment(phrases, false), createSegment(phrases, true));
    row.append(track);
    rowFragment.append(row);

    if (hasHandCamera && index + 1 === Math.ceil(lineCount / 2)) {
        rowFragment.append(gestureHint);
    }

    requestAnimationFrame(() => {
        const segmentWidth = track.firstElementChild.getBoundingClientRect().width;
        const speed = 65 + Math.random() * 25;
        const duration = Math.max(14, segmentWidth / speed);
        row.style.setProperty("--line-duration", `${duration.toFixed(1)}s`);
    });
}

adjectiveField.textContent = "";
adjectiveField.appendChild(rowFragment);
updateResponsiveLineSizes();
requestAnimationFrame(updateResponsiveLineSizes);

if (hasHandCamera) {
    window.setTimeout(() => {
        gestureHint.textContent = "--- 比出OK手勢不動以繼續 ---";
        gestureHint.classList.add("is-visible");
    }, 5000);
}

let resizeTimer = 0;
function updateResponsiveLayout() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
        updateResponsiveLineSizes();
        adjectiveField.querySelectorAll(".marquee-row").forEach((row) => {
            const track = row.querySelector(".marquee-track");
            const segment = track ? track.firstElementChild : null;
            if (!(segment instanceof HTMLElement)) {
                return;
            }
            const segmentWidth = segment.getBoundingClientRect().width;
            const speed = 65 + Math.random() * 25;
            const duration = Math.max(14, segmentWidth / speed);
            row.style.setProperty("--line-duration", `${duration.toFixed(1)}s`);
        });
    }, 100);
}

window.addEventListener("resize", updateResponsiveLayout);
if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", updateResponsiveLayout);
}

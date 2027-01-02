/* ============================================================
 * lineage.js —— 帝王世系图引擎模块（跨王朝壳页面共享）
 *
 * 壳页面只需：
 *   1. <link> han.css 与 lineage.css
 *   2. <main id="main-content" tabindex="0"> 内放画板骨架 markup
 *      （.board-frame / .bankou(svg×2 + .bt×2 + .sp) / #heading(h1+p) /
 *        svg#lines，可从 ming_lineage.html 原样复制）+ <footer>
 *   3. <script type="text/plain" id="lineage-data"> 数据块 </script>
 *   4. <script src="assets/lineage/lineage.js"></script>
 *
 * 数据块 v5 格式：
 *   缩进（Tab 或 2 空格）= 下一辈
 *   每行：名字|称号|母亲|即位年|在位年   （后诸段均可留空或整段省略，
 *     只有名字一行亦合法；各栏空位自动向内递补）
 *     称号栏＝纯称号（通体朱书），多称号空格接写、余节为次run分槽；
 *     年号＝独立段「年號 正統 天順」（简繁均认、位置无关、一行至多一个），
 *     显示拼接于称号后为朱色次run——旧式称号后空格接写年号已废；
 *     位次（前缀＋第N位＋位次用字）与排行「皇長子」两栏自动生成、无需书写；
 *     年份/时长书于行尾，君主与藩王记即位年/在位年，奉祀、宗理记起年/任期，
 *     年与年数各自可单书不必成对（|1617 只即位年、|9月 只在位年）：
 *     行尾裸数逐字段归类——负数或 ≥100＝即位年（纪年皆三位以上、负号
 *     自明公元前），<100 裸数或缀 月/天 ＝在位年（无在位及百载者）；
 *     即位栏串有年诸段（每段自足「前＋数＋年」、段间「与」接）结名单结词
 *     （@throne 内嵌括号对「前缀[首位,后续]:」定之，如 明朝[開國,即位]:、
 *     趙藩[受封,襲封]:；结词书繁照显；漏书兜底「開國/即位」并告警），
 *     在位栏合有年数诸段平写；两栏各按有无独立生成、缺栏递补贴位；
 *     在位年得带单位缀（月/天，缺省即年，如 |1月、|60天）：年月并月
 *     （1年=12月）、天自为计——天不升格为月，大单位在场时天径弃；
 *     纯年显年、满一年显年（弃月弃天）、满一月显月（弃天）、纯天显天，
 *     数皆平写。「未逾年」表示已在位不足一年、时长未详，如 |1503|未逾年。
 *     有此标记时按段列出时长。「未蒞」表示未莅任，两者不可并书。
 *     排行栏得附序齒：行内独立段「序齒N」（N 阿拉伯数字，简繁均认；
 *     位置无关——习惯收行尾，年段之后亦合法；一行至多一个），解析时
 *     先摘（不占字段位、不误触年段归类告警），显示为排行后空一字接排
 *     「序齒N子」（序數同齿序用字：1 長、2 次、三起平数；同墨黑）；
 *     不写即无（殤夭未序齒者省）；无父（树根）而手书序齒者亦立栏
 *     径发——自动齿序须有父，手书序齒不须（2026-10-24 用户定谳特判）
 *     排行栏得缀無嗣：行内独立段「無嗣」（简繁均认；位置无关、一行至多
 *     一个，解析先摘同上），显示为排行（有序齒则序齒）后空一字接排
 *     「無嗣」（显示统一繁体；同墨黑、同随栏加粗）；無嗣而有后则告警
 *   名字/称号诸栏得书 IDS 组字描述序列（Unicode 表意文字描述符）代无字形
 *   之组字：如「朱慈⿱艹𪸔」，⿱艹𪸔 合为一字（艹上𪸔下）。十二符全收
 *   （⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻＝左右/上下/三合/全围/半包/叠压），得嵌套；
 *   引擎运行时合成 SVG 字形显示（常字部件走站内字体链活字、两库俱缺部件
 *   复用 rare-ink 墨图），描述序列真文本透明留 DOM——可搜可复制。寻人
 *   姓名检索「原串＋削符」并检（削 IDS 符比对：
 *   粘全串、搜部件皆中；跳部件之别名如「朱慈𪸔」须自书 @alias 条）。
 *   输入框回显原串（描述符霞鹜子集承显实形，同罕字回显已知边界）；
 *   坏序列（描述符后组件不足）告警后按普通字降级
 *   # 开头为说明行；@key=value 为页面设置：
 *     @title    卷端大题（如：大明帝系）
 *     @subtitle 卷端副题（可空）
 *     @juan     书口刻书题（默认 @title + 「卷一」）
 *     @leaf     书口叶码（默认「一」）
 *     @seal     右栏卷次下方印图径（省略即无，尺寸由 --title-seal-size 控制）
 *     @throne   君位传承有序名单（一行一名单、可多行，按书写序；带序号键
 *             @throneN＝检索排序 N 级——@throne 为 1 级（帝王）、@throne2
 *             为 2 级（藩王）、@throne3 为 3 级（郡王），越号照号认；同号
 *             多行＝同级按书写序；坏号告警后按 1 级视、不弃行；一人挂多
 *             名单取最小号，不属任何名单者（宗室）＝最大级＋1 垫底），
 *             条目为本谱永久 ID，按传位顺序列出，复辟者照录。
 *             值可带「前缀[首位,后续]:」——前缀（如 明朝: / 晉國:）用作
 *             位次前缀，括号对＝该名单首条/后续条即位栏结词（如
 *             明朝[開國,即位]:、趙藩[受封,襲封]:；书繁照显，漏书
 *             兜底 開國/即位并告警），
 *             位次按各名单独立编序（复辟重入不占号）；一人挂多名单：同级
 *             后书覆盖前书、跨级高级（键号小）压低级，败者仍占该名单号位
 *             （2026-10-22 用户定谳——显示取覆盖胜者，号取名单实位）；
 *             前缀含「藩」（如 趙藩:、鄭藩新平:）＝藩王传承名单：成员不
 *             加粗、其子排行不冠皇字，位次＝「@prince-prefix 值＋第N位＋
 *             藩名王」（藩名＝藩后诸字、无则藩前：明朝第一位趙王、
 *             明朝第一位新平王），浮层照进（@focus-skip=藩前缀 可剔）；
 *             藩设计仅限明壳（2026-10-14 用户定谳，勿扩他朝）
 *     @rank-word  位次用字（缺省「皇帝」）；值非「皇帝」时排行不冠皇字，
 *             先秦壳可改 國君（位次即「晉國第一位國君」）
 *     @prince-prefix  藩位次展示前缀（可省，省则用书写前缀「趙藩」）：
 *             明壳书 明朝 → 藩位次显「明朝第一位趙王」
 *
 * 图渲染数据块全部人物；名单成员（君）诸栏加粗（君主至七栏）、位次带前缀编号；
 * 连线仅父子血缘墨线（梳式正交），帝位传承不画线。
 * 本模块负责：墨洇滤镜 defs 注入、版框/书口/题识骨架搭建、
 * 字体逐字回落、竖排树布局、父子墨线、悬浮传位层、开卷主干居中。
 * @focus-skip=名单,…  该名单不入悬浮传位层
 * @throne-link=名单A>名单B,…  A 名单末位→B 名单首位，位次编序不变。
 *             以上名单可用唯一前缀，重名须写「前缀@首位永久ID」。
 * @alias=永久ID>别名1,别名2  别名条（可多行）：别名只入检索不渲染——
 *             寻人即中（名次并入名字级：全同=0、子串=1），定位后只回写永久 ID。
 * @gen-first=永久ID  代数编号锚（2026-10-20 用户定谳）：该人所在辈＝
 *             第一代，其上诸辈不占代数（代标带整带留空白，候选小笺代数行
 *             同略）；无此行或匹配失败＝根为第一代（旧态，清/晋壳不受扰）。
 *             无人物 ID 或年份深链时以该人居中。匹配规则同 @alias，多行书之后行覆盖前行
 * @fief=藩名|首封人物ID|显示串  藩信息行（2026-10-22 用户定谳；藩
 *             设计仅限明壳——数据驱动，无此行之路整条不建，清/晋/模板不扰）：
 *             版框内树上之一行（卷首行）常驻单行、左端对齐——悬浮/钉住/
 *             检索定位到该藩之人即显显示串，无藩信息则空行（行高恒占零跳动）。
 *             藩属＝锚（首封藩王）支头＋其下全体男系后裔（含郡王子支与
 *             名单外宗室），嵌套锚最近支头优先；标记至一级帝系名单（@throne）
 *             成员则止于其身不下传——藩入帝统藩身份终（2026-11-01 用户定谳，
 *             興藩→世宗例；后代之自有新藩锚深另行起头照显）；显示串照显径用不解析语义、
 *             内禁竖线，以藩名开头则藩名析出墨重首段；锚匹配同 @alias 规；
 *             同名藩按始封人物 ID 区分。上栏固定，不随谱面滚动和缩放。
 * ============================================================ */
"use strict";

/* 在首次 await 前记下脚本位置。两个墨图文件有各自的资源版本。 */
const ENGINE_SRC = document.currentScript?.src || new URL("assets/lineage/lineage.js", document.baseURI).href;

(async function () {

/* 解析谱文时并行加载全谱用字，包含收起的支系。首排前等待字体，
   检索框专用字仍按输入内容加载。 */
const dataText = document.getElementById("lineage-data").textContent;
const fontText = [...new Set(dataText + document.title +
  " 帝王世系卷〇一二三四五六七八九十百第代位皇長次子序齒無嗣前年月天与開國即在未蒞逾尋全−＋")].join("");
const fontReady = document.fonts ? Promise.allSettled([
  document.fonts.load('64px "文悦古体仿宋2"', fontText),
  document.fonts.load('64px "LXGW WenKai Fallback"', fontText)
]) : Promise.resolve([]);

/* ---------- 合成加粗探测：部分移动端引擎（典型：iOS WebKit）对无 Bold 面
   之网字体不做合成加粗（font-weight:700 渲染与 400 全同），君主行/大题/
   代标诸 700 处加粗尽失（用户真机报「皇帝加粗无法感知」）。引擎系谱不可
   恃——Windows 版 WebKit 仿形实测有合成——故以 canvas 行为探针定谳：
   文悦上已显式预载，以 400/700 两度渲染「帝」比 alpha 指纹：全同＝无合成，
   html 挂 .nosyn，css 将七处 700 改 400＋描边仿粗（袭 .bb 既有校准常量
   .05em，观感与 Chromium 合成加粗齐平）；有合成之引擎（Chromium 系桌面
   与安卓）不挂类，桌面观感像素不动。文悦缺席（离线回落）则不判——
   挂类与否皆改现状，宁守旧观。探针先于建板，类名早挂无后闪。 */
function checkSyntheticBold() {
  try {
    if (!document.fonts?.check('64px "文悦古体仿宋2"', "帝")) return;
    const sbCv = document.createElement("canvas");
    sbCv.width = sbCv.height = 96;
    const sbCtx = sbCv.getContext("2d", { willReadFrequently: true });
    const sbShot = function (w) {
      sbCtx.clearRect(0, 0, 96, 96);
      sbCtx.font = w + ' 64px "文悦古体仿宋2", serif';
      sbCtx.textAlign = "center"; sbCtx.textBaseline = "middle";
      sbCtx.fillStyle = "#000";
      sbCtx.fillText("帝", 48, 48);
      return sbCtx.getImageData(0, 0, 96, 96).data;
    };
    const sbA = sbShot(400), sbB = sbShot(700);
    let sbDiff = 0;
    for (let i = 3; i < sbA.length; i += 4) if (sbA[i] !== sbB[i]) sbDiff++;
    if (sbDiff < 24) document.documentElement.classList.add("nosyn");
  } catch (e) { /* 探针失败守现状：不挂类 */ }
}

/* ---------- 墨洇滤镜 defs 注入（版框/鱼尾用；文字与连线不洇） ---------- */
// 版线和回纹共用浓淡、飞白两层墨色。短笔画的纹理间距随之缩小。
const inkTexture = (source, tone, grain) => `
    <feTurbulence type="fractalNoise" baseFrequency="${tone}" numOctaves="2" seed="21" result="tone"/>
    <feColorMatrix in="tone" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.8 0 0 0 0.62" result="mA"/>
    <feTurbulence type="fractalNoise" baseFrequency="${grain}" numOctaves="2" seed="33" result="grain"/>
    <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.3 0 0 0 0.35" result="gA"/>
    <feComposite in="mA" in2="gA" operator="arithmetic" k1="1" k2="0" k3="0" k4="0" result="mask"/>
    <feComposite in="${source}" in2="mask" operator="in"/>`;
document.body.insertAdjacentHTML("afterbegin", `
<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
  <defs>
    <!-- 沿各段笔势用平滑曲线控制起伏，保留回纹的折角和内隙。 -->
    <g id="lineage-fret" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">
      <path d="M44 7.5 C37 6.8 31 8.1 24 7.5 S13 7.9 7.5 7.5
               C7 14 8.2 20 7.5 27 S7.9 38 7.5 44" stroke-width="1.35"/>
      <path d="M44 12 C38 12.6 31 11.4 24 12 Q23.5 18 24 25 Q31 25.5 38 25
               Q38.4 21 38 17 Q34 16.7 30 17 L30.1 21 L34 20.9
               M12 44 C11.5 38 12.7 31 12 24 Q18 23.6 25 24 Q25.5 31 25 38
               Q21 38.3 17 38 Q16.6 34 17 30 L21 30.1 L20.9 34" stroke-width="1.7"/>
      <path d="M12 19 Q11.7 15.5 12 12 Q15.5 12.3 19 12 M16 20 Q18.3 18.2 20 16" stroke-width="1.45"/>
      <path d="M30 34 Q32.3 32.3 34 30 Q35.7 32.2 38 34 Q35.7 35.8 34 38 Q32 35.6 30 34Z" stroke-width="1.25"/>
    </g>
  </defs>
  <!-- 墨线＝位移溢边 × 浓淡掩模 × 枯笔掩模：低频噪声调透明度成浓淡，
       高频噪声出飞白枯笔，均为透明度渐变模拟（国风水墨笔意） -->
  <filter id="ink-bleed" x="-8%" y="-8%" width="116%" height="116%">
    <feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="3" seed="7" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G" result="disp"/>
    <!-- 只沿笔画方向消除位移的像素阶梯，保留两侧墨缘和后叠的浓淡、飞白。 -->
    <feGaussianBlur in="disp" stdDeviation="6 0" result="stroke"/>
    ${inkTexture("stroke", "0.005 0.007", "0.11")}
  </filter>
  <filter id="ink-fret" x="-10%" y="-10%" width="120%" height="120%">
    ${inkTexture("SourceGraphic", "0.06 0.07", "0.29")}
  </filter>
  <filter id="ink-halo" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.02 0.03" numOctaves="2" seed="11" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="8" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feGaussianBlur in="d" stdDeviation="1.8" result="b"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="2" seed="41" result="tone2"/>
    <feColorMatrix in="tone2" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.9 0 0 0 0.5" result="m2"/>
    <feComposite in="b" in2="m2" operator="in"/>
  </filter>
  <filter id="ink-bleed-sm" x="-15%" y="-15%" width="130%" height="130%">
    <feTurbulence type="fractalNoise" baseFrequency="0.15" numOctaves="2" seed="5" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="2" xChannelSelector="R" yChannelSelector="G" result="disp"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="27" result="tone3"/>
    <feColorMatrix in="tone3" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.9 0 0 0 0.55" result="m3"/>
    <feComposite in="disp" in2="m3" operator="in"/>
  </filter>
</svg>`);

/* ---------- 几何令牌：从 lineage.css 读取，与样式单一事实来源 ---------- */
const cssVars = getComputedStyle(document.documentElement);
const px = function (name) { return parseFloat(cssVars.getPropertyValue(name)); };
const COL_W = px("--lineage-col-w");
const GAP_X = px("--lineage-gap-x");           /* 列间距（通道机器已撤，纯留白） */
const PITCH = COL_W + GAP_X;                   /* 列步长＝一格 + 一间距 */
const GAP_Y = px("--lineage-gap-y");
const PAD_TOP = px("--lineage-off-y");
const NAME_FS = px("--lineage-name-fs");
const ANNO_FS = px("--lineage-anno-fs");
const SIDE_GAP = px("--lineage-side-gap");
/* ---------- 逐字回落判定：主字库文悦古体仿宋2 是否真含某字 ----------
   两级判定：①确定性清单 MAIN_MISSING（文悦未收、登记为空框或需改由霞鹜
   区分字形的字，见 subset-fonts.mjs）
   命中即缺，已加载的 MAIN_COVERED 命中即有。②新字或主字库加载失败才走 canvas 探针
   （数据已改而工具未重跑之页）——源字库 cmap 对缺字也登记，「单字库 vs
   字库链」比对会误判为含字，故比空框指纹；cmap 全未登记的字（如 BMP 外）
   canvas 静默回落，再比回落链指纹补判。探针恃引擎对非字符的 .notdef
   渲染行为，Firefox 类引擎有误判之虞——清单在则不倚之。
   注：2026-10-13 起子集分区，缺字已不入 woff2 子集 cmap（浏览器逐字回落
   只看 cmap，未包裹语境遂天然落霞鹜一级）；本判定仍为板上 .fbc/.ink
   逐字包裹之据——横排几何中和与粗栏描边仿粗，唯包裹可控。 */
const probeCv = document.createElement("canvas");
probeCv.width = probeCv.height = 96;
const probeCtx = probeCv.getContext("2d", { willReadFrequently: true });
const probeCache = new Map();
const MAIN_PROBE_FONT = '64px "文悦古体仿宋2"';   /* 与 lineage.css @font-face 同步 */
const FALLBACK_PROBE_FONT = '64px "LXGW WenKai Fallback", "LXGW WenKai Mono", "LXGW WenKai", "霞鹜文楷等宽", "霞鹜文楷", "Songti SC", "STSong", "SimSun", "宋体", "NSimSun", "SimSun-ExtB", "SimSun-ExtG", serif';   /* 与 .fbc 回落链同源 */
let notdefSig = null;

/* ===== 工具生成区（tools/subset-fonts.mjs 维护，标记之间勿手改）=====
   MAIN_MISSING＝未编入文悦子集、须由其他字库或墨图显示的字符。
   mainHas 命中即判缺，确定性、跨引擎
   一致。RARE_CHARS＝两库俱缺之扩展B/G罕字字表（纯字符集，判懒加载之用）；
   墨图本体已外置 assets/lineage/rare-ink.js（2026-10-15 分册，引擎本体
   自此不带约四百 KB base64）——数据块含罕字才注入，载毕补墨，详见下方
   「罕字墨图懒加载」节。 */
/*==subset-tool:main-missing:start==*/
const MAIN_MISSING = new Set("−≥□⿰⿱⿲〃〄々〆〒〓〘〙〚〛〜〝〞〟〠〡〢〣〤〥〦〧〨〩〪〭〮〯〫〬〰〱〲〳〴〵〶〷〸〹〺〻〼〽〾〿㘧㙂㙉㙊㙐㙞㙡㙥㙫㙺㙾㡑㢘㬙㭎㭏㭕㭤㭦㭶㭿㮧㮫㮮㮯㮵㯆㯠㰂㰋㰒㰕㰘㳁㳋㳎㳚㳛㳻㴋㴦㴫㴵㵂㵑㵩㵰㶄㶇㶏㶟㶠㶧㶮㶷㶼㷑㷒㷫㷬㷲㷷㸅㸋䂵䃕䄉䄔䓅䓎䖏䛲䜃䜣䞢䤡䤩䤪䤭䤷䥏䥝䥩䥰䥸䥺䥽䦃䦦䨟䮔䵺佰侎倛僰僵勗勲厡唫喿噐圪圳圿坅坋坒坔坖坮坺坻坾垆垌垍垐垕垗垙垝垬垶垸垹垾垿埅埈埌埔埘埙埛埝埢埥埨埩埫埯埻堀堁堄堈堉堋堛堢堣堩堭堺堼堾塈塎塐塒塙塛塣塤塨塼塽墇墋墌墐墒墠墡墣墤墥墦墧墫墭墰墱墲墷墽墿壂壃壄壆壉壐壚壛壡壮妞尙崆巃彞彦恊恒恵悊愨愼慭憖旉旼昐晀晥晳暐暚暦曕曣朐朾杊杋杙杚杫杬杶枍枎枔枞枟枬枱枻柀柃柊柌柎柣栃栐栭栮栶栺桄桍桪桱桸桻梀梈梠梮梸梿棅棆棌棎棓棡棪棷棿椇椈椐椔椤椫椮椲楀楃楅楌楎楑楒楙楤楧楩楪楬楱楺榉榐榑榗榘榰榳槆槏槚槠槢槤槮槾樀樅樈樉樌樒樔樘樢樤樬樳樻樿橏橒橓橔橚橞橦橪檈檊檍檑檖檗檙檟檡檥檭檽櫍櫏櫑櫧櫭櫸欆欏欓欘毣氵汌汥汧沄沋沘沶沺泔泘泩泭泴泶泸泿洀洅洐洔洚洟洢洤洦洹浈浤浰浱浵涞涠涪涻淍淐淓淔淕淠淥淰淲淴淶渌渑渫渮渲渳渶渻渼渿湁湉湌湒湞湡湢湩湳湷湸溆溑溒溙溡溰溸滏滮滰滵滽漈漎漖漜漝漨漴漵漶漽潀潍潏潚潩潪潵潾潿澋澏澐澓澠澢澩澬澯澲澻濍濰瀘瀣瀳瀴瀷瀺瀼灂灆灮灴炆炈炌炔炖炟炠炡炢炣炥炪炲炵烃烇烐烒烓烔烚烨烮烰烱烴烶烷烺烼烿焀焃焆焊焌焝焞焟焮焯焴焵煁煃煋煐煗煘煡煫煴煹熂熃熅熍熑熛熜熞熠熤熥熧熩熲熺熻熼熽熿燀燁燆燇燌燖燝燤燨燫燱燽燿爀爁爃爋爌爔爖爚爞爥爦爧獳玟珔珵珹琭琼瑆瑍瑝瑢瑸璂璔璘璸瓌皐皙瞌碒碽祄祎祹禌禐禑禕禛禜禟禵禶竒緂羙胄艹荘菬蓥蕹虮蟣衎訏訢訸詝詥誴諲謶譓譞賔賛郃釤釴釾鈏鈜鈝鈠鈦鈫鈮鈱鈵鉁鉃鉉鉐鉘鉣鉯鉷鉹鉻鉾銑銕銪鋃鋉鋋鋎鋐鋑鋖鋗鋙鋞鋠鋡鋥鋮鋷鋹鋺鋿錋錑錝錡錤錥錧錪鍈鍉鍑鍗鍠鍢鍱鍴鍺鎀鎋鎏鎕鎘鎙鎡鎣鎦鏉鏊鏋鏐鏓鏕鏛鏜鏳鏴鏵鏶鏸鏺鏼鐄鐅鐆鐇鐎鐔鐖鐪鐭鐯鐳鐻鑅鑇鑜钐钛铉铌铕铖铣铧铬铻锃锒锗锜锧锳锽镃镉镏镕镗镠镡镭镮颎颙馞駯騋髙魵鯈鰾鱓鱔鱬鳔鳝黡黶鼒＂＃＄％＆＇＊＋－０１２３４５６７８９＜＝＞＠ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ＾＿｀ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ｛｝～𡉺𡊎𡊿𡋕𡋗𡋺𡌚𡌦𡍌𡍨𡎻𡏦𡐤𡐾𡑆𡑡𡑭𡒊𡔇𡵰𡿂𢏅𢒊𢣴𣏌𣐕𣐙𣐬𣑁𣑚𣒞𣒻𣕃𣗋𣘖𣚁𣚅𣛮𣜬𣟐𣡵𣫑𣲶𣲸𣴅𣴖𣵡𣵧𣵷𣵽𣶏𣶗𣸅𣹟𣹩𣹲𣽡𣽤𣿈𣿖𤀰𤂾𤆃𤆝𤇅𤇥𤇻𤈑𤈪𤉷𤉹𤊟𤊹𤊻𤋗𤋜𤋦𤌁𤌄𤌍𤎅𤎯𤎱𤎲𤏴𤐀𤐨𤑐𤑡𤬪𥄳𥫄𦓒𦰫𦼈𦽐𧣨𧯼𧴲𧽧𨗄𨥂𨥌𨦯𨧆𨧒𨧨𨧴𨨣𨨫𨨰𨩯𨩱𨫼𨬂𨬐𨭖𨮅𨯵𨰎𨰜𨰝𨱑𨱓𨱖𨶲𨼪𩀄𩆤𩒪𪒯𪤏𪨧𪲧𪲨𪳁𪷅𪸔𫍯𫍽𫓶𫓹𫔂𫔍𫞚𫟹𫭢𫮃𬃉𬃊𬉺𬊈𬊤𬋞𬣞𬤝𬫷𬬩𬬮𬭎𭏬𭫪𭳬𭵬𭵵𮢅𰉠𰉬𰉸𰉾𰊊𰊖𰊠𰊯𰋁𰋅𰍠𰗤𰘌𰘱𰛭𰜍𰜰𰜴𰝎𰝙𰝠𰝢𰝿𰞓𰞬𰞾𰟎𰟖𰟙𰟭𰦑𰪥𰯙𰷰𰼡𰼧𰼪𰼫𰼬𰼱𰼲𰽃𰽅𰽒𱮪");
/*==subset-tool:main-missing:end==*/
/*==subset-tool:main-covered:start==*/
const MAIN_COVERED = new Set(" !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~·×—…　、。〇〈〉《》「」『』【】〔〕〖〗一丁七万三上下不与丑世丘丙东两严並个中丰临丹为主丽久义之乌乐乙九乡书乳乾二于云五亡交亥亦亨京亭亮亲亶人什仁仅仇今介仍仑仓仕仟代令以仪仲价任份仿企伊伍休会传伦伯伸位住佐佑佔何余作佟佳佶侁來例侍侖依侧侨侯俊保俞信俩修俱倉個倪倫倬偉偕停健偪側傀傅傑傳僅僑僖儀億儒儼儿允元充兆先光克兒兕兖兗內全兩八公六兰共关兴其典兼冀内冈再写军农冠冯冲决况净准凉减凝凤凱出击凿刁分刘刚初別利别到刻則前剛副劉功加努励劻勉勋勒動務勛勝勤勳勵勿包化北匡区區十千升午华卓協单南博占卢卫卯印即卷历厉厚原厥厲县叁參友双发叔取受叙叢口古句只可台叶号司各合吉同名后向吕君启吳吴吾呂周命和咎咸哀哈哥哲唐唤商啓啟善喚喜單嗣嘉器嚴四回因固国图圉國圖圣在圭场圻址均坊块坚坛坞坤坦坪坰垄型垠垢垣垧垲城埏域埭埴埵執培基堂堅堆堙堠堡堤堦堪堯堰場堵塊塍塏塔塗塘塞塢填塵塾墀境墉墝增墟墨墩墺壇壎壑壔壕壜壟壤士壬壯壹壽复夏夔多大天太夫夭夷奇奉奎奕奚奠奭女好如妃始姐姑姓姚姜姞姬威娜婉婴嫔嫡嬪嬰嬴子孔字存孙孚孜孝孟季孫學宁宇守安宋完宏宗宙定宛宜宝审宣室宪宫宮家宸容宾寅密富寖寘察實寧審寫寬寵寶对寻寿封将將尉尊尋對小少尔尘尚尤尧就尹层居展層履屬屯山岐岗岡岫岭岳岷峒峡峯峰峻峽崇崑崔崗崙崧嵇嶺嶽川州左巨巩己已巳巴市布师希帝帥带師帶常干平年幹幼幽广庄庆序庐库应店庚府废度庫庶康庸廉廓廢廣廬延廷建开弃式弘张弥張弼彌归当录彝形彥彪彬彭彰後徐徒得從復循徵德徽心必忌志忠忻怀思怡性恂恆恢恩恪恬恭恺悅悌悫悬悯悼惇惟惠愉愍意愛感愷愿慈慎慕慥慧慶憫憲應懋懌懷懸懽懿戈戊戌戎成或戚戴戾手才扎扬扶承抚抡拉拜拱拾持挂按振捌换据捷掄授排掖掛接揚換搢撝撫擊操據擴支收改故效敏敘敞敦敬数整敷數文斌斐斯新方於施旌族无日旧早旭时旺旻昀昂昆昌明易昞春昭是昱昼显時晉晋晖晝晟景暉暖暢暨曄曆曦曲書曹曼曾替會月有服朗望朝期木未末本札朱朴机朽权杉李杏材杜杞来杨杭杯杰東杲松极构枋林枘果枝枢枣枥枨枳枵架枸柄柏某柒染柔柘柙柜柞查柯柱柳柽栀标栈栉栋栏树校栩栲根栻格栾桂桃桎桐桓桢档桥桦桧桴梁梅梓梔梗梧梱检棄棍棖棗棟棣棧棨棱椀椅植椟椿楊楔楖楗楚楝楠楣楨楫楮極楶楷楸楹概榆榇榔榕榛榦榨榮榴構槟槻槿樂樊標樞樟模樸樹樺樽橋橘橙機橺檀檄檉檔檜檝檠檢檯檳櫃櫛櫝櫪櫬欄權欒次欢欣欽止正此武歲歷歸死殇殤段殷毅母每毓毕毖毗毘毛氏民水永求汉汛汝江汤汪汭汰汲汴汶決汾沁沂沃沅沈沍沒沔沖沙沛沟没沣沥沧沩沪河治沽況泉泌泓法泗泙泛泠波泥注泫泰泳泻泽泾洁洌洎洛洞津洧洪洮洲洵洸洽派流浍济浏浑浙浚浣浦浩浮海涂涇涌涘涛涟润涵涼淀淄淅淇淋淑淖淦淨淮淯深淳淵混添清渊渍渖渚減渡渣渤渥温渭渰游渾湄湍湑湖湘湜湧湯溈源準溝溢溥溪溫溯溱溶滃滄滋滎滕滨滬演漕漢漣漦漬漳潁潔潘潙潛潜潞潟潢潤潭潮潼澂澄澈澍澜澣澤澧澮澱激濂濟濠濡濤濬濯濱瀉瀋瀏瀚瀛瀝瀾灃灌火灰灵灿炅炎炜炤炫炬炯炱炳点為炼炽烁烈烊烏烙烛烜烝烟焕焜無焦焭然煇煉煊煌煒煖煙煜煥煦照煽熄熇熙熹熾燃燉燔燕燠燦燧燭燮爍爝爟爰爱爲爵父爾牛特狐独献猷獨獲獻玄玉王玖玛环现玺珂珍珠理琉琏琚琛琨琪琮琰琳瑚瑛瑞瑩瑪璇璉璋璐璜璟璣璧環璽璿瓊瓜瓯甄甌甘生用田由甲申画界留畢略畫異當疇疑疾癸登發百皆皇皋盈益监盛盟監盧盱直相盾省看眙真眷睚睢督睦睿瞻瞿知矩石硕碩確磐示礼礽社祀祁祉祐祕祖祚祜神祥祯祺祿禄禅禋禎福禔禝禧禨禩禪禮禹秀秉秘秦秩称移程稜稱稽穀穆積穎空窦竇立竖章端笔符第筆筠简箴節範篤篪簡籍类粗系紀約紅納純素索紫紱紳紹組絡統綏經綠綬維綱綴綽綿緒線緡緯縉縝縣縮總績繁繆繼續纪纬纯纲纳线绂组绍络统绥继绪续绵绶缀缗缩缪缺罗罪置羅羊美義羹翁翊習翔翟翰翼耀老考者耳耿聊聖聞聪聰聿肃肅肆肇肯胙胜胡胤能腊膺臀臊臘臨自至致臺臼舆與興舉舊舍舒舞良色节芙芝花芳苏苗若英茂范茆荆荊荒荡荣荥莅莊莱获莹莽華萊萋萤萧萬葉著葛董蒋蒙蒞蓉蓟蔚蔡蔣蕃蕩蕭蕲薊薛薦藍藏藝藩蘄蘇蘊蘭虎虔處虚虛虞號虱蜀蝨融螢血行衍術衔衛衡衢表衮衷袁袞袭裏裔裕裸褒褚襄襲西要覃見規視親覲覺觀见观视觉言計訓記訪許註詢詭詮認誠誨誼談請諏諟諧諫諮諴諸謀謂謐謙謝謨謹識譜議譽讓计认让记许诚诡诸谈谊谋谢谦谨谷谿豎豐豪豫貝貞負貢貳貴費貽賀賁資賈賓賕賞賢賦質賴賽贊贐贝贞负贤质贰贵费贺贾赆赇赖赛赤赫赵起超越趙路跳躋車軍軼載輔輝輩輯輿轉车转载辅辈辉辛辟辰農辽达过进连迪述迴退适选逊通速造逢連進逵逾遂遇遊運過道達遜遠適遵選遼邃還邑邓邠那邦邱邵邹郁郄郑郕郜郡郢郤郧部郭郯都郾鄂鄉鄒鄖鄢鄧鄭鄱酉酒醇采释釋里重野金釗釘針鈁鈉鈐鈔鈕鈞鈴鈺鉅鉗鉞鉦鉴銀銅銓銖銘銜銮銲銳鋆鋌鋏錄錙錚錠錢錦錫錬錯鍊鍍鍔鍛鍰鍲鍵鍼鍾鎈鎔鎧鎬鎮鎰鏃鏘鏞鏟鏡鏢鏤鐘鐵鐶鐸鑄鑊鑌鑑鑕鑛鑠鑣鑲鑾鑿针钉钊钜钞钟钠钤钦钧钫钮钰钱钲钳钺铁铃铄铎铗铜铠铢铤铨铭铮铲银铸锐错锡锦锭键锱锵锷锺锻锾镀镂镇镐镒镔镖镛镜镞镬镳镶長长門開閔閩閬閻闊關闡闢门闵闻闽阆阎阜阮阳阴阿陆陈降陕陝陞除陰陳陵陶陸陽隆隐隗隱隲雄雅雍雒雙雞雲零需霍霖霽靈青靖静靛靜非靳鞏韋韓韜韦韩韬音韶頃項順須頌頎頒頤題額顏顒顓類顥顧顯顷项顺须顾颀颍颐题颜额養餘館饒饶馀馆馬馮駐騭驕驩驪马驻骄骊體高魏魯鮑鲁鲍鳳鸡鹹麒麗麟黃黄黎黑點黼鼎鼐鼓齊齐齒齡齿龍龙！（），．／：；？［＼］｜");
/*==subset-tool:main-covered:end==*/
/*==subset-tool:rare-chars:start==*/
const RARE_CHARS = new Set("〚〛〪〭〮〯〫〬〱〲𡉺𡊎𡊿𡋕𡋗𡋺𡌚𡌦𡍨𡎻𡏦𡐤𡐾𡑆𡑡𡑭𡒊𡔇𡵰𡿂𢏅𢒊𢣴𣐙𣐬𣑁𣑚𣒞𣒻𣕃𣘖𣚁𣚅𣜬𣟐𣡵𣫑𣲶𣲸𣴅𣴖𣵡𣵧𣵷𣵽𣶏𣶗𣸅𣹟𣹩𣹲𣽡𣽤𣿈𣿖𤀰𤂾𤆃𤆝𤇅𤇥𤇻𤈑𤈪𤉷𤉹𤊟𤊹𤊻𤋗𤋜𤋦𤌁𤌄𤎅𤎯𤎱𤎲𤏴𤐀𤐨𤑐𤑡𤬪𥄳𥫄𦓒𦰫𦼈𦽐𧣨𧯼𧴲𧽧𨗄𨥂𨥌𨦯𨧆𨧒𨧨𨧴𨨣𨨫𨨰𨩯𨩱𨫼𨬂𨬐𨭖𨮅𨯵𨰎𨰜𨰝𨱖𨶲𨼪𩀄𩆤𩒪𪒯𪤏𪲧𪲨𪳁𪷅𪸔𬃉𬉺𬋞𬫷𭏬𭫪𭳬𭵬𭵵𮢅𰉠𰉬𰉸𰉾𰊊𰊖𰊠𰊯𰋁𰋅𰍠𰗤𰘌𰘱𰛭𰜍𰜰𰜴𰝎𰝙𰝠𰝢𰝿𰞓𰞬𰞾𰟎𰟖𰟙𰟭𰦑𰪥𰯙𰷰𰼡𰼧𰼪𰼫𰼬𰼱𰼲𰽃𰽅𰽒𱮪");
/*==subset-tool:rare-chars:end==*/

/* ---------- 罕字墨图懒加载（2026-10-15 外置分册） ----------
   墨图独立为同目录 rare-ink.js，搜索专用粗体另存 rare-ink-bold.js
   （tools/subset-fonts.mjs 同轮生成，挂 window.__RARE_INK__ 和 __RARE_INK_BOLD__）。
   数据块含 RARE_CHARS
   字才注入（扫描在填充骨架处）——无罕字之壳零请求；在途/加载失败
   期间罕字由 setWrapped/emitInkText 以 .fbc 挂真文本暂代（系统
   SimSun-ExtB/G 链承显：可见、不豆腐、不隐身），载毕 fillPendingInk
   按名补墨。竖排字格尺寸不随字源改变，换图无需重排或移动朱点。
   加载失败（离线/镜像缺册）优雅降级，
   字仍留系统级兜底实形。 */
let RARE_INK = {};
let rareLoaded = false, rareFailed = false, rareAsked = false;
const pendingInk = [];   /* 待补墨之 span（包裹时记名，填毕清零） */
const fillPendingInk = function () {
  if (!pendingInk.length) return;
  for (const sp of pendingInk) {
    if (!sp.isConnected) continue;               /* 小笺重建等已离场之盒：跳过 */
    if (sp.dataset.idsSeq !== undefined) {       /* IDS 组字盒：重建内芯即补墨
                                                    （1em 定方几何不变，无需重校） */
      const u = idsParse(sp.dataset.idsSeq)[0];
      const sv = u && u.op && sp.querySelector("svg");
      if (sv) sv.innerHTML = idsMarkup(u, sp.dataset.inkB === "1");
      continue;
    }
    const url = rareUrl(sp.dataset.inkCh, sp.dataset.inkB === "1");
    if (!url) continue;
    sp.style.backgroundImage = "url(" + url + ")";
    sp.classList.remove("fbc");
    sp.classList.add("ink");
  }
  pendingInk.length = 0;
};
const loadRareInk = function () {
  if (rareAsked) return;
  rareAsked = true;
  const sc = document.createElement("script");
  sc.fetchPriority = "low";
  sc.src = new URL("rare-ink.js?v=20270101f", ENGINE_SRC).href;
  sc.onload = function () {
    RARE_INK = window.__RARE_INK__ || {};
    rareLoaded = true;
    fillPendingInk();
    loadBoldInk();
  };
  sc.onerror = function () {
    rareFailed = true;
    console.warn("[lineage] 罕字墨图分册（rare-ink.js）加载失败：罕字留字体链回落");
    loadBoldInk();
  };
  document.head.appendChild(sc);
};

/* 搜索候选确需附加粗体时才请求。年深链可能早于正体加载，等君主粗体
   到齐再判。补字保留原有按钮、键盘焦点和滚动位置，收起的小笺也能更新。 */
let boldAsked = false;
function needsBoldInk(n) {
  for (const ch of n.name) {
    if (RARE_CHARS.has(ch) && !RARE_INK[ch.codePointAt(0).toString(16) + "b"]) return true;
  }
  return false;
}
function loadBoldInk() {
  if (boldAsked || (!rareLoaded && !rareFailed) || list.hidden) return;
  if (!hits.slice(0, RENDER_CAP).some(needsBoldInk)) return;
  boldAsked = true;
  const sc = document.createElement("script");
  sc.src = new URL("rare-ink-bold.js?v=20270101f", ENGINE_SRC).href;
  sc.onload = function () {
    list.querySelectorAll("button > b").forEach(function (label, index) {
      const n = hits[index];
      if (!n || !needsBoldInk(n)) return;
      label.replaceChildren();
      emitInkText(label, n.name, true);
    });
  };
  sc.onerror = function () {
    console.warn("[lineage] 罕字粗体未加载，寻人小笺沿用正体");
  };
  document.head.appendChild(sc);
}

function probeSig(ch, font) {
  probeCtx.clearRect(0, 0, 96, 96);
  probeCtx.font = font;
  probeCtx.textAlign = "center";
  probeCtx.textBaseline = "middle";
  probeCtx.fillText(ch, 48, 48);
  return probeCtx.getImageData(0, 0, 96, 96).data;
}

function mainHas(ch) {
  if (MAIN_MISSING.has(ch)) return false;   /* 工具实测清单：确定性优先，免探针 */
  if (mainLoaded && MAIN_COVERED.has(ch)) return true;
  if (probeCache.has(ch)) return probeCache.get(ch);
  if (!notdefSig) notdefSig = probeSig(String.fromCharCode(0xFFFF), MAIN_PROBE_FONT);
  const s = probeSig(ch, MAIN_PROBE_FONT);
  let has = false;
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== notdefSig[i]) { has = true; break; }
  }
  /* 主字库 cmap 全未登记的字（如 BMP 外扩展 G）：canvas 会静默回落系统字体，
     空框指纹测不出——再与回落链指纹比对：两指纹逐像素同＝主字库未出力，判缺 */
  if (has) {
    const f = probeSig(ch, FALLBACK_PROBE_FONT);
    let same = true;
    for (let i = 0; i < s.length; i++) { if (s[i] !== f[i]) { same = false; break; } }
    if (same) has = false;
  }
  probeCache.set(ch, has);
  return has;
}

/* 合成加粗坏字清单：主字库「氏」轮廓绕向有误，Chromium 的合成加粗
   （font-weight:700，DOM 走轮廓描边）使填充相消、只剩空心描边，观感如
   异色；400 权重与 canvas 多重击打加粗均不复现，探针不可测，故按字 curated
   ——加粗栏（.imp）内命中者不走 700，改 400 权重 + text-stroke 描边仿粗
   （span.bb，保文悦本字不换字库）。换主字库时以 700 权重接触表重验
   （见 tools/ 下 sheet 脚本用法注释） */
const MAIN_BOLD_BAD = new Set(["氏"]);

/* 罕字墨图取址：键＝码位 hex；加粗栏（.imp，badSet 在场为凭）优先 b 描边
   变体（预烘 strokeText，栅格无从 CSS 加粗），无变体则退正体 */
const rareUrl = function (ch, bold) {
  const hex = ch.codePointAt(0).toString(16);
  if (bold && window.__RARE_INK_BOLD__?.[hex + "b"]) return window.__RARE_INK_BOLD__[hex + "b"];
  return RARE_INK[hex + (bold ? "b" : "")] || RARE_INK[hex] || null;
};
/* 罕字待补判据：RARE_CHARS 在册而墨图分册未达（未载且未败）——此刻
   rareUrl 必空，字先以 .fbc 挂起（系统链可见），载毕由 fillPendingInk 补墨 */
const rarePend = function (ch) { return !rareLoaded && !rareFailed && RARE_CHARS.has(ch); };
const inkWarned = new Set();

/* ---------- IDS 组字合成字形（2026-10-21 用户定谳三事：运行时合成、
   十二符全收、检索原串＋削符并检） ----------
   数据得书「⿱艹𪸔」类描述序列代无字形之组字：引擎解析为树，运行时合成
   SVG 显示——常字部件发 <text> 走站内字体链（自 body 继承 --han-font-serif，
   子集分区/系统 ExtB/G 链尾照常生效），两库俱缺部件复用 rare-ink 墨图发
   <image>（粗栏 b 变体同 rareUrl 旧规），嵌套 IDS 以嵌套 <svg> 递归。
   真文本（含描述符）透明留 DOM（.ids-t，.ink 同旨）：页内查找/复制/
   子集采集/无障碍可见。墨图分册在途时罕部件先以 <text> 系统链暂代
   （.fbc 暂挂同旨），载毕 fillPendingInk 重建内芯补墨。
   几何：viewBox 0 0 100 100，部件落格 IDS_RECTS 表驱动（0..100 份），
   非等比 scale 充盈其格（字体排印之部件压缩同旨）；IDS_K＝全局充盈系数。
   调参须探针定谳（数值墨迹 bbox），勿凭截图眯读 */
const IDS_ARITY = { "⿰": 2, "⿱": 2, "⿲": 3, "⿳": 3, "⿴": 2, "⿵": 2,
                    "⿶": 2, "⿷": 2, "⿸": 2, "⿹": 2, "⿺": 2, "⿻": 2 };
const IDS_ANY = /[⿰-⿻]/;      /* 快径判据：无描述符之串免建树 */
const IDS_ALL = /[⿰-⿻]/g;     /* 削符规范化用 */
/* 部件落格矩形 [x,y,w,h]（0..100 份）：包围/半包诸符外框部件铺满全格、
   内件偏置缩格，偏置系通行 IDS 渲染近似值——目验微调只动此表 */
const IDS_RECTS = {
  "⿰": [[0, 0, 50, 100], [50, 0, 50, 100]],
  "⿱": [[0, -6, 100, 56], [0, 36, 100, 58]],   /* 向中线收拢：扁部件（如艹）居中半格则底留死白，
     与下格墨图 PNG 顶边距叠成宽中缝（探针实测原 18 份）。上格增高少压扁、下格上移抬高，
     两格叠而墨迹不撞，中缝收至 7.5 份档。再整体纯平移上 6 份（负 y 出格）：收拢后墨心
     坠至 56.1 份，小笺/竖排皆见偏低（探针定谳），平移后墨心 50.1、顶距 8.8/底距 8.6 得中，
     缝宽与部件尺寸不动。上格负 y 系有意悬挑——今数据（⿱艹𪸔）墨迹不出格；来日若有高顶
     部件（雨/宀 类满格者）顶上或削 ~6 份，届时按格缩高压回，勿回退此平移
     （盒心对齐系 .ink 审计观感之前提）。此调参只关上下符，⿰⿳ 仍旧格 */
  "⿲": [[0, 0, 100 / 3, 100], [100 / 3, 0, 100 / 3, 100], [200 / 3, 0, 100 / 3, 100]],
  "⿳": [[0, 0, 100, 100 / 3], [0, 100 / 3, 100, 100 / 3], [0, 200 / 3, 100, 100 / 3]],
  "⿴": [[0, 0, 100, 100], [10, 10, 80, 80]],
  "⿵": [[0, 0, 100, 100], [10, 8, 80, 74]],
  "⿶": [[0, 0, 100, 100], [10, 20, 80, 70]],
  "⿷": [[0, 0, 100, 100], [20, 10, 70, 80]],
  "⿸": [[0, 0, 100, 100], [20, 20, 70, 70]],
  "⿹": [[0, 0, 100, 100], [10, 20, 70, 70]],
  "⿺": [[0, 0, 100, 100], [18, 6, 72, 66]],
  "⿻": [[0, 0, 100, 100], [0, 0, 100, 100]]
};
const IDS_K = 1.06;   /* 部件充盈系数：CJK 墨迹约占 em 八成半，微放大贴格（探针校准） */
/* 逐字调缝格表（2026-10-23 用户目验「𣫑 部分太窄」立）：整序列→逐件格，先于通表命中。
   通表 ⿰ 等分格与此字墨模型相冲：主件氵（LXGW 墨 34.5 份 em，隔离探针实测）等分压
   仅 17.6 份，客件 𣫑 墨图（墨占格 93.75%）等分拉伸仅 46.9 份——为其自然宽之半，两件
   间更余 18.9 份死缝，客窄主宽。逐字反解：氵墨 18 份（保用户已受之等分观感，sx≈0.52
   不动）、客墨 64 份（自然宽 68%，同字体组字之压缩档）、缝 6 份、整墨 [6,94] 取中；
   氵 em 盒（墨外无画）与客格交叠系结构无害。数值勿跨符照抄——新符另测（隔离法见
   check-ids probeA） */
const IDS_RECTS_SEQ = {
  // 木旁占近四成。右半格的勿、火都是满高部件，分开排，不能沿用艹头的叠放位置。
  "⿰木⿱勿火": [[3, 4, 37, 92], [41, 0, 57, 100]],
  "⿱勿火": [[2.5, 3.5, 95, 44], [2.5, 53.5, 95, 43]],
  // 满高的偏旁在通用格放大后会触边。收进字框，并为右侧的繁密部件留宽。
  "⿰馬宋": [[2, 4.5, 45, 91], [49, 4.5, 48, 91]],
  "⿰火螢": [[2, 5, 36, 90], [38, 4, 60, 92]],
  "⿰金毣": [[3, 4.5, 39, 91], [42, 0, 56, 100]],
  "⿰金䛲": [[3, 4.5, 37, 91], [40.5, 1, 58, 98]],
  "⿰金朐": [[3, 4.5, 37, 91], [40.5, 1, 58, 98]],
  "⿰氵𣫑": [[-8.69, 0, 49.2, 100], [27.86, 0, 68.27, 100]],
  /* ⿰氵𧴲（2026-11-01 用户定谳调缝，⿰ 窄主宽客死缝同款病第二例）：隔离探针
     实测——𧴲 墨图自然墨宽 86.72 份（PNG 128px、墨 x 4.69..91.41%），氵 LXGW
     自然墨宽 34.0 份 em、墨心偏 δ−2.0 份。照首例法反解：氵墨 18 份（sx≈0.529，
     rect 心＝整墨心−δ×sx）、客墨 58.97 份（自然宽 68% 压缩档，rect w＝客墨/
     0.8672）、缝 6 份、整墨 [8.52,91.49] 取中；氵 em 盒与客格交叠结构无害。
     一符一墨迹模型，首例数值勿照抄 */
  "⿰氵𧴲": [[-6.39, 0, 49.94, 100], [29.33, 0, 68, 100]],
  /* ⿲金月句（2026-11-08 用户定谳「收尺寸＋收缝」，⿲ 调表首例）：通表三等分
     满格之合成墨打满整格 [0,100]²——比邻旁真字（真字墨约 [2,98]×[1.5,98.5]）
     光学大一号、上下顶出，三件 3:1 横压笔画发细而显疏。隔离探针实测自然墨：
     金宽 96.2／月 81.8／句 94.6 份（三件相称）、高 97.4／96.4／97.1、墨心俱
     ≈50（句 δy +0.15 已折入 y）。反解：整墨 [4,96]×[3,97]（定谳档）、三件墨
     宽按自然宽比例 31.76/27.01/31.23（压缩档 33.0%）、缝各 1.0 份、取中；
     比例分配即等宽格 ≈31.15，格高按各件自然高反解 91.05/91.99/91.33（sy≈0.97
     离满格，触棱 INFO 自除）。数值勿跨符照抄 */
  "⿲金月句": [[4.31, 4.48, 31.15, 91.05], [34.69, 4, 31.15, 91.99],
              [64.82, 4.19, 31.14, 91.33]]
};

/* 解析文本为单元列：{ch,seq}＝普通字（旧路径原样）、{op,kids,seq}＝IDS 组字。
   坏序列（描述符后组件不足）告警后按普通字降级（走 .fbc 回落，可见不隐身） */
const idsWarnedBad = new Set();
function idsParse(text) {
  if (!text) return [];
  if (!IDS_ANY.test(text))
    return Array.from(text, function (c) { return { ch: c, seq: c }; });
  const cs = Array.from(text);
  const units = [];
  let i = 0;
  const take = function () {
    if (i >= cs.length) return null;
    const ar = IDS_ARITY[cs[i]];
    if (ar === undefined) { const c = cs[i]; i++; return { ch: c, seq: c }; }
    const start = i; i++;
    const kids = [];
    for (let k = 0; k < ar; k++) {
      const sub = take();
      if (!sub) { i = start; return null; }   /* 组件不足：回退，按普通字降级 */
      kids.push(sub);
    }
    return { op: cs[start], kids: kids, seq: cs.slice(start, i).join("") };
  };
  while (i < cs.length) {
    const u = take();
    if (u) { units.push(u); continue; }
    if (!idsWarnedBad.has(text)) {
      idsWarnedBad.add(text);
      console.warn("[lineage] IDS 坏序列（描述符后组件不足），已按普通字降级：", text);
    }
    units.push({ ch: cs[i], seq: cs[i] }); i++;
  }
  return units;
}
/* 削 IDS 描述符：寻人与 @设置名单匹配之「削符并检」规范化，
   原串比对并行不废（跳部件之别名不在口径内，须自书 @alias） */
const idsStrip = function (s) { return s ? s.replace(IDS_ALL, "") : s; };

const xmlEsc = function (s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
          .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
};
/* 合成 SVG 内芯（递归）：罕字部件有墨发 <image>（preserveAspectRatio=none
   拉伸铺格——字体部件压缩同旨，128px 源半格缩用仍锐）、无墨（分册在途或
   tofu 拒收）发 <text> 走字体链；常字部件一律 <text>（g 非等比 scale 充盈
   矩形；font-size:100 用户单位，central 基线＋middle 锚取中；fill 承
   currentColor 随栏色，朱书栏自然朱）。嵌套组字按父格的宽、高分别缩放，
   否则默认的等比缩放会把半宽格里的上下结构压成半高。 */
function idsMarkup(u, bold) {
  const rects = IDS_RECTS_SEQ[u.seq] || IDS_RECTS[u.op];
  let out = "";
  u.kids.forEach(function (kid, ix) {
    const r = rects[ix];
    const x = +r[0].toFixed(2), y = +r[1].toFixed(2);
    const w = +r[2].toFixed(2), h = +r[3].toFixed(2);
    if (kid.op) {
      out += '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
             '" viewBox="0 0 100 100" preserveAspectRatio="none">' + idsMarkup(kid, bold) + "</svg>";
      return;
    }
    const ink = rareUrl(kid.ch, bold);
    if (ink) {
      out += '<image href="' + ink + '" x="' + x + '" y="' + y + '" width="' + w +
             '" height="' + h + '" preserveAspectRatio="none"/>';
      return;
    }
    const sx = (w / 100 * IDS_K).toFixed(4), sy = (h / 100 * IDS_K).toFixed(4);
    out += '<g transform="translate(' + (x + w / 2).toFixed(2) + "," + (y + h / 2).toFixed(2) +
           ") scale(" + sx + "," + sy + ')"><text x="0" y="0" font-size="100" ' +
           'text-anchor="middle" dominant-baseline="central" fill="currentColor">' +
           xmlEsc(kid.ch) + "</text></g>";
  });
  return out;
}
/* IDS 组字盒：1em 定方（与 .ink 同格）＋透明
   真文本＋合成 SVG。罕字部件而墨图分册在途：记名待补（fillPendingInk
   重建内芯）；朱书栏现罕字部件：同旧规告警（墨图烘色 ink-800） */
function makeIdsSpan(u, perChar, bold, el) {
  const s = document.createElement("span");
  s.className = perChar ? "ch ids" : "ids";
  const t = document.createElement("span");
  t.className = "ids-t";
  t.textContent = u.seq;
  s.appendChild(t);
  const sv = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  sv.setAttribute("viewBox", "0 0 100 100");
  sv.setAttribute("aria-hidden", "true");
  sv.innerHTML = idsMarkup(u, bold);
  s.appendChild(sv);
  let pend = false;
  (function walk(kid) {
    if (kid.op) { kid.kids.forEach(walk); return; }
    if (!RARE_CHARS.has(kid.ch)) return;
    if (rarePend(kid.ch)) pend = true;
    if (el && el.matches && el.matches(".ti, .mo, .yr") && !inkWarned.has(kid.ch)) {
      inkWarned.add(kid.ch);
      console.warn("[lineage] 罕字「" + kid.ch + "」作 IDS 部件现于朱书栏：墨图烘色为 ink-800，需重烘朱色变体");
    }
  })(u);
  if (pend) {
    s.dataset.idsSeq = u.seq;
    if (bold) s.dataset.inkB = "1";
    pendingInk.push(s);
  }
  return s;
}

/* 将文本按字拆分（IDS 描述序列先合为组字单元）：两库俱缺之罕字发 span.ink 烘墨图（真文本仍在 DOM——
   无障碍/页内查找/子集采集可见，color:transparent 隐去，图挂 background）；
   主字库缺字包 span.fbc 单独回落；
   perChar 时（竖排各栏）每字独立字盒 span.ch，隔离混排度量；
   badSet 时（加粗栏）命中合成加粗坏字清单者加 span.bb 仿粗（不回落） */
function setWrapped(el, text, perChar, badSet) {
  el.textContent = "";
  let run = "";
  const flush = function () {
    if (run) { el.appendChild(document.createTextNode(run)); run = ""; }
  };
  const impCtx = !!badSet;   /* 加粗栏上下文＝badSet 在场（唯君主行传入） */
  for (const u of idsParse(text)) {
    if (u.op) {   /* IDS 组字：合成字形单元（自成一盒，不入市文 run） */
      flush();
      el.appendChild(makeIdsSpan(u, perChar, impCtx, el));
      continue;
    }
    const ch = u.ch;
    const ink = ch && rareUrl(ch, impCtx);
    if (ink) {
      flush();
      const s = document.createElement("span");
      s.className = perChar ? "ch ink" : "ink";
      s.textContent = ch;
      s.style.backgroundImage = "url(" + ink + ")";
      if (el.matches && el.matches(".ti, .mo, .yr") && !inkWarned.has(ch)) {
        inkWarned.add(ch);
        console.warn("[lineage] 罕字「" + ch + "」现于朱书栏：墨图烘色为 ink-800，需重烘朱色变体");
      }
      el.appendChild(s);
      continue;
    }
    const has = ch && mainHas(ch);
    const bad = has && badSet && badSet.has(ch);
    if (has && !bad && !perChar) { run += ch; continue; }
    flush();
    const s = document.createElement("span");
    s.className = perChar ? (has ? (bad ? "ch bb" : "ch") : "ch fbc") : (bad ? "bb" : "fbc");
    // 题识、位次中的括号和引号等取竖排字形，格子大小与汉字相同。
    if (perChar && /[()（）《》〈〉「」『』【】—，。、；：！？]/u.test(ch)) s.classList.add("vertical-mark");
    s.textContent = ch;
    if (!has && rarePend(ch)) {   /* 两库俱缺罕字而墨图分册在途：.fbc 暂挂（不隐身、不豆腐），
                                     记名待补——rare-ink.js 载毕 fillPendingInk 换 .ink 着墨 */
      s.dataset.inkCh = ch;
      if (impCtx) s.dataset.inkB = "1";
      pendingInk.push(s);
      if (el.matches && el.matches(".ti, .mo, .yr") && !inkWarned.has(ch)) {
        inkWarned.add(ch);
        console.warn("[lineage] 罕字「" + ch + "」现于朱书栏：墨图烘色为 ink-800，需重烘朱色变体");
      }
    }
    el.appendChild(s);
  }
  flush();
}

/* 横排语境逐字发射（寻人候选小笺用）：IDS 组字发 span.ids 合成盒、
   罕字换 span.ink 烘墨图、主字库
   缺字换 span.fbc 径落霞鹜（子集分区后缺字已不在文悦 cmap，裸文本链亦
   自落——包裹仍供粗栏 400＋.04em 描边仿粗），余常字发文本 run 原样。
   横排 .fbc 与常字共用行内基线。
   输入框回显（<input> value）无法逐字着墨，赖分区天然回落：文悦缺字
   由霞鹜子集承显；两库俱缺之罕字仍落字体链，Windows 观者得系统
   SimSun-ExtB/G 实形，iOS 无之则豆腐：已知且接受的边界（见 lineage.css
   #seek 注） */
const emitInkText = function (el, text, bold) {
  let run = "";
  const flush = function () {
    if (run) { el.appendChild(document.createTextNode(run)); run = ""; }
  };
  for (const u of idsParse(text)) {
    if (u.op) {   /* IDS 组字：横排小笺同发合成盒（#seek-list .ids 承光学落点定值） */
      flush();
      el.appendChild(makeIdsSpan(u, false, bold, el));
      continue;
    }
    const ch = u.ch;
    const ink = rareUrl(ch, bold);
    if (ink) {
      flush();
      const s = document.createElement("span");
      s.className = "ink";
      s.textContent = ch;
      s.style.backgroundImage = "url(" + ink + ")";
      el.appendChild(s);
    } else if (!mainHas(ch)) {
      flush();
      const s = document.createElement("span");
      s.className = "fbc";
      s.textContent = ch;
      if (rarePend(ch)) {   /* 小笺罕字同法待补（横排盒，fillPendingInk 换 .ink 即承 #seek-list .ink 定值） */
        s.dataset.inkCh = ch;
        if (bold) s.dataset.inkB = "1";
        pendingInk.push(s);
      }
      el.appendChild(s);
    } else run += ch;
  }
  flush();
};

/* ---------- 平体数字（2026-10-22 用户定谳：显示侧数皆平写，旧大写废；
   检索认侧仍两收——数字解析表与年号正则不动。零用「〇」（同日二次定谳）：
   唯一源＝HAN_DIG 首字，hanNum 中零亦取诸此（如 一百〇一） ---------- */
const HAN_DIG = "〇一二三四五六七八九";
/* 1..999 平写合成：位次「第一位」/ 代标「第十一代」/ 在位数用（天数得至百位） */
function hanNum(n) {
  if (n < 10) return HAN_DIG[n];
  if (n < 20) return "十" + (n % 10 ? HAN_DIG[n % 10] : "");
  if (n < 100) return HAN_DIG[Math.floor(n / 10)] + "十" + (n % 10 ? HAN_DIG[n % 10] : "");
  const s = HAN_DIG[Math.floor(n / 100)] + "百", r = n % 100;
  return r ? s + (r < 10 ? HAN_DIG[0] : "") + hanNum(r) : s;
}
/* 即位年逐字平写：1368 → 一三六八（公元前负号由调用方冠「前」） */
const hanDigits = function (y) {
  return String(y).split("").map(function (c) { return HAN_DIG[+c]; }).join("");
};
/* ---------- 解析数据块（v5：名字|称号|母亲；年号＝独立段「年號 …」；
   行尾按段追加起年/时长，年与年数各自可单书） ----------
   称号栏＝纯称号（多称号空格接写；通体朱书，次run仅语义分槽）；
   年号移独立段「年號 X [Y]」（简繁均认、位置无关、一行至多一个），
   渲染拼接于称号后为朱色次run（不另占栏）——旧式称号后空格接写已废；
   旧式第四栏单独在位年已废——今为行尾追加的即位年/在位年段字段
   （每段年与年数得只书其一，复辟按段顺续），派生即位/在位两栏
   （各按有无独立生成）；
   位置无关的独立段共四种：年號、序齒N（排行栏接排齿序）、死于非命
   （名栏末字下缀一点朱）与 無嗣（排行栏末缀「無嗣」，显示统一繁体）
   ——均简繁并认、均不占栏位；@alias 别名条只入检索不渲染 */
const { fields, reference, build, pad, groupIndex } = window.PersonCodes;
function parseData(text) {
  const meta = { title: "", subtitle: "", juan: "", leaf: "", seal: "", thrones: [], aliases: [], genFirst: "", fiefs: [], branchNav: [] };
  const root = { name: "", ti: "", nh: "", mo: "", children: [] };
  const stack = [{ node: root, level: -1 }];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\t/g, "  ");
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    if (t.startsWith("@")) {
      const m = t.match(/^@(title|subtitle|juan|leaf|seal|rank-word|prince-prefix|focus-skip|watermark|watermark-art|throne-link|throne[^=]*|alias|gen-first|fief|branch-nav|branch-note)=(.*)$/);
      if (m) {
        if (m[1] === "alias") meta.aliases.push(m[2].trim());   /* 别名条可多行，按书写序 */
        else if (m[1] === "gen-first") meta.genFirst = m[2].trim();   /* 代数锚，多行后覆前 */
        else if (m[1] === "fief") meta.fiefs.push(m[2].trim());   /* 藩信息行，一藩一行、按书写序 */
        else if (m[1] === "branch-nav") meta.branchNav.push(m[2].trim());
        else if (m[1] === "throne-link" || m[1] === "focus-skip")
          meta[m[1]] = [meta[m[1]], m[2].trim()].filter(Boolean).join(",");
        else if (m[1] !== "throne-link" && m[1].startsWith("throne")) {
          /* @throneN 键号＝检索排序级（2026-10-15 用户定谳）：@throne＝1级
             （帝王）、@throne2＝2级（藩王）、@throne3＝3级（郡王），越号照
             号认；坏号（非正整数）告警后按 1 级视、不弃行；多名单按书写序 */
          const dig = m[1].slice(6);
          let lvl = 1;
          if (dig && !/^[1-9][0-9]*$/.test(dig))
            console.warn("[lineage] @" + m[1] + " 号非法（应正整数如 @throne2），已按裸 @throne 1级视：", t);
          else if (dig) lvl = +dig;
          meta.thrones.push({ val: m[2].trim(), lvl: lvl });
        }
        else meta[m[1]] = m[2].trim();
      }
      continue;
    }
    const indent = line.match(/^ */)[0].length;
    const level = Math.floor(indent / 2);
    /* 独立段先摘：序齒N、死于非命、無嗣 与 年號（均简繁并认、位置无关——
       收行尾、年段之后亦合法），摘于字段定位与年段归类之前——不占栏位、
       不误触年段告警 */
    let xc = 0, fym = false, ws = false, nh = "";
    const row = fields(t, msg => console.warn("[lineage]", msg));
    const parts = row.parts.filter(function (s) {
      const x = s.trim();
      if (/^死[于於]非命$/.test(x)) {   /* 非自然死亡标记：名栏末字下缀一点朱 */
        if (fym) console.warn("[lineage] 死于非命段一行只取其一，多余已弃：", t);
        else fym = true;
        return false;
      }
      if (/^[無无]嗣$/.test(x)) {   /* 无后标记：排行栏末缀「無嗣」（显示统一繁体） */
        if (ws) console.warn("[lineage] 無嗣段一行只取其一，多余已弃：", t);
        else ws = true;
        return false;
      }
      const ym = x.match(/^年[號号](?:\s+(.+))?$/);   /* 年号段：称号栏外独立维护，渲染拼接于称号后（朱色次run） */
      if (ym) {
        if (nh) console.warn("[lineage] 年號段一行只取其一，多余已弃：", t);
        else if (!ym[1] || !ym[1].trim()) console.warn("[lineage] 年號段为空，已弃：", t);
        else nh = ym[1].trim().replace(/\s+/g, " ");
        return false;
      }
      const m = x.match(/^序[齒齿](\d+)$/);
      if (!m) return true;
      if (xc) console.warn("[lineage] 序齒段一行只取其一，多余已弃：", t);
      else if (+m[1] < 1) console.warn("[lineage] 序齒须正整数，此段已弃：", t);
      else xc = +m[1];
      return false;
    });
    /* 行尾年段：即位年与在位年各自可单书（不必成对，2026-10-14 起解耦）。
       逐字段独立归类——裸数负或 ≥100＝即位年（历史纪年皆三位以上；公元前
       负号自明），开新段；<100 裸数或缀 月/天 ＝在位年（无在位及百载者，
       小裸数无歧义），归入末段年数空位；末段年数已书再书者告警弃之；
       空字段静默跳过（留空位合法）；复辟按段顺续（|1435|14|1457|8），
       段年/段数俱得单书（|1617、|9月） */
    /* y 为即位年，u 为时长单位或标记，缺栏用 null。仅数字时长有数值 n。 */
    const segs = [];
    let durationMark = null;
    for (let i = 3; i < parts.length; i++) {
      const s = (parts[i] || "").trim();
      if (!s) continue;                       /* 空字段＝留空位，静默跳过 */
      if (/^-?\d+$/.test(s) && (+s < 0 || +s >= 100)) {
        segs.push({ y: +s, n: null, u: null });
        continue;
      }
      const dm = s.match(/^(\d+)(月|天)?$/);   /* 在位年：裸数（<100）＝年，或带 月/天 缀 */
      const mark = s === "未莅" ? "未蒞" : s;
      if (!dm && mark !== "未蒞" && mark !== "未逾年") {
        console.warn("[lineage] 行尾字段应为即位年、数字时长、「未逾年」或「未蒞」，已弃：" + s, t);
        continue;
      }
      const n = dm ? +dm[1] : null;
      const u = dm ? dm[2] || "年" : mark;
      if (!dm) {
        if (durationMark && durationMark !== u) {
          console.warn("[lineage] 「未逾年」与「未蒞」不能并书，已弃：" + s, t);
          continue;
        }
        durationMark = u;
      }
      const last = segs[segs.length - 1];
      if (!last) segs.push({ y: null, n, u });
      else if (last.u === null) { last.n = n; last.u = u; }
      else console.warn("[lineage] 一段只能填写一次在位时长或标记，已弃：" + s, t);
    }
    const node = {
      personId: row.personId, ordinalStatus: row.ordinalStatus,
      name: parts[0].trim(),
      ti: (parts[1] || "").trim().replace(/\s+/g, " "),   /* 称号（纯称号，多称号空格接写；首节墨黑、余节朱run） */
      nh: nh,                                   /* 年号（独立段「年號 …」手书，可空；渲染拼接于称号后朱run） */
      mo: (parts[2] || "").trim(),            /* 母亲（可空） */
      segs: segs,                             /* 即位/在位段（可空） */
      xc: xc,                                 /* 序齒（数据行手书；0＝未书，不显示） */
      fym: fym,                               /* 死于非命（true＝名栏末字下缀一点朱；缺省无点） */
      ws: ws,                                 /* 無嗣（true＝排行栏末缀「無嗣」；缺省无） */
      children: []
    };
    while (stack[stack.length - 1].level >= level) stack.pop();
    node.parent = stack[stack.length - 1].node;
    stack[stack.length - 1].node.children.push(node);
    stack.push({ node, level });
  }
  const nodes = [];
  const head = root.children[0] || null;
  if (head) collect(head, 0, nodes);
  const people = build(nodes, idsStrip, (n, msg) => console.warn("[lineage]", n.name, msg));
  if (meta.aliases.length) {
    meta.aliases.forEach(function (entry) {
      const gt = entry.split(/[>>]/);
      if (gt.length < 2) { console.warn("[lineage] @alias 条目须含「>」（永久ID>别名,…），已跳过：", entry); return; }
      const names = gt.slice(1).join(">").split(/[,,]/).map(function (s) { return s.trim(); }).filter(Boolean);
      const ref = reference(gt[0]);
      if ((!ref.name && !ref.id) || !names.length) { console.warn("[lineage] @alias 缺少人物或别名", entry); return; }
      const hits = people.matches(ref);
      if (!hits.length) { console.warn("[lineage] @alias 人物未匹配，已跳过：", entry); return; }
      if (hits.length > 1) { console.warn("[lineage] @alias 裸名重名歧义（须带|称号甄别），已跳过：", entry); return; }
      hits.forEach(function (n) { n.alias = (n.alias || []).concat(names); });
    });
  }
  return { meta, root: head, nodes, people };
}

/* ---------- 遍历 ---------- */
function collect(node, depth, list) {
  node.depth = depth;
  node.uid = list.length;                        /* 节点序号：浮层来回对键控用（不赖名字，重名无歧） */
  list.push(node);
  node.children.forEach(function (c) { collect(c, depth + 1, list); });
}

/* ---------- 填充骨架（壳页面已带：版框/书口/题识/连线层 markup） ---------- */
const parsed = parseData(dataText);
const { meta, root, nodes, people } = parsed;
const byNameAll = people.byName;
const [mainFont] = await fontReady;
const mainLoaded = mainFont?.status === "fulfilled" && mainFont.value.length > 0;
checkSyntheticBold();
document.body.classList.add("paper-ready");
/* 优先让字体取得带宽。墨图在后台补入，普通文字无需等待。 */
if (root) {
  for (const ch of dataText) if (RARE_CHARS.has(ch)) { loadRareInk(); break; }
}

const main  = document.getElementById("main-content");
const board = document.getElementById("board");
main.setAttribute("aria-label", (meta.title || "帝王世系") + "世系图（可横向和纵向滚动）");

/* 书口：刻书题与叶码取自数据块设置，缺省用大题拼「卷一」 */
const bts = board.querySelectorAll(".bankou .bt");
setWrapped(bts[0], meta.juan || ((meta.title || "帝系") + "卷一"), true);
setWrapped(bts[1], meta.leaf || "一", true);

const heading = document.getElementById("heading");
const svg = document.getElementById("lines");
setWrapped(heading.querySelector("h1"), meta.title, true);
setWrapped(heading.querySelector("p"),  meta.subtitle, true);
heading.querySelector("p").style.display = meta.subtitle ? "" : "none";

/* 水印（可选，@watermark 与 @watermark-art 二择一，均缺即不产此层）：
   DOM 居 body 之首，故 z 序自然落纸纹之上、版框墨线与节点之下；
   固定视口极淡墨（透明度与字系见 lineage.css #watermark）。
   其一 @watermark=中心字：蒸馏团窠——单线外环＋云龙环＋轮廓心盘＋中心字，
   全线描无填充；其二 @watermark-art=线稿掩模路径：用户母本抽 alpha 后
   以墨色经 mask-image 透出（美术稿，如盘龙椭圆章） */
if (meta.watermark) {
  /* 中环＝云龙纹（蒸馏线描）：波状龙身（密折代曲）＋首（圈＋角须）＋
     放射双足带趾＋尾叉，相间如意云气（三条平行弧＋卷头）；六单元旋转
     重复。只投资剪影：鳞甲瓣叶等高频细纹在 5% 透明度下必糊，一概不画 */
  const P = function (r, deg) {          /* 0° 居顶、顺时针；极坐标→viewBox */
    const t = deg * Math.PI / 180;
    return [200 + r * Math.sin(t), 200 - r * Math.cos(t)];
  };
  const pt = function (r, deg) { const q = P(r, deg); return q[0].toFixed(1) + " " + q[1].toFixed(1); };
  const line = function (r1, d1, r2, d2, w) {
    return '<path d="M' + pt(r1, d1) + " L" + pt(r2, d2) + '" stroke-width="' + w + '"/>';
  };
  const unit = function (off) {
    let body = "";
    for (let a = 0; a <= 40; a += 2.5) {   /* 波状身：一龙一起伏 */
      const q = P(170 + 12 * Math.sin(a * Math.PI / 20), a + off);
      body += (body ? " L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1);
    }
    const hc = P(172, 43 + off);
    let d = '<path d="' + body + '" stroke-width="3"/>';
    d += '<circle cx="' + hc[0].toFixed(1) + '" cy="' + hc[1].toFixed(1) + '" r="7" stroke-width="2.5"/>';
    d += line(168, 38 + off, 160, 32 + off, 2);          /* 角 */
    d += line(176, 37 + off, 174, 29 + off, 2);          /* 角二 */
    d += line(178, 47 + off, 186, 51 + off, 2);          /* 须 */
    d += line(164, 12 + off, 150, 14 + off, 2);          /* 内足 */
    d += line(150, 14 + off, 146, 10 + off, 2);          /* 趾 */
    d += line(150, 14 + off, 147, 19 + off, 2);
    d += line(176, 28 + off, 188, 30 + off, 2);          /* 外足 */
    d += line(188, 30 + off, 192, 26 + off, 2);
    d += line(188, 30 + off, 191, 35 + off, 2);
    d += line(170, 0 + off, 182, -6 + off, 2);           /* 尾叉 */
    d += line(170, 0 + off, 158, -6 + off, 2);
    for (const r of [160, 170, 180])                     /* 云气三弧 */
      d += '<path d="M' + pt(r, 46 + off) + " A" + r + " " + r + " 0 0 1 " + pt(r, 58 + off) + '" stroke-width="2"/>';
    const cc = P(170, 46 + off);                          /* 云卷头 */
    d += '<circle cx="' + cc[0].toFixed(1) + '" cy="' + cc[1].toFixed(1) + '" r="3" stroke-width="2"/>';
    return d;
  };
  let ring = "";
  for (const off of [0, 60, 120, 180, 240, 300]) ring += unit(off);
  document.body.insertAdjacentHTML("afterbegin",
    '<div id="watermark" aria-hidden="true"><svg viewBox="0 0 400 400" aria-hidden="true">' +
    '<circle cx="200" cy="200" r="194" stroke-width="2.5"/>' + ring +
    '<circle cx="200" cy="200" r="146" stroke-width="2.5"/>' +
    '</svg><span class="wm-char"></span></div>');
  setWrapped(document.querySelector("#watermark .wm-char"), meta.watermark);
} else if (meta["watermark-art"]) {
  /* 美术水印（@watermark-art=线稿图路径）：用户提供母本经 tools/make-mask.mjs
     亮度→alpha 抽成墨色透底线稿（滤掉母本自带纸底，免低透明度下浮出矩形
     纸色斑；墨色烘入透明图）。直挂 <img> 而非 CSS mask-image——后者被
     Chromium 行 CORS 校验，file:// 协议下（origin null）必拒 */
  document.body.insertAdjacentHTML("afterbegin",
    '<div id="watermark" class="art" aria-hidden="true"><img fetchpriority="low" decoding="async" src="' +
    meta["watermark-art"] + '" alt=""></div>');
}

// 四边独立于画板缩放。只让 main 滚动，人物和连线继续使用同一套坐标。
function framePart(side) {
  const el = document.createElement("div");
  el.id = "lineage-" + side;
  document.body.appendChild(el);
  return el;
}
const topBar = framePart("top");
const leftBar = framePart("left");
const rightBar = framePart("right");
const bottomBar = framePart("bottom");
const frame = board.querySelector(".board-frame");
for (const side of ["top", "bottom", "left", "right"]) {
  const rule = document.createElement("div");
  rule.className = "frame-rule rule-" + side;
  frame.append(rule);
}
for (const corner of ["tl", "tr", "bl", "br"]) {
  frame.insertAdjacentHTML("beforeend",
    '<svg class="frame-corner corner-' + corner + '" viewBox="0 0 44 44" focusable="false">' +
    '<use href="#lineage-fret"/></svg>');
}
document.body.append(frame);

const titleStack = document.createElement("div");
titleStack.id = "title-stack";
titleStack.append(heading, board.querySelector(".bankou"));
if (meta.seal) {
  const seal = document.createElement("img");
  seal.className = "seal";
  seal.fetchPriority = "low";
  seal.decoding = "async";
  seal.alt = "";
  seal.src = meta.seal;
  titleStack.append(seal);
}
// 右栏按各页 HTML 中的顺序收印。纪年只在首次打开时排版。
for (const seal of board.querySelectorAll(".title-seal")) {
  titleStack.append(seal);
  const panel = document.getElementById(seal.getAttribute("aria-controls"));
  const close = panel.querySelector(".ref-close");
  const scroll = panel.querySelector(".ref-scroll");
  const variants = panel.querySelector(".zux-notes details");
  if (panel.id === "era-panel") {
    seal.addEventListener("click", () => setupEraPanel(panel, scroll), { once: true });
  }
  seal.addEventListener("click", ev => {
    ev.stopPropagation();
    panel.showModal();
    seal.setAttribute("aria-expanded", "true");
    close.focus({ preventScroll: true });
  });
  close.addEventListener("click", () => panel.close());
  panel.addEventListener("click", ev => {
    ev.stopPropagation();
    if (ev.target === panel) panel.close();
  });
  panel.addEventListener("keydown", ev => {
    if (ev.key === "/") ev.stopPropagation();
  });
  panel.addEventListener("cancel", ev => {
    if (!variants?.open) return;
    ev.preventDefault();
    variants.open = false;
    variants.querySelector("summary").focus();
  });
  panel.addEventListener("close", () => {
    if (variants) variants.open = false;
    seal.setAttribute("aria-expanded", "false");
    seal.focus({ preventScroll: true });
  });
  // 纵向滚轮向左翻阅。横向触控板、触屏和原生滚动条保留浏览器行为。
  scroll.addEventListener("wheel", ev => {
    if (ev.ctrlKey || Math.abs(ev.deltaX) >= Math.abs(ev.deltaY)) return;
    ev.preventDefault();
    scroll.scrollLeft -= ev.deltaY * (ev.deltaMode === 1 ? 18 : ev.deltaMode === 2 ? scroll.clientWidth : 1);
  }, { passive: false });
}

function setupEraPanel(panel, scroll) {
  const tabs = panel.querySelector(".era-sections");
  const range = panel.querySelector(".era-range");
  const strip = document.createElement("div");
  strip.className = "era-strip";
  scroll.id = "era-columns";
  scroll.append(strip);
  addScrollBar(scroll, strip, "era", "紀年對照", true);
  const sections = [];
  for (const line of document.getElementById("era-data").textContent.trim().split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (line.startsWith("[")) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = line.slice(1, -1);
      const section = { button, years: [] };
      sections.push(section);
      tabs.append(button);
      button.addEventListener("click", () => show(section));
    } else {
      const [year, ganzhi, names] = line.split("|");
      sections.at(-1).years.push({ year, ganzhi, names: names.split("、") });
    }
  }

  function show(section) {
    for (const part of sections) part.button.setAttribute("aria-pressed", String(part === section));
    for (const note of panel.querySelectorAll("[data-era-note]")) {
      note.hidden = note.dataset.eraNote !== section.button.textContent;
    }
    const { years } = section;
    range.textContent = years[0].year + "—" + years.at(-1).year;
    const sheet = document.createDocumentFragment();
    for (const { year, ganzhi, names } of years) {
      const column = document.createElement("div");
      column.className = "era-year";
      column.dataset.year = year;
      column.style.setProperty("--era-count", names.length);
      const time = document.createElement("time");
      time.textContent = year;
      const cycle = document.createElement("span");
      cycle.className = "era-ganzhi";
      cycle.textContent = ganzhi;
      column.append(time, cycle);
      for (const name of names) {
        const label = document.createElement("span");
        label.className = "era-name";
        setWrapped(label, name, true);
        column.append(label);
      }
      sheet.append(column);
    }
    strip.replaceChildren(sheet);
    scroll.scrollLeft = 0;
  }
  show(sections[0]);
}
rightBar.append(titleStack);
// 先按实际题字及印章高度试排上下两列。短屏先将副题放回左侧，仍放不下才缩小。
function fitTitle() {
  const available = rightBar.clientHeight - 12;
  const [title, subtitle] = heading.children;
  const stackedHeight = titleStack.offsetHeight - heading.offsetHeight +
    title.offsetHeight + subtitle.offsetHeight + parseFloat(getComputedStyle(heading).rowGap);
  heading.classList.toggle("paired", !!meta.subtitle && stackedHeight > available);
  const scale = Math.min(1, available / titleStack.offsetHeight);
  titleStack.style.transform = "scale(" + Math.max(0, scale) + ")";
}
const titleObserver = new ResizeObserver(fitTitle);
titleObserver.observe(rightBar);
// 只观察各项的固有尺寸，避免题识切换排法触发自身反复测量。
for (const part of [...heading.children, ...titleStack.children]) {
  if (part !== heading) titleObserver.observe(part);
}

if (!root) {
  document.body.insertAdjacentHTML("afterbegin", "<p style='padding:40px'>数据块为空。</p>");
  return;
}

/* 1. 建 DOM：一格至七栏（排行·位次·称号含年号次run左 · 名字中 ·
   母亲·起年·时长右，行尾书年段者有）；测量格高 */


// 对整棵血缘树建立字辈检索。各支始祖用永久 ID 定位。
if (window.MingGeneration) {
  const { inspect, variants, forms } = window.MingGeneration;
  const rows = [...document.querySelectorAll("#zuxun-panel .zux-sec")].map(el => ({
    el, house: el.querySelector("h3")?.textContent.replace(/位下$/, "") || "",
    text: el.querySelector("p").textContent
  }));
  const { entries } = inspect(rows, people.byId);
  for (const { node, group } of entries) {
    if ([...group].length < 2) continue;
    const names = new Set(node.alias || []);
    for (const name of [node.name, ...names]) {
      const [surname, first, ...tail] = [...name];
      if (surname !== "朱" || !group.includes(first)) continue;
      for (const variant of group) names.add("朱" + variant + tail.join(""));
    }
    names.delete(node.name);
    node.alias = [...names];
  }
  for (const { el, text, house, unused, tentativeFrom } of rows) {
    if (unused) {
      el.classList.add("zux-unused");
      el.title = house ? "無子除封" : "《大明會典》載此三章原無國號";
    }
    const p = el.querySelector("p");
    const fragment = document.createDocumentFragment();
    let position = 0;
    for (const ch of text) {
      // 零宽非连接符保留在原位置，不占用字格。
      if (ch === "\u200c" && fragment.lastChild) { fragment.lastChild.append(ch); continue; }
      const cell = document.createElement("span");
      if ("，。".includes(ch)) {
        cell.className = "zux-mark";
      } else {
        cell.className = "zux-glyph";
        if (tentativeFrom != null && position >= tentativeFrom) {
          cell.classList.add("zux-tentative");
          cell.title = "谷府自「質」起暫標灰，賦焮有無後嗣，史載不一";
        }
        position++;
      }
      if (forms.has(ch)) cell.title = "異體同查　" + [...forms.get(ch)].join("／");
      if (RARE_CHARS.has(ch)) {
        loadRareInk();
        setWrapped(cell, ch, false);
      } else cell.textContent = ch;
      fragment.append(cell);
    }
    p.replaceChildren(fragment);
  }
  const guide = document.querySelector("#zuxun-panel .zux-forms");
  for (const group of variants) {
    const pair = document.createElement("span");
    for (const ch of [...group].join("／")) {
      const cell = document.createElement("span");
      cell.className = ch === "／" ? "zux-glyph zux-divider" : "zux-glyph";
      setWrapped(cell, ch, false);
      pair.append(cell);
    }
    guide.append(pair);
  }
}

/* 代数编号锚（@gen-first=永久ID）：该人所在辈＝
   第一代，其上诸辈不占代数（代标带留空白，小笺代数行同略）；无此行或匹配
   失败＝锚 0（根为第一代）。 */
let firstPerson = root;
if (meta.genFirst) {
  const hits = people.matches(reference(meta.genFirst));
  if (!hits.length) console.warn("[lineage] @gen-first 人物未匹配，已按无锚视（根为第一代）：", meta.genFirst);
  else if (hits.length > 1) console.warn("[lineage] @gen-first 裸名重名歧义（须带|称号甄别），已按无锚视：", meta.genFirst);
  else firstPerson = hits[0];
}
const GEN_ANCHOR = firstPerson.depth;

/* 藩信息行（@fief=藩名|首封人物ID|显示串）：
   版框内树上之一行（卷首行）常驻单行左对齐——悬浮/钉住/检索定位到该藩
   之人即显显示串，无信息则空行（行高恒占、切换零跳动）。藩属＝锚（首封
   藩王）支头＋其下全体男系后裔（含郡王子支与名单外宗室），嵌套锚最近
   支头优先（head.depth 深者胜，与书写序无关）；标记至一级帝系名单
   （@throne，throneSet 之 level 1 者）成员则止于其身、不下传其裔——藩入
   帝统藩身份终（2026-11-01 用户定谳：興藩→世宗例，朱厚熜 照显、其裔
   31 人不再显興藩；朱由榔∈南明、其裔 7 人同断桂藩；后代之自有新藩系
   深锚自另起头标记，瑞藩等照常）——故标记路径后移至帝系名单集建成后
   统一执行；显示串照显径用不解析语义
   （以藩名开头则藩名析出墨重首段——按藩名字段切割，仍非解析文串），
   内禁竖线；锚匹配同 @alias 规，歧义/无人
   告警跳过；同名藩可并存，同支头后行跳过（validate 镜像同查）。
   无 @fief 时保留上框空白。 */
const fiefs = [];            /* {name, head, text} 生效者按书写序 */
const fiefOf = new Map();    /* 节点 → 藩（最近支头优先） */
let fiefBar = null, fiefNameEl = null, fiefTxtEl = null, fiefSlider = null;
if ((meta.fiefs || []).length) {
  const seenHead = new Map();   /* 锚节点 → 藩名（同支头双藩后行跳过） */
  meta.fiefs.forEach(function (entry) {
    const parts = entry.split("|").map(function (s) { return s.trim(); });
    if (parts.length < 3 || parts.length > 5 || !parts[0] || !parts[1]) {
      console.warn("[lineage] @fief 应书 藩名|首封人物ID|显示串（显示串不得含竖线），已跳过：", entry);
      return;
    }
    const name = parts[0], text = parts[parts.length - 1];
    if (!text) { console.warn("[lineage] @fief 显示串为空，已跳过：", name); return; }
    const hits = people.matches(reference(parts.slice(1, -1).join("|")));
    if (!hits.length) { console.warn("[lineage] @fief 首封人物未匹配，已跳过：", entry); return; }
    if (hits.length > 1) { console.warn("[lineage] @fief 裸名重名歧义（须带|称号甄别），已跳过：", entry); return; }
    const head = hits[0];
    if (seenHead.has(head)) { console.warn("[lineage] @fief 同支头已属「" + seenHead.get(head) + "」，后行已跳过：", name); return; }
    seenHead.set(head, name);
    fiefs.push({ name: name, head: head, text: text });
    /* 藩属标记后移至一级帝系名单集（impCut）建成后统一执行——入帝统断传
       须问名单（2026-11-01 定谳），fiefOf 唯运行期 syncFief/检索定位读账，
       后移零扰（见标记处注） */
  });
}
if (fiefs.length) {
  fiefBar = document.createElement("div");
  fiefBar.id = "fief-bar";
  fiefBar.setAttribute("role", "status");   /* 藩文随悬浮更易，辅助技术活区播报 */
  const content = document.createElement("div");
  fiefNameEl = document.createElement("span"); fiefNameEl.className = "fief-name";
  fiefTxtEl = document.createElement("span"); fiefTxtEl.className = "fief-txt";
  content.append(fiefNameEl, fiefTxtEl);
  fiefBar.append(content);
  topBar.append(fiefBar);
  fiefSlider = addScrollBar(fiefBar, content, "fief", "藩國介紹");
  topBar.addEventListener("click", ev => { if (fiefShown) ev.stopPropagation(); });
}

/* 君位传承名单（@throne / @throneN，一行一名单、可多行，按书写序；
   键号＝检索排序级——裸＝1级（帝王）、2＝藩王、3＝郡王、越号照认，
   详 _lvl 算处注；值可带「前缀[首位,后续]:」如 明朝[開國,即位]: /
   晉國[受封,即位]:——前缀作位次前缀，括号对＝该名单首条/后续条即位栏
   结词，书繁照显、漏书或不成对兜底 開國/即位并告警）：
   正式条目为永久 ID。允许本地预览姓名草稿，歧义与未匹配条目
   console.warn 后跳过、不占号。成员诸栏加粗；各名单独立编序
   （位次＝首现序数，复辟重入列不占号）；名单不画线（君位传承不画线，
   连线仅父子血缘墨线）。
   藩名单：前缀含「藩」（如 趙藩:、鄭藩新平:）者——成员入 princeSet 不入
   throneSet：诸栏不加粗、其子排行不冠皇字；位次栏＝「@prince-prefix
   值＋第N位＋藩名王」，藩名＝藩后诸字、无则藩前（趙藩→明朝第一位趙王，
   鄭藩新平→明朝第一位新平王；@prince-prefix 省则用书写前缀）；
   浮层照进（每藩独立小链，@focus-skip=藩前缀 可剔除）。
   藩设计仅限明壳（2026-10-14 用户定谳，勿扩他朝）；空名单（冒号后无
   条目）合法无害——占位待填，不告警。
   同名前缀合法：同名者各自独立成链（序号编位／顺接边／浮层互不相扰）。
   始封王位次沿用 @branch-nav 中的帝系标注，如明朝第一位衡王「興宗系」。
   @focus-skip 和 @throne-link 用「前缀@首位永久ID」明确指定。 */
const groups = (meta.thrones || []).map(function (thr) {
  const val = thr.val;
  /* 前缀[结词对]:条目…——括号为独立捕获组，前缀恒净（藩判定/位次/
     @focus-skip/@throne-link 引用皆用净前缀）；括号仅认冒号前一处，
     条目内括号原样保留 */
  const mm = val.match(/^(.+?)(?:\[([^\]]*)\])?[:：](.*)$/);
  const pfx = mm ? mm[1].trim() : "";
  /* 结词对「首位,后续」（逗号简繁均认）：书繁照显，引擎不做简→繁转换；
     漏书或不成对兜底「開國/即位」并告警 */
  const sw = (mm && mm[2] !== undefined)
    ? mm[2].split(/[,,]/).map(function (s) { return s.trim(); }).filter(Boolean) : [];
  if (sw.length !== 2)
    console.warn("[lineage] @throne 名单漏书结词对（应书 前缀[首位,后续]:），已兜底 開國/即位：",
                 pfx || val.slice(0, 16));
  const fi = pfx.indexOf("藩");   /* 藩名单＝前缀含「藩」（2026-10-14 用户定谳，藩设计仅限明壳、他朝前缀无藩字自然不触发）；
                                     藩名＝藩后诸字（鄭藩新平→新平），藩后无字则取藩前（趙藩→趙） */
  return {
    prefix: pfx,
    level: thr.lvl,   /* 名单键号（裸＝1）用于检索排序和传位线配色 */
    prince: fi >= 0,
    pname: fi >= 0 ? (pfx.slice(fi + 1) || pfx.slice(0, fi)) : "",
    firstWord: sw.length === 2 ? sw[0] : "開國",
    nextWord: sw.length === 2 ? sw[1] : "即位",
    entries: (mm ? mm[3] : val).split(/[,,]/).map(function (s) { return s.trim(); })
      .filter(Boolean).map(reference)
  };
});
/* 位次用字：@rank-word（缺省「皇帝」）；非「皇帝」时排行不冠皇字（先秦径称長子）。
   藩位次展示前缀：@prince-prefix（如 明朝；省则用书写前缀「趙藩」） */
const RANK_WORD = meta["rank-word"] || "皇帝";
const PRINCE = RANK_WORD === "皇帝" ? "皇" : "";
const PRINCE_PREFIX = meta["prince-prefix"] || "";
function resolveEntry(g, e) {
  const cands = people.matches(e, true);
  if (cands.length === 1) return cands[0];
  console.warn("[lineage] @throne 条目" + (cands.length ? "歧义（命中 " + cands.length + " 人）" : "未匹配") +
               "，已跳过：", g.prefix + ":" + (e.id ?? e.name) + (e.ti === null ? "" : "|" + e.ti));
  return null;
}
const throneSet = new Set();       /* 帝系名单成员节点（加粗、排行冠皇、深链代钉） */
const princeSet = new Set();       /* 藩名单成员节点（位次照授；不加粗、不冠皇） */
const throneTitle = new Map();     /* 节点 → 「前缀＋第N位＋位次用字」（藩＝藩名王） */
const throneTitleSrc = new Map();  /* 节点 → 授出现行位次的名单（跨级压级判级用，指向显示词之主） */
/* 一人挂多名单之位次定谳（2026-10-22 用户）：同级（键号同）后书覆盖前书
   （朱載䵺挂 襄藩隆慶/襄藩鄖城 两名单例：鄖城后书 → 显「明朝第一位鄖城王」）；
   跨级高级（键号小）压低级——低级名单不改其词而仍占号，号＝该名单传承实位
   （与「传位线所有传承皆计入」同构）；复辟重入（同名单再入）照旧不占号不改词；
   即位栏结词（nodeSuffix）仍首现锁定、检索级 _lvl 仍取最小号——别规则勿连坐 */
groups.forEach(function (g) {
  let ord = 0;
  g.resolved = g.entries.map(function (e) {
    const n = resolveEntry(g, e);
    if (n) {
      (g.prince ? princeSet : throneSet).add(n);
      const src = throneTitleSrc.get(n);
      if (src !== g) {             /* 同名单重入＝复辟：不占号不改词 */
        if (!src || g.level <= src.level) {   /* 首授，或同级后书覆盖，或高级压低级 */
          throneTitle.set(n, g.prince
            ? (PRINCE_PREFIX || g.prefix) + "第" + hanNum(++ord) + "位" + g.pname + "王"
            : g.prefix + "第" + hanNum(++ord) + "位" + RANK_WORD);
          throneTitleSrc.set(n, g);
        } else ++ord;              /* 跨级压级之败者：占号不改词（src 仍指高级名单） */
      }
    }
    return n;
  });
});
// 导航与位次共用始封人。只给对应藩的首位加注，保留传位名单原前缀。
const branchNav = [];
for (const row of meta.branchNav) {
  const colon = row.indexOf(":");
  if (colon < 1) continue;
  const series = row.slice(0, colon).trim();
  const suffix = "「" + series + "」";
  const entries = [];
  for (const item of row.slice(colon + 1).split(",")) {
    const [raw, ...target] = item.split("|").map(s => s.trim());
    const hits = people.matches(reference(target.join("|")), true);
    if (hits.length !== 1) {
      console.warn("[lineage] @branch-nav 始封王須唯一，已跳過", item);
      continue;
    }
    const head = hits[0];
    const label = raw.replace(/^\*/, "");
    entries.push({ head, label, highlighted: raw.startsWith("*") });
    const source = throneTitleSrc.get(head);
    if (source?.prince && source.resolved[0] === head && label === source.prefix + suffix)
      throneTitle.set(head, throneTitle.get(head) + suffix);
  }
  branchNav.push({ series, entries });
}

/* 即位栏结词：按节点所属名单首现之位取词——首条＝firstWord、
   后续＝nextWord；复辟重入或跨名单者以首次指派为定——首现锁定（2026-10-22
   定谳：与位次「同级后书覆盖/跨级压级」各归各，结词不随覆盖走）。 */
const nodeSuffix = new Map();
groups.forEach(function (g) {
  g.resolved.forEach(function (n, i) {
    if (n && !nodeSuffix.has(n)) nodeSuffix.set(n, i === 0 ? g.firstWord : g.nextWord);
  });
});
/* 人物栏与年份检索共用。入传位名单者沿用名单结词，兼任宗理也不例外。
   名单外逐项看称号末尾，兼有追封王号、世子等称号时仍能识别职务。 */
function tenureLabels(n) {
  const suffix = nodeSuffix.get(n);
  const role = !suffix && n.ti.match(/(奉祀|宗理)(?=\s|$)/);
  if (role) return { start: role[1] === "奉祀" ? "始奉祀" : "任宗理", span: role[1] };
  return { start: suffix || "即位", span: "在位" };
}
/* 检索排序级 _lvl（2026-10-15 用户定谳）：名单键号即级——@throne＝1级
   （帝王）、@throne2＝2级（藩王）、@throne3＝3级（郡王）、@throneN 照号
   认级；一人挂多名单取最小号；不属任何名单者（宗室）＝在场名单最大级
   ＋1（只有 1/2/3 时恰为第四级，书 @throne5 则自动落第 6 级恒垫底）。
   排序只作用检索候选——名检索（名次＞级＞代数）、年检索（起始年＞级＞
   代数）；位次栏、加粗、悬浮层一切如旧，@focus-skip 只豁免悬浮不豁免级 */
let LVL_MAX = 0;
for (const g of groups) if (g.level > LVL_MAX) LVL_MAX = g.level;
for (const n of nodes) n._lvl = LVL_MAX + 1;
for (const g of groups) g.resolved.forEach(function (n) {
  if (n && g.level < n._lvl) n._lvl = g.level;
});

/* 藩属标记（自 @fief 解析处后移至此，2026-11-01 用户定谳「入帝统断传」：
   须待名单解析完成）：整支归藩，嵌套锚最近支头优先（深 head 覆浅层，与
   书写序无关）；标记至一级帝系名单成员（impCut）则本人照常打标、止步不
   下传其裔——藩入帝统藩身份终（興藩→世宗例：朱厚熜 照显、其裔 31 人
   不再显；朱由榔∈南明、其裔 7 人同断桂藩）；深锚藩之标记起点在断点之
   下，天然不受累——后代之自有新藩照显（瑞藩等照常，例外条款自洽） */
const impCut = new Set();   /* 一级非藩名单成员——断传判据严格限定 @throne 1级
   （2026-11-01 定谳「在 @throne 中的人员 A」）；不借 throneSet 整集，防来日
   二三级非藩名单误断 */
groups.forEach(function (g) {
  if (g.prince || g.level !== 1) return;
  g.resolved.forEach(function (n) { if (n) impCut.add(n); });
});
fiefs.forEach(function (fief) {
  const head = fief.head;
  (function mark(nd) {
    const prev = fiefOf.get(nd);
    if (!prev || prev.head.depth < head.depth) fiefOf.set(nd, fief);
    if (impCut.has(nd)) return;   /* 入帝统断传：止于其身（本人已打标） */
    nd.children.forEach(mark);
  })(head);
});

/* 悬浮传位层：overlay 边＝名单顺接相邻对（@focus-skip 之前缀名单除外）
   ＋@throne-link 跨名单接续边；hover 或点击钉住名单成员时浮层：
   每条线按所属名单着色，一人兼列多级时可同时显示多色。无关者半透明，墨线退为背景。
   单人名单成员无顺接边，悬浮仍生效（2026-10-14 用户定谳）：只淡出
   无关者、墨线退背景，不画传位线——悬浮资格以「在非 focus-skip 名单中」
   （hoverables）为判，不赖边之有无 */
const groupByKey = groupIndex(groups);
const skip = new Set();
for (const key of (meta["focus-skip"] || "").split(/[,，]/).map(s => s.trim()).filter(Boolean)) {
  const group = groupByKey.get(key);
  if (group) skip.add(group);
  else console.warn("[lineage] @focus-skip 名单不存在或有歧义，请核对前缀@首位永久ID：", key);
}
const hoverables = new Set();   /* 非 @focus-skip 名单之全部已解析成员（含单人名单） */
groups.forEach(function (g) {
  if (skip.has(g)) return;
  g.resolved.forEach(function (n) { if (n) hoverables.add(n); });
});
const focusEdges = [];
groups.forEach(function (g) {
  if (skip.has(g)) return;
  for (let i = 0; i + 1 < g.resolved.length; i++) {
    const a = g.resolved[i], b = g.resolved[i + 1];
    if (!a || !b) continue;
    /* 四人上下文：出线者前序（名单上一传）与入线者后序（名单下一传），
       供路由考量——路线只依赖边自身、存在期间不变（见全局定算注） */
    let pre = null, suc = null;
    for (let j = i - 1; j >= 0 && !pre; j--) pre = g.resolved[j];
    for (let j = i + 2; j < g.resolved.length && !suc; j++) suc = g.resolved[j];
    focusEdges.push(Object.assign([a, b], { pre, suc, level: g.level }));
  }
});
/* 跨名单传位（@throne-link=前缀A>前缀B，逗号可多）：A 名单末位已解析成员
   →B 名单首位已解析成员成边，与名单内顺接边同权；前缀未匹配或两端
   无人者告警跳过。须建 focusInc/来回对之前入列 */
(meta["throne-link"] || "").split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean)
  .forEach(function (pair) {
    const ab = pair.split(/[>＞]/).map(s => s.trim());
    const ga = ab.length === 2 && groupByKey.get(ab[0]);
    const gb = ab.length === 2 && groupByKey.get(ab[1]);
    const ra = ga ? ga.resolved.filter(Boolean) : [];
    const rb = gb ? gb.resolved.filter(Boolean) : [];
    const a = ra.length ? ra[ra.length - 1] : null;
    const b = rb.length ? rb[0] : null;
    if (a && b) focusEdges.push(Object.assign([a, b],
      { pre: ra.length > 1 ? ra[ra.length - 2] : null, suc: rb.length > 1 ? rb[1] : null,
        level: Math.min(ga.level, gb.level) }));
    else console.warn("[lineage] @throne-link 名单不唯一或端点无人，请核对前缀@首位永久ID：", pair);
  });
/* 跨名单去重（2026-10-14 用户定谳）：同一人得身兼数名单（如 朱見𣹟 既在
   鄭藩主名单、又在 鄭藩東垣名单）——各名单传承边照常分别生成、尽入悬浮层，
   唯同向同端点之重复边只绘一道（保留首条的布线顺序及 pre/suc，颜色取最高级；来回对
   反向边不算重复）。去重须在 focusInc/来回对定算之前 */
(function () {
  const seen = new Map();
  for (let i = 0; i < focusEdges.length; ) {
    const edge = focusEdges[i], k = edge[0].uid + ">" + edge[1].uid;
    const first = seen.get(k);
    if (first) {
      first.level = Math.min(first.level, edge.level);
      focusEdges.splice(i, 1);
    } else { seen.set(k, edge); i++; }
  }
})();
/* 乙案收紧触发（2026-11-02 用户定谳）：每边收集「共享名单居间成员」——
   含两端点的任一名单上位次严格居二者之间的已解析成员。如南明帝系边
   朱聿鍵→朱聿鐭 越过唐藩名单居间的朱聿鏼（直线穿其名格方触发改绕）；
   无关旁支之格（魯藩寧德朱壽鋮 夹壽鋐/壽鏞、清壳载字辈夹載淳/載湉）
   不居任何共享名单之间，直线穿淡照口径 B 容忍、维持直连。复辟重入列者
   （朱祁鎮 两现）之接续边系父子 R1 梳路，乙案闸仅挂 R2，天然无涉；
   复辟对边（祁鎮⇄祁鈺）首现序相邻、居间恒空，两安 */
focusEdges.forEach(function (e) {
  const mids = [];
  groups.forEach(function (g) {
    const ia = g.resolved.indexOf(e[0]), ib = g.resolved.indexOf(e[1]);
    if (ia < 0 || ib < 0) return;
    for (let j = Math.min(ia, ib) + 1; j < Math.max(ia, ib); j++)
      if (g.resolved[j] && mids.indexOf(g.resolved[j]) < 0) mids.push(g.resolved[j]);
  });
  e.mids = mids;
});
const focusInc = new Map();   /* 节点 → 两端均在图中的传位边，随布局重建 */
/* 来回对（同一节点对的双向边，如 祁鎮⇄祁鈺 复辟）：直连双道均布，
   顺接序在前者走上道（lane<0）、在后者走下道（lane>0）；
   lane 仅作符号标记——道高由 laneY 按行高四分位布道（顺接走上四分位、
   回返走下四分位），单向一道仍居名字中线高 */
(function () {
  const firstIdx = new Map();
  focusEdges.forEach(function (e, i) {
    const k = e[0].uid + "\u0000" + e[1].uid;
    if (!firstIdx.has(k)) firstIdx.set(k, i);
  });
  focusEdges.forEach(function (e, i) {
    const r = firstIdx.get(e[1].uid + "\u0000" + e[0].uid);
    e.lane = (r === undefined) ? 0 : (i < r ? -1 : 1);
  });
})();

/* 明谱按藩收展。完整父子树仍用于齿序、检索和传位。 */
const branchOf = new Map();    /* 可隐藏的人物 → 控制其显示的支头 */
const ancestryHeads = [];      /* 从第一代向上，依次控制父亲一支、其余祖先及旁系 */
if (board.hasAttribute("data-fold-fiefs")) {
  // 依明朝、南明皇帝的血缘上溯，保留每一条直系，旁支仍可收起。
  const imperialLine = new Set();
  for (const emperor of impCut) {
    for (let p = emperor; p && p.name && !imperialLine.has(p); p = p.parent) imperialLine.add(p);
  }
  // 朱元璋展开到朱世珍，朱世珍再展开到谱首。父系按钮只管本层以外的亲族。
  const father = firstPerson.parent;
  if (firstPerson !== root) {
    ancestryHeads.push(firstPerson);
    branchOf.set(father, firstPerson);
    if (father !== root) {
      ancestryHeads.push(father);
      branchOf.set(root, father);
    }
  }
  // 谱序中父在子前，旁亲继承父亲的收展归属。太祖本人及上面两级分界不继承。
  for (const n of nodes) {
    if (n === firstPerson || branchOf.has(n)) continue;
    // 先按父亲所属的藩分组。昌王本人归益藩，子嗣先归昌藩。入帝统后不再沿袭原藩。
    const fief = fiefOf.get(n.parent);
    if (fief && !imperialLine.has(n) && !impCut.has(n.parent)) {
      branchOf.set(n, fief.head);
    } else if (branchOf.has(n.parent)) branchOf.set(n, branchOf.get(n.parent));
  }

  // 单击展开至少多显示 4 人才设按钮。由内向外处理，小藩随外层一并显示，
  // 有独立按钮的内藩只计入始封王。太祖、仁祖两级父系开关不受此限。
  const minReveal = 4;
  const members = new Map();
  for (const [person, head] of branchOf) {
    if (!members.has(head)) members.set(head, []);
    members.get(head).push(person);
  }
  for (let i = nodes.length - 1; i >= 0; i--) {
    const head = nodes[i], group = members.get(head);
    if (!group || group.length >= minReveal || ancestryHeads.includes(head)) continue;
    const outer = branchOf.get(head);
    if (outer) members.get(outer).push(...group);
    for (const person of group) {
      if (outer) branchOf.set(person, outer);
      else branchOf.delete(person);
    }
  }
}
const heads = new Set(branchOf.values());
// 离线全谱校验和字库采集可直接打开完整视图。
const fullTree = location.protocol === "file:" && new URLSearchParams(location.search).get("lineage") === "all";
const collapsed = new Set(fullTree ? [] : heads);
function expandTo(n) {
  let changed = false;
  for (let head = branchOf.get(n); head; head = branchOf.get(head)) {
    if (collapsed.delete(head)) changed = true;
  }
  return changed;
}
let shown = [], boardW = 0;
const els = new Map();
const elOwner = new WeakMap();
const levelH = [], depths = [], levelTop = [];
const NAME_CX_OFF = COL_W / 2, LINE_GAP = 8;
function personCaption(n) {
  return n.ti ? n.name + "|" + n.ti : n.name;
}
function createPerson(n) {
  const d = document.createElement("div");
  const isImp = throneSet.has(n);
  d.className = isImp ? "node imp" : "node";
  if (n.personId) d.dataset.personId = n.personId;
  if (n.lineageCode) d.dataset.lineageCode = n.lineageCode;
  d.title = personCaption(n);
  const bad = isImp ? MAIN_BOLD_BAD : null;   /* 加粗栏绕开合成加粗坏字 */
  const name = document.createElement("div");
  name.className = "name"; setWrapped(name, n.name, true, bad);
  if (n.fym) {   /* 死于非命：名栏末字下一点朱（CSS 画圆，无文字、不赖字体子集）；
                    入名栏流故 nameH 自动含之——墨线下口、悬停障碍、行高皆自然避让 */
    const dot = document.createElement("span");
    dot.className = "fym";
    name.appendChild(dot);
  }
  d.appendChild(name);
  let pos = null, ti = null, rk = null, mo = null;
  if (throneTitle.has(n)) {
    pos = document.createElement("div"); pos.className = "pos";
    setWrapped(pos, throneTitle.get(n), true, bad);
    d.appendChild(pos);
  }
  if (n.ti || n.nh) {   /* 称号栏：通体朱书；首节为称号，追加称号与年号各为
      次run（空一字距接排，观感同旧混排式——年号已移独立段，语义分槽） */
    ti = document.createElement("div"); ti.className = "ti";
    const runs = n.ti ? n.ti.split(" ") : [];
    setWrapped(ti, runs[0] || "", true, bad);
    [runs.length > 1 ? runs.slice(1).join(" ") : "", n.nh].forEach(function (x) {
      if (!x) return;
      const gap = document.createElement("span");
      gap.className = "ch"; gap.textContent = " ";
      const yr = document.createElement("span"); yr.className = "yr";
      setWrapped(yr, x, true, bad);
      ti.appendChild(gap); ti.appendChild(yr);
    });
    d.appendChild(ti);
  }
  if ((n.parent && n.parent.name) || n.ws || n.xc) {   /* 排行（左最外·黑）：父下齿序自动——長子/次子/三子…（三起平数），父在任一 @throne 名单者冠皇字（仅 @rank-word 为「皇帝」时；先秦用字则径称長子）；根无父不栏——惟書無嗣或手书序齒者虽无父亦立栏（标记不丢，2026-10-24 用户定谳特判：树根朱仲八书「序齒2」而无父，旧规排行/序齒文本须有父方发致整栏不发；自动齿序仍须有父，手书序齒/無嗣文本根上径发） */
    rk = document.createElement("div"); rk.className = "rk";
    if (n.parent && n.parent.name) {
      const idx = n.parent.children.indexOf(n) + 1;
      setWrapped(rk, (throneSet.has(n.parent) ? PRINCE : "") +
                     (idx === 1 ? "長" : idx === 2 ? "次" : hanNum(idx)) + "子", true, bad);
    }
    if (n.xc) {   /* 序齒（数据行手书）：排行后空一字接排「序齒N子」，
                     同墨黑（不似年号着朱）、同随栏加粗 */
      if (rk.childNodes.length) {   /* 空格仅随栏内已有前文（自动齿序）方插——
                     根无父而手书序齒者栏首本空，悬空一格会把整段顶下一字失顶对齐
                     （2026-10-24 朱仲八探针修正） */
        const gap = document.createElement("span");
        gap.className = "ch"; gap.textContent = " ";
        rk.appendChild(gap);
      }
      const xcs = document.createElement("span");
      setWrapped(xcs, "序齒" + (n.xc === 1 ? "長" : n.xc === 2 ? "次" : hanNum(n.xc)) + "子", true, bad);   /* 同齿序用字：長/次/三起平数 */
      rk.appendChild(xcs);
    }
    if (n.ws) {   /* 無嗣（独立段手书）：排行（有序齒则序齒）后空一字接排，
                     同墨黑、同随栏加粗；数据自校——無嗣而有后则告警（不删标） */
      if (n.children.length) console.warn("[lineage] 無嗣而有后，数据自相矛盾：", n.name);
      if (rk.childNodes.length) {   /* 空格随前文方插（同序齒例）：根上孤标無嗣不悬空一格 */
        const gap = document.createElement("span");
        gap.className = "ch"; gap.textContent = " ";
        rk.appendChild(gap);
      }
      const wss = document.createElement("span");
      setWrapped(wss, "無嗣", true, bad);
      rk.appendChild(wss);
    }
    d.appendChild(rk);
  }
  if (n.mo) { mo = document.createElement("div"); mo.className = "mo"; setWrapped(mo, n.mo, true, bad); d.appendChild(mo); }
  let ji = null, zai = null;
  if (n.segs && n.segs.length) {   /* 起年/时长两栏各按有无独立生成，缺栏递补贴位。
      起年栏串有年诸段「与」接结词，时长栏合有年数诸段，年月并月
      （1年=12月）、天自为计——天不升格为月，数皆平写：纯年显年（按单位判，
      裸 0 含零年）、满一年显年（弃月弃天）、满一月显月（弃天）、纯天显天
      （0天 显零天）；未蒞段整栏优先只显「未蒞」二字（异体「莅」折正字「蒞」）；
      即位段数与年号 run 数互校 */
    const labels = tenureLabels(n);
    const ySegs = n.segs.filter(function (s) { return s.y !== null; });
    const dSegs = n.segs.filter(function (s) { return s.u !== null; });
    if (ySegs.length) {
      ji = document.createElement("div"); ji.className = "ji";
      setWrapped(ji, ySegs.map(function (s) {
        return (s.y < 0 ? "前" : "") + hanDigits(Math.abs(s.y)) + "年";
      }).join("与") + labels.start, true, bad);
      d.appendChild(ji);
    }
    if (dSegs.length) {
      zai = document.createElement("div"); zai.className = "zai";
      if (dSegs.some(function (s) { return s.u === "未蒞"; })) {
        /* 未蒞整栏优先（2026-10-18 用户定谳）：只显「未蒞」二字，不冠「在位」、
           不带数字；与数字段并书之矛盾由 validate 报 WARN，引擎径以未蒞覆盖 */
        setWrapped(zai, "未蒞", true, bad);
      } else if (dSegs.some(function (s) { return s.u === "未逾年"; })) {
        /* 某段不足一年且时长未知，无法求和，按原顺序列出已记载的各段。 */
        const durations = dSegs.map(function (s) {
          return s.u === "未逾年" ? s.u : hanNum(s.n) + s.u;
        });
        setWrapped(zai, labels.span + durations.join("与"), true, bad);
      } else {
        let yrs = 0, mons = 0, dys = 0;
        dSegs.forEach(function (s) {
          if (s.u === "天") dys += s.n;
          else if (s.u === "月") mons += s.n;
          else yrs += s.n;
        });
        const mAll = yrs * 12 + mons;               /* 年月并月（1年=12月） */
        /* 纯年支按单位判（诸段皆「年」），不按累计数值真假——0天 之 dys=0
           系假值，旧式误落纯年支显「零年」；改判后 0天→零天、裸0→零年各归其位 */
        setWrapped(zai, labels.span + (dSegs.every(function (s) { return s.u === "年"; }) ? hanNum(yrs) + "年"
                                : mAll >= 12 ? hanNum(Math.floor(mAll / 12)) + "年"
                                : mAll >= 1 ? hanNum(mAll) + "月"    /* 有天段并存时弃天（栏简） */
                                : hanNum(dys) + "天"), true, bad);   /* 天恒显天，不升格为月（含零天） */
      }
      d.appendChild(zai);
    }
    const runs = n.nh ? n.nh.split(/\s+/).filter(Boolean).length : 0;
    if (ySegs.length > 1 && runs && runs !== ySegs.length)   /* 互校仅在书年号时——藩王复段（废而复立）恒无年号，无据可校 */
      console.warn("[lineage] " + n.name + "：即位段数 " + ySegs.length +
                   " 与年号 run 数 " + runs + " 不符");
  }
  /* 各栏空位向内递补：名字恒居格心；左侧自名字向外依次 称号（含年号次run）→
     位次→排行（排行居最左），右侧依次 母亲→即位→在位（在位居最右），
     缺栏不占位，外栏递补贴到上一档 */
  const step = ANNO_FS + SIDE_GAP;
  [ti, pos, rk].filter(Boolean).forEach(function (el, i) {
    el.style.right = "calc(50% + " + (NAME_FS / 2 + SIDE_GAP + i * step) + "px)";
  });
  [mo, ji, zai].filter(Boolean).forEach(function (el, i) {
    el.style.left = "calc(50% + " + (NAME_FS / 2 + SIDE_GAP + i * step) + "px)";
  });
  if (heads.has(n)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "branch-toggle";
    if (ancestryHeads.includes(n)) button.classList.add("ancestry-toggle");
    button.addEventListener("click", function (ev) {
      ev.stopPropagation();
      toggleBranch(n, button);
    });
    d.appendChild(button);
  }
  d.tabIndex = -1;
  elOwner.set(d, n);
  bindPerson(n, d);
  return d;
}

function syncPeople() {
  // 谱序中父在子前。外层藩收起后，其下已展开的藩也随之隐藏，保留各自的开合状态。
  const displayRoot = ancestryHeads.find(head => collapsed.has(head)) || root;
  const visible = new Set();
  for (const n of nodes) {
    if (n !== displayRoot && (!visible.has(n.parent) || collapsed.has(branchOf.get(n)))) continue;
    visible.add(n);
  }
  shown = [...visible];
  for (const [n, el] of els) {
    if (visible.has(n)) continue;
    el.remove();
    els.delete(n);
  }
  // 只创建本次新展开的人物，按谱序分批插入，原有按钮及其键盘焦点不动。
  const added = document.createDocumentFragment();
  for (const n of shown) {
    n.parentD = n === displayRoot ? null : n.parent;
    n.childrenD = n.children.filter(c => visible.has(c));
    let el = els.get(n);
    if (!el) {
      el = createPerson(n);
      els.set(n, el);
      added.appendChild(el);
    } else if (added.firstChild) board.insertBefore(added, el);
    if (heads.has(n)) {
      const btn = el.querySelector(".branch-toggle");
      const action = collapsed.has(n) ? "展開" : "收起";
      const ancestry = ancestryHeads.includes(n);
      btn.textContent = action;
      btn.setAttribute("aria-expanded", String(!collapsed.has(n)));
      const label = action + n.name + (ancestry ? "的父系及兄弟" : "的支系");
      btn.setAttribute("aria-label", label);
      if (ancestry) btn.title = label;
    }
  }
  if (added.firstChild) board.appendChild(added);
}

function measureColumns() {
  /* 1b. 结构保护：量每格字盒相对格缘的内缩，推导布局四边垫，
     使版框线/列线与任何字盒恒保持 ≥ --lineage-guard 净距（数据换字换宽不破） */
  let insL = Infinity;
  for (const n of shown) {
    const d = els.get(n);
    let minOff = Infinity, maxOff = -Infinity;
    n.nameH = n.posH = n.tiH = n.moH = n.rkH = n.jiH = n.zaiH = 0;
    for (const c of d.children) {
      const left = c.offsetLeft;
      minOff = Math.min(minOff, left);
      maxOff = Math.max(maxOff, left + c.offsetWidth);
      if (c.classList.contains("branch-toggle")) n.buttonH = c.offsetHeight;
      else n[c.classList[0] + "H"] = c.offsetHeight;
    }
    insL = Math.min(insL, minOff);
    n.minOff = minOff; n.maxOff = maxOff;   /* 左右最外文字块缘（相对格左缘），供浮层侧端口 */
  }
  return insL;
}

const generationColumn = document.createElement("div");
generationColumn.id = "generation-column";
leftBar.setAttribute("aria-hidden", "true");
leftBar.append(generationColumn);

// 顶部藩文和纪年表共用细滚动条。滑块范围从 0 起，右起横排时对应负的 scrollLeft。
function addScrollBar(view, content, id, label, rtl = false) {
  const scrollbar = document.createElement("div");
  scrollbar.id = id + "-scrollbar";
  scrollbar.className = "slim-bar";
  function arrow(direction, text) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", text + label);
    button.setAttribute("aria-controls", view.id);
    button.addEventListener("click", () => view.scrollBy(direction * 40, 0));
    return button;
  }
  const slider = makeSlider(id + "-scroll", "橫向捲動" + label, view);
  if (rtl) slider.dir = "rtl";
  scrollbar.hidden = slider.disabled = true;
  scrollbar.append(arrow(-1, "向左捲動"), slider, arrow(1, "向右捲動"));
  view.after(scrollbar);
  const sync = () => syncSlider(slider, rtl ? -view.scrollLeft : view.scrollLeft);
  view.addEventListener("scroll", sync, { passive: true });
  const size = new ResizeObserver(() => {
    const width = view.clientWidth, full = view.scrollWidth;
    scrollbar.hidden = slider.disabled = full <= width;
    slider.max = String(full - width);
    if (full > width) slider.style.setProperty("--thumb-length", width / full * 100 + "%");
    sync();
  });
  size.observe(view);
  size.observe(content);
  return slider;
}

function makeSlider(id, label, target, vertical = false) {
  const slider = document.createElement("input");
  slider.id = id;
  slider.type = "range";
  slider.min = "0";
  slider.step = "any";
  slider.setAttribute("aria-label", label);
  slider.setAttribute("aria-orientation", vertical ? "vertical" : "horizontal");
  slider.setAttribute("aria-controls", target.id);
  slider.addEventListener("input", () => {
    if (vertical) target.scrollTop = slider.valueAsNumber;
    else target.scrollLeft = slider.dir === "rtl" ? -slider.valueAsNumber : slider.valueAsNumber;
  });
  return slider;
}
const panX = makeSlider("lineage-scroll", "橫向捲動世系圖", main);
const panY = makeSlider("lineage-scroll-y", "縱向捲動世系圖", main, true);
panX.className = panY.className = "lineage-slider";
bottomBar.append(panX);
document.body.append(panY);
panY.addEventListener("click", ev => ev.stopPropagation());
bottomBar.addEventListener("click", ev => ev.stopPropagation());

// 滚动时只同步代标及两轴位置；画板尺寸、收展或缩放变化时再量滚动范围。
function syncSlider(slider, value) {
  slider.valueAsNumber = value;
  const percent = slider.disabled ? 0 : slider.valueAsNumber / Number(slider.max) * 100;
  slider.style.setProperty("--progress", percent + "%");
  slider.setAttribute("aria-valuetext", Math.round(percent) + "%");
}
function syncScroll() {
  const x = main.scrollLeft, y = main.scrollTop;
  generationColumn.style.transform = "translateY(" + -y + "px)";
  syncSlider(panX, x);
  syncSlider(panY, y);
}
function updateScrollRange() {
  const maxX = Math.max(0, main.scrollWidth - main.clientWidth);
  const maxY = Math.max(0, main.scrollHeight - main.clientHeight);
  panX.max = String(maxX);
  panY.max = String(maxY);
  panX.disabled = !maxX;
  panY.disabled = !maxY;
  syncScroll();
}
main.addEventListener("scroll", syncScroll, { passive: true });
const sizeObserver = new ResizeObserver(updateScrollRange);
sizeObserver.observe(main);
sizeObserver.observe(board);

function layoutTree() {
  syncPeople();
  levelH.length = depths.length = levelTop.length = 0;
  generationColumn.replaceChildren();

  const insL = measureColumns();
  const GUARD = px("--lineage-guard");
  const padL = Math.max(12, GUARD - insL);          /* 版框左线 → 树最左字盒 */
  const padT = Math.max(PAD_TOP, GUARD);
  const padB = padT;

  /* 2. 竖排世系：辈分=行（上起，行＝全树深度），显示树同辈按子树宽横向展开；
     代标和题识在画板外，树区只需保留两端内边距。
     列半步方案（补位空列已废——「空洞」根除）：宽与列位同源——跨度恒为
     诸子列数之和（span = k·PITCH − GAP_X），父中心＝首末子中心均值，得落
     半列（m 取 .5，父悬两子列正中——经典树画），偶跨不再插空列凑整；
     兄弟跨度以列预算记账（c.S 累加）、互不重叠，宽度公式与列位同出 k——
     旧「人名覆盖」缺陷之根因（宽与列位不同源致同格双树、列位逆序）仍无从产生 */
  const ORIGIN = padL;
  const dRoot = shown[0];
  (function layoutCells(node) {
    const cs = node.childrenD;
    if (!cs.length) { node.k = 1; node.m = 0; node.w = COL_W; return; }
    let S = 0;
    for (const c of cs) { layoutCells(c); c.S = S; S += c.k; }   /* c.S＝此前兄弟的列数和 */
    // 太祖以上若只有一子有后代，无下支的兄弟可在本行紧邻此子。
    // 例如朱初二、朱初五、朱初十排在朱初一身旁，避免隔着整个明谱才接上朱四九。
    if (ancestryHeads.length && node.depth < GEN_ANCHOR) {
      const branches = cs.filter(c => c.childrenD.length);
      if (branches.length === 1) {
        const child = branches[0];
        const start = child.S + child.m - cs.indexOf(child);
        cs.forEach((c, i) => { if (c !== child) c.S = start + i; });
      }
    }
    const first = cs[0], last = cs[cs.length - 1];
    node.k = S;                                 /* 跨度＝诸子列数和，无补列 */
    // 明太祖与长子朱標同列。各藩向右延展时，父系开关仍靠近父兄，首屏能看见太子一支。
    node.m = node === firstPerson && ancestryHeads.length ? first.m : (first.S + first.m + last.S + last.m) / 2;
    node.w = node.k * PITCH - GAP_X;
  })(dRoot);
  (function placeX(node, x0) {
    for (const c of node.childrenD) placeX(c, x0 + c.S * PITCH);
    node.nx = x0 + node.m * PITCH + NAME_CX_OFF;
  })(dRoot, ORIGIN);
  /* 侧端口：该侧最外文字块外缘 ±4px 气口——浮层直连线紧贴其人而不划穿自身诸栏 */
  for (const n of shown) {
    n.portL = n.nx - NAME_CX_OFF + n.minOff - 4;
    n.portR = n.nx - NAME_CX_OFF + n.maxOff + 4;
  }

  /* 3. 行高与行顶（行间留走线道）；无显示节点的辈分不占行（行带/代标亦跳过），
     代标按真实辈序编号（第N代，@gen-first 锚在位则自锚辈起一号、其上诸辈
     不占代数），跳辈处留空不补号 */
  for (const n of shown) {
    levelH[n.depth] = Math.max(levelH[n.depth] || 0, n.nameH, n.posH, n.tiH, n.moH, n.rkH, n.jiH, n.zaiH);
  }
  // 各辈分别排印钮。同辈共用最高文字栏的底线，墨线、传位线从钮底起笔。
  const visibleHeads = [...heads].filter(head => !ancestryHeads.includes(head) && els.has(head));
  for (const head of visibleHeads) {
    const top = levelH[head.depth] + 10;
    const el = els.get(head);
    el.querySelector(".branch-toggle").style.top = top + "px";
    head.branchBottom = top + head.buttonH;
    el.style.height = head.branchBottom + "px";
  }
  for (const head of visibleHeads) levelH[head.depth] = Math.max(levelH[head.depth], head.branchBottom);
  for (let d = 0; d < levelH.length; d++) if (levelH[d]) depths.push(d);
  // 父系印钮置于各自名字上方，入线止于钮顶。上溯时第一代仍对齐朱元璋。
  const ancestrySpace = [];
  for (const head of ancestryHeads) {
    if (!els.has(head)) continue;
    const space = head.buttonH + 10;
    ancestrySpace[head.depth] = space;
    els.get(head).querySelector(".ancestry-toggle").style.top = -space + "px";
  }
  let acc = padT;
  for (const d of depths) {
    acc += ancestrySpace[d] || 0;
    levelTop[d] = acc;
    acc += levelH[d] + GAP_Y;
  }
  const boardH = acc - GAP_Y + padB;

  boardW = ORIGIN + dRoot.w + GUARD;

  /* 3b. 代标：逐辈竖排「第一代…」，与该辈行带垂直居中；
     锚上诸辈（@gen-first）整带留空白——不建 .gen 元素（用户定谳） */
  for (const d of depths) {
    const genNo = d + 1 - GEN_ANCHOR;
    if (genNo < 1) continue;
    const g = document.createElement("div");
    g.className = "gen";
    setWrapped(g, "第" + hanNum(genNo) + "代", true);
    g.style.top = "calc(" + (levelTop[d] + levelH[d] / 2) + "px * var(--tree-scale, 1))";
    generationColumn.appendChild(g);
  }

  /* 5. 连线：仅父子血缘墨线——每父一梳式正交墨线：父名底垂下至辈间廊道
     之横担（横担横贯其全部子列），各子自横担垂下收于名顶，无箭镞。
     帝位传承不画线（@throne 名单仅驱动位次与加粗）。墨线竖段只走辈间
     廊道与名顶上方间隙，不穿字盒。
     LINE_GAP：出线/入线两端与人名字盒之间的气口——线不触名，观感不连笔 */
  let inkPaths = "";
  (function draw(node) {
    const cs = node.childrenD;
    if (!cs.length) return;
    const y0    = lineStart(node);
    const railY = levelTop[node.depth] + levelH[node.depth] + GAP_Y / 2;
    let minX = Infinity, maxX = -Infinity;
    for (const c of cs) { minX = Math.min(minX, c.nx); maxX = Math.max(maxX, c.nx); }
    inkPaths += "M" + node.nx + " " + y0 + " V" + railY + " ";
    inkPaths += "M" + minX + " " + railY + " H" + maxX + " ";
    for (const c of cs) {
      const top = levelTop[c.depth] - (ancestryHeads.includes(c) ? ancestrySpace[c.depth] : 0);
      inkPaths += "M" + c.nx + " " + railY + " V" + (top - LINE_GAP) + " ";
      draw(c);
    }
  })(dRoot);

  /* 5b. 辈分行带：淡墨虚线矩形，横贯树区（树区左缘→右缘），
     上下缘自该行字盒区各内缩 6px，把行间道留给父子墨线横担 */
  let bandPaths = "";
  for (const d of depths) {
    const y1 = levelTop[d] - 6, y2 = levelTop[d] + levelH[d] + 6;
    bandPaths += "M" + ORIGIN + " " + y1 + " H" + (ORIGIN + dRoot.w) +
                 " V" + y2 + " H" + ORIGIN + " Z ";
  }

  svg.setAttribute("width", boardW);
  svg.setAttribute("height", boardH);
  svg.innerHTML =
    (bandPaths ? '<path class="band" d="' + bandPaths.trim() + '"/>' : "") +
    (inkPaths ? '<path class="ink" d="' + inkPaths.trim() + '"/>' : "");

  /* 6. 定位节点（名字中线对齐 nx） */
  for (const n of shown) {
    const d = els.get(n);
    d.style.left = (n.nx - NAME_CX_OFF) + "px";
    d.style.top = levelTop[n.depth] + "px";
  }
  board.style.width = boardW + "px";
  board.style.height = boardH + "px";
  svg.append(...focusPaths.values());
  inkEl = svg.querySelector("path.ink");
  resetRoutes();
  indexKeyboard();
  updateScrollRange();
}

function lineStart(n) { return levelTop[n.depth] + (n.branchBottom || n.nameH) + LINE_GAP; }

/* 7. 悬浮传位层（渐进增强：默认面无浮层）——hover 浮现、移开即净；
   点击钉住（再点同帝解除、点他帝改钉、点空白解除），钉住中 hover 不生效。
   路由（R1–R7）：
   R1 父死子继（继任＝前任之子）→ 复用父子墨线梳路（父垂→廊道横担→子垂），
      传位线覆描墨线，箭镞收于子名顶；
   R2 同辈非父子 → 侧端口水平直连（端口＝该侧最外文字块外缘＋4px 气口，
      不划穿自身诸栏），横跨淡影无妨；邻格侧口行程容不下箭镞时改梳形
      顶/底入（源顶/底出名柱→廊道横穿→目标顶/底入，R1 同形）；
      来回对双道按行高四分位均布（顺接走上四分位、回返走下四分位），
      单向一道居名字中线高；当选穿硬障或共享名单居间成员格者另备表尾
      「侧出→上辈廊→顶入」式（乙案，2026-11-02 用户定谳：侧出即拐向上、
      复用既有上辈廊横越、垂降目标顶端口入，绕开同辈夹名之格；穿无关
      淡者不触发、照口径 B 直连容忍；改选闸见 R7 注）；
   R3 跨辈非父子：继任在下＝单肘 L（侧出→顶入，或底出直降→侧入）；
      继任在上＝双肘（源侧端口出→水平→垂直→目标侧端口入）；
      两向另备侧出早升/早降侧入（侧出即于源格外短距处直升/直降，至
      目标行中线高横穿侧入，少折且不骑名柱）；
      源端出线非独侧出——亦得顶/底出，以转折少者优（见 R7）；
   R4 箭镞恒在受端端口、指向端口内；线与镞同色；
   R5 竖让：竖直段避开端点名柱上的父子墨线，收顶端口者（R1/R3a）除外。
      R3a 底出直降至目标行仅限源端没有可见子线、全程不穿人名时使用。
      R3b 之垂直段贴目标受侧文字块外缘外 18px（≥MIN_RUN，
      末段容得下箭镞），两不沾名柱；
   R6 跨让：同层浮层线互不相交、亦不穿不淡者——R3b 竖段所跨廊道内若同层
      有 R1 梳线横担，禁入区＝横担跨度向其两端各外扩一格宽（横担本身＋
      两端节点之格＋气口；落跨度内于廊道成 X，落两端格内穿其名栏），
      竖段入区即让至区外（源在区左取 lo−(COL_W/2+12)、右取 hi+(COL_W/2+12)）；
      无横担时仍守 R5 贴缘值。
   R7 避层与转折省：传位线不得穿越四人上下文（本边两端点除外）之字格，
      淡者仍可穿，唯同折数候补中以少穿淡者优（尽量不越淡影，软规则）。
      四人上下文＝{出线者前序、出线者、入线者、入线者后序}（pre/suc 取名单
      邻接，首尾缺省）；pre/suc 纵在当前层淡出亦恒视为不可穿硬障——
      路线只依赖边自身，悬停任一端点皆同形（连线存在期间不变）。
      每边生成候补序列——
      首位恒标准路由；备选者源端得顶/底出名柱（底出降本辈廊道、顶出升上辈
      廊道，免穿自身字格），廊道横穿后垂降目标顶/底端口或折回侧端口
      （R3a 底出与 R1 同形之梳路；R2 邻格梳形顶/底入；R3b 顶出→目标行
      上廊→顶入；R3 侧出早升/早降→至目标行中线高横穿侧入）；
      侧出者附侧翼竖段两档（字格外 12px / 格外一格宽）；同辈边表尾另附
      「侧出→上辈廊→顶入」两档（乙案 2026-11-02：复用既有上辈廊 railUp，
      与 R3a/R2 顶出式同廊高，叠行风险系用户知情定谳、clean 校验兜底；
      改选闸在 routeOne——仅当选穿硬障/共享名单居间成员格（被越过的同链
      继任者）或无解回退，且本廊式全净零穿名方改选；穿无关淡者不触发，
      当选零穿名者一概不扰）。
      候补逐段校验（穿障字格、与已画线相交、共线叠行或挤占箭镞均出局；唯同父兄弟
      继任梳路之共轴出口段天生共干，叠不算重描——共干豁免，2026-10-14
      用户定谳），洁净者中
      取转折最少，同折取少穿淡者，再同先列者优；末段行程不足 MIN_RUN（容不下箭镞）者
      降为次选，仅在无合格者时用；R1 梳路天生无穿，先画作底供后线避让；
      全部落选则回退标准路由并告警。
   全局定算：首屏后按规范序（R1 梳路先、余按全局边序）分批路由，每边
      存路。互避 taken 依此序累积；提前悬停或钉住时按同一顺序补算到所需边。
   淡出仅人员：无关者 .dim 半透明，墨线整条退 0.35 作背景，行带/代标不淡 */
// 每级一条路径，线和箭头共用描边。先画低级，父子共干重合部分保留较高级的颜色。
const focusPaths = new Map();
const focusLevels = new Set([1, ...focusEdges.map(e => e.level)]);
for (const level of [...focusLevels].sort((a, b) => b - a)) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("class", "focus");
  path.dataset.level = level;
  focusPaths.set(level, path);
}
function drawFocusLines(edges) {
  for (const [level, path] of focusPaths) {
    path.setAttribute("d", edges.filter(e => e.level === level).map(e => e.d).join(" "));
  }
}
let inkEl;
const arrowD = function (x, y) {   /* 下向尖：收于顶端口 */
  return " M" + (x - 5) + " " + (y - 7) + " L" + x + " " + y + " L" + (x + 5) + " " + (y - 7);
};
const arrowR = function (x, y) {   /* 右向尖：收于左端口 */
  return " M" + (x - 7) + " " + (y - 5) + " L" + x + " " + y + " L" + (x - 7) + " " + (y + 5);
};
const arrowL = function (x, y) {   /* 左向尖：收于右端口 */
  return " M" + (x + 7) + " " + (y - 5) + " L" + x + " " + y + " L" + (x + 7) + " " + (y + 5);
};
const arrowU = function (x, y) {   /* 上向尖：收于底端口 */
  return " M" + (x - 5) + " " + (y + 7) + " L" + x + " " + y + " L" + (x + 5) + " " + (y + 7);
};
const nameMidY = function (n) { return levelTop[n.depth] + n.nameH / 2; };
/* R2 道高：单向一道居名字中线；来回对双道按行高四分位布道——
   顺接（lane<0）走上四分位、回返（lane>0）走下四分位，两道均分行带 */
const laneY = function (e, n) {
  if (!e.lane) return nameMidY(n);
  const t = levelTop[n.depth], h = levelH[n.depth];
  return e.lane < 0 ? t + h / 4 : t + 3 * h / 4;
};
const routeEdge = function (e, runs) {
  const a = e[0], b = e[1];
  runs = runs || [];
  if (b.parentD === a) {                        /* R1 父死子继：复用墨线梳路 */
    const railY = levelTop[a.depth] + levelH[a.depth] + GAP_Y / 2;
    const yA = lineStart(a);
    const yB = levelTop[b.depth] - LINE_GAP;
    return "M" + a.nx + " " + yA + " V" + railY + " H" + b.nx + " V" + yB + arrowD(b.nx, yB);
  }
  if (a.depth === b.depth) {                    /* R2 同辈非父子：侧端口水平直连 */
    const y = laneY(e, a);
    if (a.nx < b.nx) return "M" + a.portR + " " + y + " H" + b.portL + arrowR(b.portL, y);
    return "M" + a.portL + " " + y + " H" + b.portR + arrowL(b.portR, y);
  }
  if (b.depth > a.depth) {                      /* R3a 继任在下：侧出→水平→顶入 */
    const yB = levelTop[b.depth] - LINE_GAP;
    if (b.nx === a.nx) {                        /* 同柱正下退化（如祖→孙隔代继，成皋 載垸→常㳛 例）：
                                                   侧口出线之横段必回穿自身字格（端点豁免致 R7 不拦、
                                                   折少反胜），多出一段骑名横担——改沿 R1 梳路轴底出
                                                   直降顶入（朱覆墨重描、零横段）2026-10-16 */
      const yA = lineStart(a);
      return "M" + a.nx + " " + yA + " V" + yB + arrowD(a.nx, yB);
    }
    const y = nameMidY(a);
    const sx = b.nx > a.nx ? a.portR : a.portL;
    return "M" + sx + " " + y + " H" + b.nx + " V" + yB + arrowD(b.nx, yB);
  }
  {                                             /* R3b 继任在上：侧出→水平→垂直→侧入（R5 竖让、R6 跨让） */
    const yS = nameMidY(a), yT = nameMidY(b);
    const right = b.nx > a.nx;
    let vx = right ? b.portL - 18 : b.portR + 18;
    for (const r of runs) {                     /* R6：竖段让出同层 R1 横担禁入区（跨度＋两端格宽） */
      const pad = NAME_CX_OFF + 12;
      if (r.c >= b.depth && r.c < a.depth && vx >= r.lo - pad && vx <= r.hi + pad)
        vx = a.nx < r.lo ? r.lo - pad : r.hi + pad;
    }
    if (right) return "M" + a.portR + " " + yS + " H" + vx + " V" + yT + " H" + b.portL + arrowR(b.portL, yT);
    return "M" + a.portL + " " + yS + " H" + vx + " V" + yT + " H" + b.portR + arrowL(b.portR, yT);
  }
};
/* ---- R7 避层：候选生成与逐段校验（规则详上注 R7） ---- */
const railYOf = function (d) { return levelTop[d] + levelH[d] + GAP_Y / 2; };
const cellH = function (n) { return n.branchBottom || Math.max(n.nameH, n.posH, n.tiH, n.rkH, n.moH, n.jiH, n.zaiH); };
const obsRect = function (n) {   /* 字格：横＝侧端口跨度（含 4px 气口），纵＝行顶至其最深栏底 */
  return { l: n.portL, r: n.portR, t: levelTop[n.depth] - 2,
           b: levelTop[n.depth] + cellH(n) + 2 };
};
const routeSegs = function (d) {   /* 箭镞的两笔 L 只记入末段的避让范围，不计入折数。 */
  const segs = [];
  let x = 0, y = 0;
  for (const cmd of d.match(/[MHVL][^MHVL]*/g) || []) {
    const op = cmd.charAt(0), v = cmd.slice(1).trim().split(/[\s,]+/).map(Number);
    if (op === "M") { x = v[0]; y = v[1]; }
    else if (op === "H") { segs.push({ o: "H", y: y, x1: Math.min(x, v[0]), x2: Math.max(x, v[0]) }); x = v[0]; }
    else if (op === "V") { segs.push({ o: "V", x: x, y1: Math.min(y, v[0]), y2: Math.max(y, v[0]) }); y = v[0]; }
    else if (op === "L") {
      const end = segs[segs.length - 1];
      const box = end.arrow || (end.arrow = { l: x, r: x, t: y, b: y });
      x = v[0]; y = v[1];
      box.l = Math.min(box.l, x); box.r = Math.max(box.r, x);
      box.t = Math.min(box.t, y); box.b = Math.max(box.b, y);
    }
  }
  return segs.filter(function (s) { return (s.o === "H" ? s.x2 - s.x1 : s.y2 - s.y1) > 0.5; });
};
const R7_EPS = 2;
const MIN_RUN = 16;   /* 收端段最短行程：箭镞长 7，过短即吞杆（七栏君主邻格侧口仅 8px）——与 R1/R3a 末垂 18px 同标 */
const segHits = function (s, r, inset = R7_EPS) {   /* 字格边缘容差内可走线，箭镞则向外留白。 */
  return s.o === "H" ? (s.y > r.t + inset && s.y < r.b - inset && s.x1 < r.r - inset && s.x2 > r.l + inset)
                     : (s.x > r.l + inset && s.x < r.r - inset && s.y1 < r.b - inset && s.y2 > r.t + inset);
};
const segsCross = function (s1, s2) {   /* H×V 相交（严格内部；端点相触、平行叠行不计） */
  const h = s1.o === "H" ? s1 : s2, v = s1.o === "H" ? s2 : s1;
  if (h.o !== "H" || v.o !== "V") return false;
  return v.x > h.x1 + R7_EPS && v.x < h.x2 - R7_EPS && h.y > v.y1 + R7_EPS && h.y < v.y2 - R7_EPS;
};
const segsOverlap = function (s1, s2) {
  // 同侧进出时，入线和出线谁先排都有可能。两边均须让出箭翼和笔画宽度。
  if ((s1.arrow && segHits(s2, s1.arrow, -R7_EPS)) ||
      (s2.arrow && segHits(s1, s2.arrow, -R7_EPS))) return true;
  if (s1.o !== s2.o) return false;
  return s1.o === "H"
    ? (Math.abs(s1.y - s2.y) <= R7_EPS && Math.min(s1.x2, s2.x2) - Math.max(s1.x1, s2.x1) > R7_EPS)
    : (Math.abs(s1.x - s2.x) <= R7_EPS && Math.min(s1.y2, s2.y2) - Math.max(s1.y1, s2.y1) > R7_EPS);
};
/* 候选序列：首位恒标准路由；后附诸备选变体——源端非独侧出，亦得顶/底出
   名柱经辈间廊道横穿（底出配本辈下廊、顶出配上辈上廊，免穿自身字格）；
   同层边另附梳形顶/底入两式（邻格专备，见 R2）；侧出者附侧翼竖段两档
   （字格外 12px / 格外一格宽）与早升/早降侧入（R3，侧出即升/降至
   目标行中线高横穿侧入）、晚升/晚降侧入（竖段改贴目标受缘外两档，
   长横先行——与早式同折而得零穿者，2026-10-18 补族）。当选以洁净候补中转折最少、末段行程
   ≥ MIN_RUN 者（同折取少穿淡者，再同先列者优，标准路由天然同数即胜） */
const routeCandidates = function (e, runs) {
  const a = e[0], b = e[1];
  const cands = [routeEdge(e, runs)];
  if (b.parentD === a) return cands;            /* R1 梳路：廊道天生无穿，单候选即足 */
  const FLANKS = [12, NAME_CX_OFF + 12];
  const right = b.nx > a.nx, sgn = right ? 1 : -1;
  const yBt = levelTop[b.depth] - LINE_GAP;
  const topIn = " H" + b.nx + " V" + yBt + arrowD(b.nx, yBt);   /* 廊道横穿→垂降顶入 */
  const yBot = lineStart(a);                                    /* 源底出口（名柱，R1 同式） */
  const yTop = levelTop[a.depth] - LINE_GAP;                    /* 源顶出口（名柱） */
  const railDn = railYOf(a.depth);
  // 父系收起后，显示树根仍有原谱辈序，但上方已没有可供走线的父辈行。
  const railUp = a.parentD ? railYOf(a.parentD.depth) : null;
  if (a.depth === b.depth) {                    /* R2 同辈：绕行折回目标侧端口入 */
    const yA = laneY(e, a), yB = laneY(e, b);
    const out = right ? a.portR : a.portL, inn = right ? b.portL : b.portR;
    const tail = " V" + yB + " H" + inn + (right ? arrowR(inn, yB) : arrowL(inn, yB));
    /* 梳形直达（邻格专备）：侧口行程容不下箭镞、或中行有阻时，源底出降本廊／
       顶出升上廊横穿，目标底入（上向箭）／顶入——与 R1 同形，末垂 ≥18px */
    const yBotB = levelTop[b.depth] + cellH(b) + LINE_GAP;   /* 目标底端口 */
    cands.push("M" + a.nx + " " + yBot + " V" + railDn + " H" + b.nx + " V" + yBotB + arrowU(b.nx, yBotB));
    if (railUp !== null)
      cands.push("M" + a.nx + " " + yTop + " V" + railUp + " H" + b.nx + " V" + yBt + arrowD(b.nx, yBt));
    FLANKS.forEach(function (off) {
      const x2 = inn - sgn * off;
      cands.push("M" + a.nx + " " + yBot + " V" + railDn + " H" + x2 + tail);   /* 底出 */
      if (railUp !== null)
        cands.push("M" + a.nx + " " + yTop + " V" + railUp + " H" + x2 + tail); /* 顶出 */
      [railDn, railUp].forEach(function (ry) {                                   /* 侧出贴翼 */
        if (ry === null) return;
        cands.push("M" + out + " " + yA + " H" + (out + sgn * off) + " V" + ry + " H" + x2 + tail);
      });
    });
    /* 侧出→上辈廊→顶入（候补表尾追加，2026-11-02 用户定谳乙案，朱聿鍵→朱聿鐭
       穿朱聿鏼 例；廊高定谳更正同日：复用既有上辈廊，专用廊 railUp−12 案作废）：
       侧出即拐向上，横跑与 R3a/R2 顶出式同廊（railUp，GAP_Y 52 带中线，居父格
       底缘下 24px 不骑字格；末降 18px ≥ MIN_RUN 容箭镞），垂降目标顶端口入，
       绕开同辈夹名之格。叠行风险系用户知情定谳（廊道数不增）：与同廊他式横担
       之叠行判（Δ≤2 交叠即拒）由 clean 校验兜底，拒则本式不触发。
       触发＝前诸式皆不适用或当选者穿硬障/共享名单居间成员格（routeOne
       乙案改选闸，收紧定谳同日：穿无关淡者不触发；表尾追加不扰既有当选
       ——甲案同法先例） */
    if (railUp !== null) {
      cands.ownFrom = cands.length;
      FLANKS.forEach(function (off) {
        cands.push("M" + out + " " + yA + " H" + (out + sgn * off) + " V" + railUp + topIn);
      });
    }
  } else if (b.depth > a.depth) {               /* R3a 继任在下 */
    const sx = right ? a.portR : a.portL, yA = nameMidY(a);
    /* 侧出早降侧入（与 R3b 早升对称）：侧出即于源格外短距处直降，
       至目标行中线高横穿侧入 */
    const yT = nameMidY(b), inn = right ? b.portL : b.portR;
    const arrS = right ? arrowR(inn, yT) : arrowL(inn, yT);
    // 下方无子线时可从名柱底部直降，再横向侧入。末段须朝向目标且容得下箭镞。
    if (!a.childrenD.length && (inn - a.nx) * sgn >= MIN_RUN) {
      cands.bottomSide = cands.length;
      cands.push("M" + a.nx + " " + yBot + " V" + yT + " H" + inn + arrS);
    }
    FLANKS.forEach(function (off) {
      cands.push("M" + sx + " " + yA + " H" + (sx + sgn * off) + " V" + yT + " H" + inn + arrS);
    });
    /* 晚降侧入（与 R3b 贴目标受缘竖段对称）：长横先行越过障碍，竖段贴
       目标受缘外短距处直降，短横即入——与早降同折；早降骑淡名时此式
       零穿即胜（見潚→祐橺 穿祐欘/祐棿 例，2026-10-18 用户定谳补族） */
    FLANKS.forEach(function (off) {
      cands.push("M" + sx + " " + yA + " H" + (inn - sgn * off) + " V" + yT + " H" + inn + arrS);
    });
    cands.push("M" + a.nx + " " + yBot + " V" + railDn + topIn);   /* 底出梳路（与 R1 同形） */
    FLANKS.forEach(function (off) {
      [railDn, railUp].forEach(function (ry) {                      /* 侧出贴翼 */
        if (ry === null) return;
        cands.push("M" + sx + " " + yA + " H" + (sx + sgn * off) + " V" + ry + topIn);
      });
    });
    if (railUp !== null)
      cands.push("M" + a.nx + " " + yTop + " V" + railUp + topIn);   /* 顶出→上辈廊→顶入（R2/R3b 既有式补入 R3a，2026-10-30 用户定谳甲案） */
  } else if (b.parentD) {                       /* R3b 继任在上 */
    const sx = right ? a.portR : a.portL, yS = nameMidY(a), yT = nameMidY(b);
    const ryB = railYOf(b.parentD.depth);       /* 目标行上廊 */
    const inn = right ? b.portL : b.portR;
    const arr = right ? arrowR(inn, yT) : arrowL(inn, yT);
    /* 侧出早升侧入：侧出即于源格外短距处直升，至目标行中线高横穿侧入——
       比顶入变体少折且不骑名柱（如 圉→重耳 之理想路） */
    FLANKS.forEach(function (off) {
      cands.push("M" + sx + " " + yS + " H" + (sx + sgn * off) + " V" + yT + " H" + inn + arr);
    });
    cands.push("M" + a.nx + " " + yTop + " V" + ryB + topIn);      /* 顶出→上廊→顶入 */
    FLANKS.forEach(function (off) {
      const x2 = inn - sgn * off;
      cands.push("M" + a.nx + " " + yBot + " V" + railDn + " H" + x2 + " V" + yT + " H" + inn + arr);   /* 底出→下廊→侧入 */
      cands.push("M" + sx + " " + yS + " H" + (sx + sgn * off) + " V" + ryB + topIn);                   /* 侧出贴翼→顶入 */
    });
    let vx = right ? b.portL - 18 : b.portR + 18;   /* 贴目标受缘竖段（R5/R6 让法同式，18＝末段容箭） */
    for (const r of runs) {
      const pad = NAME_CX_OFF + 12;
      if (r.c >= b.depth - 1 && r.c < a.depth && vx >= r.lo - pad && vx <= r.hi + pad)
        vx = a.nx < r.lo ? r.lo - pad : r.hi + pad;
    }
    cands.push("M" + sx + " " + yS + " H" + vx + " V" + ryB + topIn);
  }
  return cands;
};
/* 长卷按字格左缘排序。由候选横跨范围和最大格宽圈定可能穿过的字格，
   每格至多计一次，端点豁免；pre/suc 硬障在计数前已由 clean 排除。 */
function makeDimCounter(rects) {
  const byLeft = [...rects.values()].sort(function (a, b) { return a.l - b.l; });
  let maxWidth = 0;
  for (const r of byLeft) maxWidth = Math.max(maxWidth, r.r - r.l);
  return function (e, segs) {
    let left = Infinity, right = -Infinity;
    for (const s of segs) {
      left = Math.min(left, s.o === "H" ? s.x1 : s.x);
      right = Math.max(right, s.o === "H" ? s.x2 : s.x);
    }
    let lo = 0, hi = byLeft.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (byLeft[mid].l < left - maxWidth) lo = mid + 1;
      else hi = mid;
    }
    let count = 0;
    for (let i = lo; i < byLeft.length && byLeft[i].l <= right; i++) {
      const r = byLeft[i];
      if (r === rects.get(e[0]) || r === rects.get(e[1])) continue;
      for (const s of segs) {
        if (segHits(s, r)) { count++; break; }
      }
    }
    return count;
  };
}
/* R7 选录：候补逐段校验取首个洁净者——正选须末段行程 ≥ MIN_RUN，
   次选洁净而末段短者兜底，全败回退标准路由并告警 */
const routeOne = function (e, runs, taken, obs, countDim, midObs) {
  const cands = routeCandidates(e, runs);
  const ownFrom = cands.ownFrom === undefined ? Infinity : cands.ownFrom;   /* 乙案上辈廊式段起点（表尾） */
  let pick = null, pickTurns = Infinity, pickDim = Infinity;   /* 正选：洁净且末段行程 ≥ MIN_RUN */
  let soft = null, softTurns = Infinity, softDim = Infinity;   /* 次选：洁净但末段短（聊胜穿格/无解） */
  let own = null, ownTurns = Infinity;                         /* 乙案：上辈廊式段中全净（零穿名）少折者 */
  for (let i = 0; i < cands.length; i++) {
    const segs = routeSegs(cands[i]);
    const turns = segs.length - 1;            /* 转折数＝段数减一 */
    const clean =
      obs.every(function (r) { return segs.every(function (s) { return !segHits(s, r); }); }) &&
      taken.every(function (s2) { return segs.every(function (s) { return !segsCross(s, s2) && !segsOverlap(s, s2); }); });
    if (!clean) continue;
    if (cands.length === 1) return { d: cands[i], segs: segs };
    const fin = segs[segs.length - 1];
    const run = fin.o === "H" ? fin.x2 - fin.x1 : fin.y2 - fin.y1;
    /* 已不能胜出的候选免扫淡者；乙案表尾仍须独立择零穿名者。 */
    if (run >= MIN_RUN) {
      if (i < ownFrom && (turns > pickTurns || (turns === pickTurns && pickDim === 0))) continue;
    } else if (pick || turns > softTurns || (turns === softTurns && softDim === 0)) continue;
    const dimN = countDim(e, segs);
    if (i === cands.bottomSide && dimN) continue;   /* 直降及目标行横穿均不得压到淡出的人名 */
    /* 口径 B：少折优先，同折数取少穿淡者，再同先列者优（标准路由天然保位） */
    if (run >= MIN_RUN) {
      if (turns < pickTurns || (turns === pickTurns && dimN < pickDim))
        { pick = { d: cands[i], segs: segs }; pickTurns = turns; pickDim = dimN; }
      if (i >= ownFrom && dimN === 0 && turns < ownTurns)
        { own = { d: cands[i], segs: segs }; ownTurns = turns; }   /* 乙案候补记账 */
    } else if (turns < softTurns || (turns === softTurns && dimN < softDim)) {
      soft = { d: cands[i], segs: segs }; softTurns = turns; softDim = dimN;
    }
  }
  if (!pick) pick = soft;                     /* 同数先列者优，标准路由天然保位 */
  if (!pick) {
    console.warn("[lineage] R7 绕行无解，回退标准路由：", e[0].name + "→" + e[1].name);
    pick = { d: cands[0], segs: routeSegs(cands[0]) };
  }
  /* 乙案改选（2026-11-02 用户定谳，同日收紧触发）：当选者穿硬障或「共享
     名单居间成员」之格（被越过的同链继任者，midObs）或系无解回退，而上辈
     廊式有全净候补 → 改选之；穿无关淡者不触发（口径 B 淡穿容忍、少折优先，
     朱壽鋐→朱壽鏞 穿朱壽鋮 復直连例）。当选零穿名者一概不扰（表尾追加＋
     此闸双保险，甲案最小扰动同旨） */
  if (own) {
    const hit = function (rs) { return pick.segs.some(function (s) { return rs.some(function (r) { return segHits(s, r); }); }); };
    if (hit(obs) || hit(midObs)) pick = own;
  }
  return pick;
};
/* 全局定算：每边路线在此一次定讫、不随焦点变化（连线存在期间不变）。
   硬障＝四人上下文{pre,源,靶,suc}除端点；软障＝四人集外全部 shown 人物；
   互避 taken 依规范序（R1 梳路先、余按全局边序）累积——惟同屏方能互碍，
   两边共现仅当同悬一端点，故 taken 只取与本边共端点之先路由边 */
function* routeInOrder() {
  const order = focusEdges.filter(e => els.has(e[0]) && els.has(e[1])).sort(function (x, y) {
    return (y[1].parentD === y[0] ? 1 : 0) - (x[1].parentD === x[0] ? 1 : 0);
  });
  const runs = [];
  order.forEach(function (e) {
    if (e[1].parentD === e[0]) runs.push({ c: e[0].depth, lo: Math.min(e[0].nx, e[1].nx), hi: Math.max(e[0].nx, e[1].nx) });
  });
  const rects = new Map(shown.map(n => [n, obsRect(n)]));
  const countDim = makeDimCounter(rects);
  const routed = new Map();                     /* 已定算边 → 线段 */
  for (const e of order) {
    const obs = [];
    for (const n of [e.pre, e.suc]) {
      if (rects.has(n) && n !== e[0] && n !== e[1]) obs.push(rects.get(n));
    }
    const taken = [];
    const adjacent = new Set([...focusInc.get(e[0]), ...focusInc.get(e[1])]);
    for (const prev of adjacent) {
      const segs = routed.get(prev);
      if (!segs) continue;
      /* 共干豁免（2026-10-14 用户定谳）：同父兄弟继任之父死子继梳路，
         出口段（名柱底垂降廊道）天生共轴同迹——两条传位线重合观感即一干
         分叉（与墨梳同形），不计为重描。已路由边之出口段（首段、须为
         父柱轴上之 V）不入本边互避；余段照常 */
      const frat = prev[0] === e[0] && prev[1].parentD === prev[0] && e[1].parentD === e[0];
      segs.forEach(function (s, si) {
        if (frat && si === 0 && s.o === "V" && s.x === prev[0].nx) return;
        taken.push(s);
      });
    }
    /* 乙案收紧触发：居间成员格视同硬障（穿之方改绕），无关淡者穿直容忍 */
    const midObs = e.mids.map(m => rects.get(m)).filter(Boolean);
    const pick = routeOne(e, runs, taken, obs, countDim, midObs);
    routed.set(e, pick.segs);
    e.d = pick.d;
    yield;
  }
}
/* 空闲预计算和交互共用游标，既不重算，也不随悬停顺序改变避让结果。 */
let routes, warming = false;
function resetRoutes() {
  drawFocusLines([]);
  focusInc.clear();
  for (const e of focusEdges) {
    e.d = undefined;
    if (!els.has(e[0]) || !els.has(e[1])) continue;
    for (const n of e) {
      if (!focusInc.has(n)) focusInc.set(n, []);
      focusInc.get(n).push(e);
    }
  }
  // 重排时丢弃旧坐标，已排队的空闲回调改用新迭代器。
  routes = routeInOrder();
  if (focusInc.size && !warming) {
    warming = true;
    requestAnimationFrame(scheduleRoutes);
  }
}
function ensureRoutes(edges) {
  for (const e of edges) {
    while (e.d === undefined) {
      if (routes.next().done) return;
    }
  }
}
function scheduleRoutes() {
  if (window.requestIdleCallback) window.requestIdleCallback(warmRoutes, { timeout: 250 });
  else setTimeout(warmRoutes, 16);
}
function warmRoutes(deadline) {
  const until = performance.now() + 5;
  do {
    if (routes.next().done) { warming = false; return; }
  } while (performance.now() < until && (!deadline || deadline.timeRemaining() > 1));
  scheduleRoutes();
}
let hovered = null, pinned = null;
const applyFocus = function (node) {
  if (!node) {
    for (const n of shown) els.get(n).classList.remove("dim");
    inkEl.style.opacity = "";
    drawFocusLines([]);
    return;
  }
  const edges = focusInc.get(node) || [];
  ensureRoutes(edges);
  const keep = new Set([node]);                 /* 不淡出＝悬停者＋所显边之另一端 */
  edges.forEach(function (e) { keep.add(e[0]); keep.add(e[1]); });
  for (const n of shown) els.get(n).classList.toggle("dim", !keep.has(n));
  inkEl.style.opacity = "0.35";
  drawFocusLines(edges);
};
function bindPerson(n, el) {
  el.addEventListener("click", function () { kSet(n, false); setHash(n); });
  if (fiefBar) {
    el.addEventListener("mouseenter", function () {
      fiefHover = n;
      if (pinned) return;
      // 移向顶部时可能掠过其他人物，稍作停留才替换正在阅读的长文。
      if (!fiefSlider.disabled && fiefOf.get(n) !== fiefShown)
        fiefTimer = setTimeout(syncFief, 120);
      else syncFief();
    });
    el.addEventListener("mouseleave", function () {
      clearTimeout(fiefTimer);
      if (fiefHover !== n) return;
      fiefHover = null;
      // 可滚动的预览跨过谱面空白保留，直至停在别的人物上或主动关闭。
      if (!pinned && fiefSlider.disabled) syncFief();
    });
  }
  if (!hoverables.has(n)) return;
  el.classList.add("hov");
  el.addEventListener("mouseenter", function () { hovered = n; if (!pinned) applyFocus(n); });
  el.addEventListener("mouseleave", function () { hovered = null; if (!pinned) applyFocus(null); });
  el.addEventListener("click", function (ev) {
    ev.stopPropagation();
    pinned = (pinned === n) ? null : n;
    applyFocus(pinned || hovered);
    syncFief();   /* 藩信息行与钉住联动进退（2026-10-22 定谳；syncFief 见下节，事件晚发无 TDZ 之虞） */
  });
}
function releasePin(preview = null) {
  if (pinned) { pinned = null; applyFocus(hovered); }
  fiefHover = preview;
  syncFief();
}
document.addEventListener("click", function (ev) {
  // 未列入传位名单的人物仍可点选查看藩文，点空白处则清除预览。
  releasePin(elOwner.get(ev.target.closest?.(".node")));
});

/* ── 藩信息行接线（2026-10-22 用户定谳，解析/建体见「藩信息行」节） ──
   悬浮＝预览：藩属全节点皆挂（含名单外宗室——传位层悬浮只挂名单成员，
   此处另挂全树，同元素并存不悖）；钉住＝复用传位层 pinned（联动进退：
   钉住/点空白/Esc 处皆已补 syncFief）；检索定位联动（locate 写 fiefHover，
   名单外宗室亦同）。优先 pinned > fiefHover，皆无则空行（行高常驻，
   上框在卷首和浏览途中使用相同的字级与行高）。 */
let fiefHover = null;                 /* 信息条当前关注之人（悬浮或检索定位所写） */
let fiefTimer;
/* 藩条句号归底（2026-10-24 用户定谳「句号居中」）：文悦 U+3002 字形墨域
   0.28..0.48em（em 盒居中系该库设计本相，竖排语境无碍），横排行条观之
   浮中；常体句号墨底坐基线（宋体实测 −0.004em）。setWrapped 将句号归
   市文 run（文悦子集在册字），故后置遍历文本节点裹 span.jd，css 相对
   下沉 0.28em 令墨底归线（em 相对，自然/钉两态自适） */
const wrapFiefDots = function (el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const tn of nodes) {
    if (!tn.nodeValue.includes("。")) continue;
    const frag = document.createDocumentFragment();
    tn.nodeValue.split("。").forEach(function (part, i) {
      if (i > 0) {
        const s = document.createElement("span");
        s.className = "jd"; s.textContent = "。";
        frag.appendChild(s);
      }
      if (part) frag.appendChild(document.createTextNode(part));
    });
    tn.replaceWith(frag);
  }
};
let fiefShown = null;                 /* 已渲之藩（memo：同藩不重渲，支内悬浮频繁） */
const syncFief = function () {
  if (!fiefBar) return;
  clearTimeout(fiefTimer);
  const t = pinned || fiefHover;
  const f = (t && fiefOf.get(t)) || null;
  if (f === fiefShown) return;
  fiefShown = f;
  // 未滚动时不写 scrollLeft，避免人物刚高亮就触发全谱重排。
  if (!fiefSlider.disabled && fiefSlider.valueAsNumber > 0) {
    fiefBar.scrollLeft = 0;
    syncSlider(fiefSlider, 0);
  }
  if (!f) {
    fiefNameEl.textContent = ""; fiefTxtEl.textContent = "";
    fiefBar.title = "";
    return;
  }
  fiefBar.title = f.text;             /* 原生 tooltip 恒备全文（钉住态截断时悬停信息条自览） */
  if (f.text.startsWith(f.name)) {    /* 显示串以藩名开头 → 首段析出墨重；否则全串入文段 */
    setWrapped(fiefNameEl, f.name, false);
    setWrapped(fiefTxtEl, f.text.slice(f.name.length), false);
  } else {
    fiefNameEl.textContent = "";
    setWrapped(fiefTxtEl, f.text, false);
  }
  wrapFiefDots(fiefNameEl); wrapFiefDots(fiefTxtEl);
};


/* ── 键盘导航（渐进增强，2026-10-15；引擎全生成、壳零改） ─────────────
   漫游 tabindex：tab 序中恒只一个节点（当前焦点人，初态＝首屏人物，locate
   定位时顺带移就）。入板后方向键走板——↑＝父（上辈）、↓＝横向最近之子
   （下辈；无子则落下一非空辈分横距最近者，辈分步走不断头）、←→＝同辈
   相邻（按名字中线序，即「列」）；Enter/空格＝点击该节点同效（深链回写；
   君主加钉传位层、再按解除）；Esc＝解除钉住（同点空白）。
   焦点框走 CSS :focus-visible（键盘驱动之 focus() 命中、鼠标点击不扰），
   朱色虚线圈名字栏——与 found 朱晕（定位闪）判然：一为「人在哪」、
   一为「找着了谁」。触屏/无键盘端零感知（无焦点即无框，节点不添噪） */
const byDepthX = new Map();   /* 辈分 → 该辈节点按名字中线横序（「列」序） */
let kCur = firstPerson;
function indexKeyboard() {
  byDepthX.clear();
  for (const n of shown) {
    if (!byDepthX.has(n.depth)) byDepthX.set(n.depth, []);
    byDepthX.get(n.depth).push(n);
  }
  byDepthX.forEach(row => row.sort((a, b) => a.nx - b.nx));
  while (!els.has(kCur) && branchOf.has(kCur)) kCur = branchOf.get(kCur);
  els.get(kCur).tabIndex = 0;
}
const kSet = function (n, doFocus) {   /* 移漫游制表位；doFocus 则真移焦并滚入视口 */
  if (!n) return;
  if (kCur && kCur !== n) els.get(kCur).tabIndex = -1;
  kCur = n;
  const el = els.get(n);
  el.tabIndex = 0;
  if (doFocus) {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
};
const nearestByX = function (row, x) {   /* 行内横距最近者 */
  let t = row[0];
  for (const m of row) if (Math.abs(m.nx - x) < Math.abs(t.nx - x)) t = m;
  return t;
};
board.addEventListener("keydown", function (ev) {
  if (ev.target.matches(".branch-toggle")) return;  /* 按钮保留原生回车、空格 */
  const el = ev.target.closest && ev.target.closest(".node");
  if (!el) return;
  const n = elOwner.get(el);
  if (!n) return;
  if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); el.click(); return; }
  if (ev.key === "Escape") { releasePin(); return; }
  let t = null;
  if (ev.key === "ArrowUp") {
    t = (n.parentD && n.parentD.name) ? n.parentD : null;
  } else if (ev.key === "ArrowDown") {
    if (n.childrenD.length) {
      t = nearestByX(n.childrenD, n.nx);
    } else {
      let nd = -1;
      for (const d of depths) if (d > n.depth) { nd = d; break; }   /* depths 升序：首个更深非空辈 */
      if (nd >= 0) t = nearestByX(byDepthX.get(nd), n.nx);
    }
  } else if (ev.key === "ArrowLeft" || ev.key === "ArrowRight") {
    const row = byDepthX.get(n.depth) || [];
    t = row[row.indexOf(n) + (ev.key === "ArrowRight" ? 1 : -1)] || null;
  } else return;
  if (t) { ev.preventDefault(); kSet(t, true); }
});

function toggleBranch(head, button) {
  const before = button.getBoundingClientRect();
  if (!collapsed.delete(head)) {
    collapsed.add(head);
    // 直接收回太祖一层后，下次从朱世珍重新逐级上溯。各藩开合状态独立保留。
    if (head === firstPerson && ancestryHeads.includes(head.parent)) collapsed.add(head.parent);
  }
  hovered = pinned = fiefHover = null;
  layoutTree();
  applyFocus(null);
  syncFief();
  if (linkedPerson && !els.has(linkedPerson)) setHash(head);
  const view = main.getBoundingClientRect();
  const scale = view.width / main.offsetWidth || 1;
  if (ancestryHeads.includes(head) && !collapsed.has(head)) {
    // 展开时看向新出现的父亲。宽屏兼顾原来的父系按钮，窄屏优先显示父亲。
    const parent = els.get(head.parent).getBoundingClientRect();
    const child = els.get(head).getBoundingClientRect();
    const right = child.right - parent.left <= view.width ? child.right : parent.right;
    main.scrollLeft += (parent.left + right - view.left - view.right) / (2 * scale);
    main.scrollTop = 0;
    return;
  }
  // 用按钮的屏幕位移校正滚动量。根字号缩放与手机画板缩放彼此独立。
  const after = button.getBoundingClientRect();
  main.scrollLeft += (after.left - before.left) / scale;
  main.scrollTop += (after.top - before.top) / scale;
}

// @branch-nav 的始封王可尚无传位记录，也可能在另一藩的收起部分。
// 按谱中人物绑定，不能拿藩名或收展按钮当作人物索引。
const compact = matchMedia("(max-width: 900px), (pointer: coarse)");
function buildBranchNav() {
  if (!branchNav.length) return;
  const nav = document.createElement("nav");
  nav.id = "branch-nav";
  nav.setAttribute("aria-label", "各藩世系");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.id = "branch-nav-toggle";
  toggle.textContent = "各藩世系";
  const body = document.createElement("div");
  body.id = "branch-nav-body";
  toggle.setAttribute("aria-controls", body.id);
  function setOpen(open) {
    if (open && compact.matches) closePanel();
    body.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  }
  setOpen(false);
  compact.addEventListener("change", () => setOpen(false));
  toggle.addEventListener("click", () => setOpen(body.hidden));
  nav.addEventListener("click", ev => ev.stopPropagation());
  nav.addEventListener("keydown", ev => {
    if (ev.key === "Escape" && !body.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });
  nav.append(toggle, body);
  if (meta["branch-note"]) {
    const note = document.createElement("p");
    setWrapped(note, meta["branch-note"], false);
    body.append(note);
  }
  const list = document.createElement("div");
  list.id = "branch-list";
  body.append(list);
  for (const { series, entries } of branchNav) {
    const group = document.createElement("div");
    group.className = "branch-group";
    const heading = document.createElement("span");
    heading.className = "branch-series";
    setWrapped(heading, series, false);
    const items = document.createElement("div");
    for (const { head, label, highlighted } of entries) {
      const jump = document.createElement("button");
      jump.type = "button";
      jump.dataset.branch = head.personId;
      setWrapped(jump, label, false);
      jump.title = [head.name, head.ti].filter(Boolean).join("　");
      if (highlighted) jump.className = "is-highlighted";
      jump.addEventListener("click", () => {
        if (compact.matches) setOpen(false);
        locate(head, "instant");
        const el = els.get(head);
        (el.querySelector(".branch-toggle") || el).focus({ preventScroll: true });
      });
      items.append(jump);
    }
    group.append(heading, items);
    list.append(group);
  }
  bottomBar.prepend(nav);
  return () => setOpen(false);
}

/* ── 寻人与深链（渐进增强：DOM 全由引擎生成，壳零改） ──────────────
   寻人：右下角朱印「尋」点开输入条，名/称号/年号/母即时索（子串即中，
     名次优先，同名次按级——@throne 键号即级（帝王＞藩王＞郡王＞宗室），
     同级按代数（第N代），再同保文档序），多命中出候选小笺（名＋称号＋第N代），
     选中即定位：节点滚至视口居中、朱晕呼吸两闪；君主顺手代钉传位层。
     键盘：/ 聚焦，↑↓择条，Enter 定位，Esc 收；输入停顿百毫秒方重建
     小笺（轻防抖），命中数无限、逾渲染宽阀（100 条）明示注脚不默截。
   年份检索（2026-10-14 用户定谳）：整串书「(公元前|前)数字年」即入——
     阿拉伯或汉字数字（含单位字按位值、纯数字字逐位拼接，详 yearQuery 注），
     中其年在位者：闭区间 [即位年, 即位年＋在位数]，复辟逐段独立折算、
     小笺第二行只显所中段起讫（在位一三四五至一四四九）；欠在位数或
     书月、天、「未逾年」只中即位年当年，无即位年之段不中；结果按段起始年升序，
     同年按级（@throne 键号）、同级按代数。
   人物链接用 #永久ID，年份链接 #年=1449 打开当年检索结果。
   键盘导航（2026-10-15）：漫游 tabindex 入板（初态始祖，定位随移），
     ↑↓走辈（父/最近子，无子落下一辈最近列）、←→走列（同辈相邻）、
     Enter/空格＝点击（深链回写＋君主钉传位层）、Esc 解除钉住——详
     「键盘导航」节注。
   @alias 别名（_falias）并入名字级名次：主名原字全同优先，折叠全同=0、子串=1；
     候选小笺只显示人物资料，定位后回写永久 ID。
   简繁：查询与节点字段同表折叠为简体再比——输入「朱祁镇」即中「朱祁鎮」。
     表由 tools/gen-t2s.mjs 据内收 OpenCC 字表生成（数据块用字之繁简
     对照全集，数据添字后重跑即补，表字随 subset-fonts.mjs 自动入子集）；
     表只求自洽（同字同折、两侧一致），不求语言学精确，幹/乾多归一无碍
     匹配。折叠字段 _f* 建索引时一次算成。 */
/* T2S 表：tools/gen-t2s.mjs 据内收 OpenCC 字表生成（602 对＝数据块用字繁简对照全集∪旧表），勿手改；数据添字后重跑该工具，再 subset-fonts.mjs（表字自动入子集）。 */
const T2S_SRC =
  "䜣䥩乾佔來侖倉個倫側傑傳僅僑儀兒兗內兩別剛劉勛勝勲勳勵區厲吳呂啓啟喚單嚴國圖埨堅堯場" +
  "塊塏塒塗塢塤塵墠墰壇壎壐壚壜壟壯壽嬪嬰孫宮寧審寫寶將尋對層岡峯峽崑崗崙嶺嶽師帶幹庫廢" +
  "廣廬張彌後復恆愛愨愷愼慶憖憫憲應懷懸掄掛揚換撫擊據敘數於時晉晝暉曆書會東枱桱梔棄棖棗" +
  "棟棡棧椲楊楨極榘榦榮構槤槮樂樅標樞樢樳樸樹樺樿橋機檉檔檜檟檢檯檳櫃櫍櫛櫝櫧櫪櫬櫸欄權" +
  "欏欒欓欽歷歸殤決沒沖況涇涼淥淨淵淶渖減渾湞湧湯溈準溝溫滄滎滬漢漣漬漵潁潔潙潚潛潤潿澐" +
  "澠澤澩澮澱濟濤濰濱瀉瀋瀏瀘瀝瀾灃為烏烴無煉煒煙煥熅熲熾燀燁燉燖燦燭爍爲爾獨獲獻瑩瑪璉" +
  "環璸璽瓊甌畢畫當發監盧碩碽祐祕祿禎禕禪禮稜稱穀竇筆節範簡紀納純紱紹組絡統綏綬綱綴綿緒" +
  "線緡緯縣縮繆繼續羅義聖聞聰肅臘臨臺與興舊荊莊華萊萬葉蒞蔣蕩蕭薊蘄蘇蘭虛號蝨螢蟣衛袞裏" +
  "襲見視親覺觀計記訢許詝詭認誠誼談諴諸謀謙謝謹譓譞讓谿豎豐貝貞負貳貴費賀賈賓賕賢質賴賽" +
  "贐趙車軍載輔輝輩輿轉農連進遊過達遜選遼鄉鄒鄖鄧鄭釋釗釘針釤釴釾鈁鈉鈐鈔鈕鈞鈦鈮鈴鈺鉅" +
  "鉉鉗鉞鉦鉷鉻銀銅銑銓銖銘銜銪銳鋃鋌鋏鋐鋗鋙鋥鋮鋹錄錙錚錠錡錢錤錦錫錯鍈鍊鍍鍔鍛鍠鍰鍵" +
  "鍺鍼鍾鎔鎘鎡鎣鎦鎧鎬鎮鎰鏃鏐鏘鏜鏞鏟鏡鏢鏤鏵鏺鐄鐇鐔鐘鐯鐳鐵鐶鐸鑄鑊鑌鑑鑕鑠鑣鑲鑾鑿" +
  "钜锺長門開閔閩閬閻關闢陝陞陰陳陸陽隱雙雞雲靈靜鞏韋韓韜頃項順須頎頤題額顏顒類顧顯餘館" +
  "饒馀馬馮駐驕驩驪魯鮑鰾鱔鳳鹹麗黃點黶齊齒龍𡑭𣔌𣘴𣚚𤇭𨱁𨱅𨱈𨱒𨱓𨸋𪢸𪨧𪪏𪳗𪶄𪸕𪸩𪹳𫓴𫓵" +
  "𫓺𫓽𫓾𫔀𫔂𫔈𫔑𫔭𫚍𫞚𫞠𫞡𫟡𫟿";
const T2S_DST =
  "欣𨱖干占来仑仓个伦侧杰传仅侨仪儿兖内两别刚刘勋胜勋勋励区厉吴吕启启唤单严国图𫭢坚尧场" +
  "块垲埘涂坞埙尘𫮃坛坛埙玺垆坛垄壮寿嫔婴孙宫宁审写宝将寻对层冈峰峡昆岗仑岭岳师带干库废" +
  "广庐张弥后复恒爱悫恺慎庆慭悯宪应怀悬抡挂扬换抚击据叙数于时晋昼晖历书会东台𣐕栀弃枨枣" +
  "栋㭎栈㭏杨桢极矩干荣构梿椮乐枞标枢㭤桪朴树桦椫桥机柽档桧槚检台槟柜𬃊栉椟槠枥榇榉栏权" +
  "椤栾𣗋钦历归殇决没冲况泾凉渌净渊涞沈减浑浈涌汤沩准沟温沧荥沪汉涟渍溆颍洁沩㴋潜润涠沄" +
  "渑泽泶浍淀济涛潍滨泻沈浏泸沥澜沣为乌烃无炼炜烟焕煴颎炽𬊤烨炖𬊈灿烛烁为尔独获献莹玛琏" +
  "环瑸玺琼瓯毕画当发监卢硕䂵佑秘禄祯祎禅礼棱称谷窦笔节范简纪纳纯绂绍组络统绥绶纲缀绵绪" +
  "线缗纬县缩缪继续罗义圣闻聪肃腊临台与兴旧荆庄华莱万叶莅蒋荡萧蓟蕲苏兰虚号虱萤虮卫衮里" +
  "袭见视亲觉观计记欣许𬣞诡认诚谊谈𫍯诸谋谦谢谨𬤝𫍽让溪竖丰贝贞负贰贵费贺贾宾赇贤质赖赛" +
  "赆赵车军载辅辉辈舆转农连进游过达逊选辽乡邹郧邓郑释钊钉针钐𬬩䥺钫钠钤钞钮钧钛铌铃钰巨" +
  "铉钳钺钲𫟹铬银铜铣铨铢铭衔铕锐锒铤铗𬭎𫓶铻锃铖𬬮录锱铮锭锜钱𫓹锦锡错锳炼镀锷锻锽锾键" +
  "锗针钟镕镉镃蓥镏铠镐镇镒镞镠锵镗镛铲镜镖镂铧䥽𨱑𫔍镡钟䦃镭铁镮铎铸镬镔鉴锧铄镳镶銮凿" +
  "巨钟长门开闵闽阆阎关辟陕升阴陈陆阳隐双鸡云灵静巩韦韩韬顷项顺须颀颐题额颜颙类顾显余馆" +
  "饶余马冯驻骄欢骊鲁鲍鳔鳝凤咸丽黄点黡齐齿龙𡋗樤檭欘爖鈠鉁鋉鏉鐎𨶲墲仑庐𣜬溡熂煇爥鉾鋠" +
  "鐪錝錥炼鍉鎙𨭖开魵澬爧爃誴鎈";
const T2S = {};
// 一对字可能分别占一、两个 UTF-16 单元。两侧都按码点读取。
{
  const dst = [...T2S_DST];
  let i = 0;
  for (const ch of T2S_SRC) T2S[ch] = dst[i++];
}
const fold = function (s) {
  if (!s) return s;
  let out = "";
  // 姓名索引和查询输入共用此处。间隔号可省略，显示和链接回写保留原名。
  for (const ch of s) {
    if ("·•‧・･".includes(ch)) continue;
    out += T2S[ch] || ch;
  }
  return out;
};
/* IDS 削符形（_f*2）与折叠原形并建（2026-10-21 定谳「原串＋削符并检」）：
   粘全串/书原形中原串比对，搜部件/书削符形中削符比对 */
for (const n of nodes) {
  n._fname = fold(n.name);   n._fname2 = idsStrip(n._fname);
  n._fti = fold(n.ti);       n._fti2 = idsStrip(n._fti);
  n._fnh = fold(n.nh);       n._fnh2 = idsStrip(n._fnh);
  n._fmo = fold(n.mo);       n._fmo2 = idsStrip(n._fmo);
  n._falias = (n.alias || []).map(fold);   /* @alias 别名：只入检索，名次并入名字级 */
  n._falias2 = n._falias.map(idsStrip);
}
// 《明史》卷 103、104 世表两王均作載壐，卷 119 列传均作載璽。
// 排序也把壐、璽视为同字。保留鍾、鐘等不同字共用简字时的原字优先。
const nameForRank = function (s) { return s.replace(/[壐璽]/g, "玺"); };
const seekMatch = function (q) {
  const key = q.trim().replace(/^#/, "");
  if (/^[A-Z]\d{6,}$/.test(key)) {
    const target = people.byId.get(key);
    return target ? [target] : [];
  }
  // 世系码区分大小写。允许输入「系=短路径」或粘贴整串；不与年份检索混用。
  if (key.startsWith("系=") || /^[1-9A-Za-z][0-9A-Za-z]{19,}$/.test(key)) {
    const code = key.replace(/^系=/, "").trim();
    const target = /^[1-9a-zA-Z]+0*$/.test(code) && (!code.endsWith("0") || code.length === 20)
      ? people.byCode.get(pad(code)) : null;
    return target ? [target] : [];
  }
  const original = nameForRank(q.trim());
  q = fold(original);
  if (!q) return [];
  const q2 = idsStrip(q);    /* 查询削符形（查询纯由描述符组成时为空，守而不比） */
  const eq = function (raw, str) { return raw === q || (!!q2 && str === q2); };
  const sub = function (raw, str) { return raw.includes(q) || (!!q2 && str.includes(q2)); };
  const scored = [];
  for (const n of nodes) {
    const sc = (eq(n._fname, n._fname2) ||
                n._falias.some(function (a, i) { return eq(a, n._falias2[i]); })) ? 0
             : (sub(n._fname, n._fname2) ||
                n._falias.some(function (a, i) { return sub(a, n._falias2[i]); })) ? 1
             : n._fti && sub(n._fti, n._fti2) ? 2
             : n._fnh && sub(n._fnh, n._fnh2) ? 3
             : n._fmo && sub(n._fmo, n._fmo2) ? 4 : -1;
    if (sc >= 0) scored.push({ n: n, sc: sc === 0 && nameForRank(n.name) === original ? -1 : sc });
  }
  scored.sort(function (a, b) {   /* 名次＞级＞代数（2026-10-15 用户定谳）；再同保文档序（稳定排序） */
    return (a.sc - b.sc) || (a.n._lvl - b.n._lvl) || (a.n.depth - b.n.depth);
  });
  return scored.map(function (s) { return s.n; });        /* 命中数无上限（2026-10-14 用户定谳），渲染宽阀见 renderList */
};
/* ── 年份检索（2026-10-14 用户定谳七事） ─────────────────────────────
   输入整串「(公元前|前)数字年」即入年检索：阿拉伯数字（1617年）或汉字
   数字——含单位字（十百千萬，拾佰仟同认）按位值（十七年=17、一千六百
   一十七年=1617），纯数字字（零〇亦认，简繁大写俱收）逐位拼接（壹陸壹柒年
   =1617，与即位栏显示同款、所见即可输）；前/公元前＝负轴（前221年=-221）。
   命中口径：年段有即位年 y 与在位数 n（单位年）者按闭区间 [y, y+n]
   （交替代年前后两帝俱中）。其余段（含「未逾年」）只中即位年当年，无即位年
   之段静默不中。复辟多段逐段独立折算，单年至多中一段（段不重叠），
   小笺第二行只显所中段起讫。结果按所中段起始年升序，同年按级（@throne
   键号）、同级按代数，再同保文档序。
   #年=值 深链（2026-10-15 用户定谳）同口径收年：定位升序首条、年榜
   留笺、地址栏回写其人名（见「载入定位」节） */
const CN_DIG = { 零: 0, 〇: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
  壹: 1, 貳: 2, 贰: 2, 叁: 3, 參: 3, 参: 3, 肆: 4, 伍: 5, 陸: 6, 陆: 6, 柒: 7, 捌: 8, 玖: 9 };
const CN_UNIT = { 十: 10, 拾: 10, 百: 100, 佰: 100, 千: 1000, 仟: 1000 };
const cn2num = function (s) {
  if (/^[0-9]+$/.test(s)) return +s;
  let hasUnit = false;
  for (const ch of s) if (CN_UNIT[ch] || ch === "萬" || ch === "万") { hasUnit = true; break; }
  if (!hasUnit) {                                 /* 纯数字字：逐位拼接 */
    let v = 0;
    for (const ch of s) { if (!(ch in CN_DIG)) return null; v = v * 10 + CN_DIG[ch]; }
    return v;
  }
  let total = 0, section = 0, digit = null;       /* 位值：萬分节 */
  for (const ch of s) {
    if (ch in CN_DIG) { digit = CN_DIG[ch]; continue; }
    const u = CN_UNIT[ch];
    if (u) { section += (digit === null ? 1 : digit) * u; digit = null; continue; }
    if (ch === "萬" || ch === "万") { section = (section + (digit || 0)) * 10000; total += section; section = 0; digit = null; continue; }
    return null;                                  /* 不识别之字：非年查询 */
  }
  return total + section + (digit || 0);
};
const yearQuery = function (q) {                  /* 整串合「(公元前|前)数字年」→年值；否→null（走名索） */
  const m = q.trim().match(/^(公元前|前)?\s*([0-9]+|[零〇一二三四五六七八九十百千萬万壹贰貳叁參参肆伍陆陸柒捌玖拾佰仟]+)\s*年$/);
  if (!m) return null;
  const v = cn2num(m[2]);
  return v === null ? null : (m[1] ? -v : v);
};
const yearSearch = function (Y) {
  const out = [];
  for (const n of nodes) {
    if (!n.segs) continue;
    for (const s of n.segs) {
      if (s.y === null) continue;                 /* 无即位年：无从时间定位，静默不中 */
      if ((s.n === null || s.u !== "年") ? (Y === s.y) : (Y >= s.y && Y <= s.y + s.n)) {
        n._ymatch = s; out.push(n); break;        /* 复辟多段：单年至多中一段 */
      }
    }
  }
  out.sort(function (a, b) {   /* 起始年＞级＞代数（2026-10-15 用户定谳）；再同保文档序（稳定排序） */
    return (a._ymatch.y - b._ymatch.y) || (a._lvl - b._lvl) || (a.depth - b.depth);
  });
  return out;
};
// 同名搜索结果保留称号、父名或祖先提示。人物链接只使用永久 ID。
for (const peers of byNameAll.values()) {
  if (peers.length < 2) continue;
  const choices = peers.map(n => {
    const missing = n.name.endsWith("□");
    const labels = missing ? [n.ti, n.mo] : [n.ti];
    for (let p = n.parent; p && p.name; p = p.parent) {
      if (p.name.endsWith("□")) continue;
      labels.push(p.name);
      if (missing) break;
    }
    if (!missing) labels.push(n.mo, n.xc ? "序齒" + n.xc : "");
    return labels.filter(Boolean);
  });
  peers.forEach((n, i) => {
    const label = choices[i].find(s => choices.every((a, j) => i === j || !a.includes(s)));
    if (!label) n.linkHint = "同名第" + hanNum(i + 1) + "人";
    else if (label !== n.ti) {
      n.linkHint = label === n.parent?.name ? "父" + label :
        label === n.mo || label.startsWith("序齒") ? label : label + "系";
    }
  });
}
let linkedPerson = null;
const setHash = function (n) {
  linkedPerson = n;
  // 页面可以用 <base> 指向另一处静态资源，人物链接始终属于当前谱页。
  const url = new URL(location.href);
  url.hash = people.byId.get(n.personId) === n ? n.personId : "";
  history.replaceState(null, "", url.href);
};
let foundTimer = 0, foundEl = null;
const locate = function (n, behavior = "smooth") {
  if (expandTo(n)) layoutTree();
  const el = els.get(n);
  el.scrollIntoView({ block: "center", inline: "center", behavior });
  foundEl?.classList.remove("found");
  foundEl = el;
  void el.offsetWidth;                              /* 同节点连定位亦重闪 */
  el.classList.add("found");
  clearTimeout(foundTimer);
  foundTimer = setTimeout(function () { el.classList.remove("found"); }, 2400);
  pinned = hoverables.has(n) ? n : null;
  applyFocus(pinned);
  fiefHover = n; syncFief();   /* 检索定位联动藩信息行（2026-10-22 定谳；名单外宗室亦同） */
  kSet(n, false);   /* 漫游制表位随定位移就：此后 Tab 入板即落其人，方向键续走（不移焦、不夺滚动） */
  setHash(n);
};

const seek = document.createElement("div");
seek.id = "seek";
const panel = document.createElement("div");
panel.id = "seek-panel"; panel.hidden = true;
const list = document.createElement("div");
list.id = "seek-list"; list.hidden = true;
const input = document.createElement("input");
input.id = "seek-input"; input.type = "text";
input.placeholder = "姓名·稱號·生母·年號·年份"; input.autocomplete = "off";
input.autocapitalize = "off"; input.spellcheck = false;
input.setAttribute("aria-label", "尋人：按姓名、稱號、年號、生母、人物 ID、系=世系碼或年份（如 1617年、壹陸壹柒年、前221年）檢索");
panel.appendChild(list); panel.appendChild(input);
const sealBtn = document.createElement("button");
sealBtn.id = "seek-seal"; sealBtn.type = "button";
sealBtn.title = "尋人（/）"; sealBtn.setAttribute("aria-label", "尋人");
sealBtn.setAttribute("aria-expanded", "false");
sealBtn.textContent = "尋";
seek.appendChild(panel); seek.appendChild(sealBtn);
bottomBar.append(seek);
seek.addEventListener("click", function (ev) { ev.stopPropagation(); });  /* 不触「点空白解除钉住」 */

let sel = -1, hits = [], yearMode = false;
const RENDER_CAP = 100;   /* 渲染宽阀（2026-10-14 用户定谳）：命中数无限，逾阀只渲前百并明示，不默截 */
const renderList = function (keepSel) {
  list.textContent = "";
  if (!keepSel) sel = hits.length === 1 ? 0 : -1;   /* 独中即预选，Enter 径达 */
  if (!input.value.trim()) { list.hidden = true; return; }
  list.hidden = false;
  if (!hits.length) {
    const none = document.createElement("div");
    none.className = "none"; none.textContent = "無此人";
    list.appendChild(none);
    return;
  }
  loadBoldInk();
  hits.slice(0, RENDER_CAP).forEach(function (n, i) {
    const row = document.createElement("button");
    row.type = "button";
    if (n.personId) row.dataset.personId = n.personId;
    if (i === sel) row.className = "sel";
    const sn = document.createElement("b");   /* b 为 700 权重：罕字取描边变体 */
    emitInkText(sn, n.name, true);
    row.appendChild(sn);
    const note = [];
    if (n.ti) note.push(n.ti + (n.nh ? " " + n.nh : ""));
    if (n.linkHint) note.push(n.linkHint);
    if (n.depth + 1 - GEN_ANCHOR >= 1) note.push("第" + hanNum(n.depth + 1 - GEN_ANCHOR) + "代");   /* 锚上诸辈不占代数，小笺略去（同代标） */
    const noteEl = document.createElement("span");
    emitInkText(noteEl, "　" + note.join("　"), false);
    row.appendChild(noteEl);
    if (yearMode && n._ymatch) {              /* 年检索第二行：所中段起讫（甲案，复辟只显所中段） */
      const s = n._ymatch;
      const ystr = function (y) { return (y < 0 ? "前" : "") + hanDigits(Math.abs(y)); };
      const endY = (s.n !== null && s.u === "年") ? s.y + s.n : s.y;
      const yl = document.createElement("span");
      yl.className = "yline";
      emitInkText(yl, tenureLabels(n).span + ystr(s.y) + (endY !== s.y ? "至" + ystr(endY) : ""), false);
      row.appendChild(yl);
    }
    row.addEventListener("click", function () { choose(n); });
    list.appendChild(row);
  });
  if (hits.length > RENDER_CAP) {             /* 逾阀明示注脚（不默截） */
    const more = document.createElement("div");
    more.className = "more";
    emitInkText(more, "共命中 " + hits.length + " 人，已示前 " + RENDER_CAP + "——請添字縮檢", false);
    list.appendChild(more);
  }
  const selRow = list.children[sel];
  if (selRow && selRow.scrollIntoView) selRow.scrollIntoView({ block: "nearest" });
};
const closePanel = function () {
  panel.hidden = true;
  sealBtn.setAttribute("aria-expanded", "false");
};
const hideBranches = buildBranchNav();
/* 择条跳转即清零复未响应（2026-10-16 用户定谳：整条收起＋清空）：
   旧查询字与旧榜不留——重开朱印/「/」得空白输入条、无小笺；
   年深链载入预填同例（载入开榜照旧，点条跳转后一视同仁清空）。
   点结果条与输入框 Enter 择条同走此函，一并生效 */
const choose = function (n) {
  input.value = "";
  recalc();                       /* hits 归空、小笺隐、yearMode 复位（seekMatch 空串守卫，廉价） */
  closePanel(); locate(n);
};
const showPanel = function () {
  if (compact.matches) hideBranches?.();
  panel.hidden = false;
  sealBtn.setAttribute("aria-expanded", "true");
};
const openPanel = function () {
  showPanel();
  input.focus();
  input.select();
};
// 宽屏输入栏始终可见，直接点击输入时也需要展开结果列表。
input.addEventListener("focus", showPanel);
sealBtn.addEventListener("click", function () {
  if (panel.hidden) openPanel(); else closePanel();
});
const recalc = function () {
  const Y = yearQuery(input.value);
  yearMode = Y !== null;
  hits = yearMode ? yearSearch(Y) : seekMatch(input.value);
  renderList(false);
};
let seekTimer = 0;   /* 轻防抖（2026-10-14）：命中数既无限，逐键全量重建小笺恐顿——停顿百毫秒方建 */
input.addEventListener("input", function () {
  clearTimeout(seekTimer);
  seekTimer = setTimeout(recalc, 100);
});
input.addEventListener("keydown", function (ev) {
  if (ev.key === "Escape") { closePanel(); input.blur(); return; }
  if (ev.key === "ArrowDown" || ev.key === "ArrowUp" || ev.key === "Enter") {
    if (seekTimer) { clearTimeout(seekTimer); seekTimer = 0; recalc(); }   /* 防抖未落而键已至：即时冲洗，Enter 不落空 */
  }
  if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
    if (!hits.length) return;
    ev.preventDefault();
    const span = Math.min(hits.length, RENDER_CAP);   /* 择条只在已渲染条内环行 */
    sel = ((sel < 0 ? 0 : sel) + (ev.key === "ArrowDown" ? 1 : -1) + span) % span;
    renderList(true);
    return;
  }
  if (ev.key === "Enter") {
    const n = hits[sel >= 0 ? sel : 0];
    if (n) choose(n);
  }
});
document.addEventListener("keydown", function (ev) {
  if (ev.key === "Escape" && (ev.target === document.body || topBar.contains(ev.target))) releasePin();
  if (ev.key === "/" && !/^(INPUT|TEXTAREA)$/.test(ev.target.tagName || "")) {
    ev.preventDefault();
    openPanel();
  }
});

/* 只接受永久人物 ID 或原有年份入口。年份定位后也回写人物 ID。 */
function readPersonHash() {
  let hashRaw = location.hash.slice(1);
  try { hashRaw = decodeURIComponent(hashRaw); } catch { /* 畸形转义按原文查找 */ }
  if (!hashRaw) return null;
  if (people.byId.has(hashRaw)) return people.byId.get(hashRaw);
  const yearHash = hashRaw.match(/^年=(.+)$/);
  if (yearHash) {
    const v = yearHash[1].trim();
    const Y = yearQuery(/年$/.test(v) ? v : v + "年");
    if (Y === null) return null;
    const yhits = yearSearch(Y);
    if (!yhits.length) return null;
    input.value = (Y < 0 ? "前" : "") + Math.abs(Y) + "年";
    recalc();
    showPanel();
    return yhits[0];
  }
  return null;
}
window.addEventListener("hashchange", function () {
  const target = readPersonHash();
  if (target) locate(target, "instant");
});
// 深链在首排前决定需要展开的分支，避免先画收起态再重排。
const loadHit = readPersonHash();
if (loadHit) expandTo(loadHit);
layoutTree();
if (loadHit) {
  locate(loadHit, "instant");
} else {
  main.scrollLeft = Math.max(0, firstPerson.nx - main.clientWidth / 2);
  const name = els.get(firstPerson).querySelector(".name");
  if (name.getBoundingClientRect().bottom > main.getBoundingClientRect().bottom) {
    name.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
  }
}

/* 触屏只缩放人物和连线。代标的行中心跟随画板倍率，四边宽度不变。 */
if (window.matchMedia && matchMedia("(pointer: coarse)").matches) {

  const ZMIN = 0.005, ZMAX = 2, STEP = 1.3;
  let bz = 1;                        /* board zoom 现行倍率（1＝原寸，行内样式为空） */
  const rootZoom = function () {     /* 根 zoom：视观 px → 布局 px 换算因子 */
    const rz = parseFloat(getComputedStyle(document.documentElement).zoom);
    return (rz > 0) ? rz : 1;
  };

  const bar = document.createElement("div");
  bar.id = "zoom-bar";
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", "长卷缩放");
  const zoomToggle = document.createElement("button");
  zoomToggle.type = "button";
  zoomToggle.id = "zoom-toggle";
  zoomToggle.textContent = "100%";
  zoomToggle.setAttribute("aria-label", "縮放");
  zoomToggle.setAttribute("aria-controls", "zoom-actions");
  zoomToggle.setAttribute("aria-expanded", "false");
  const actions = document.createElement("div");
  actions.id = "zoom-actions";
  bar.append(zoomToggle, actions);
  const hideZoom = () => zoomToggle.setAttribute("aria-expanded", "false");
  zoomToggle.addEventListener("click", () => {
    const open = zoomToggle.getAttribute("aria-expanded") !== "true";
    if (open) hideBranches?.();
    zoomToggle.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("pointerdown", ev => { if (!bar.contains(ev.target)) hideZoom(); });
  bar.addEventListener("keydown", ev => {
    if (ev.key === "Escape" && zoomToggle.getAttribute("aria-expanded") === "true") {
      hideZoom();
      zoomToggle.focus();
    }
  });
  const mkBtn = function (id, text, label) {
    const b = document.createElement("button");
    b.type = "button"; b.id = id; b.textContent = text;
    b.title = label; b.setAttribute("aria-label", label);
    actions.appendChild(b);
    return b;
  };
  const fitBtn = mkBtn("zoom-fit", "全卷", "全卷：整幅长卷缩纳入屏");
  const outBtn = mkBtn("zoom-out", "−", "缩小");
  const rstBtn = mkBtn("zoom-readout", "100%", "复位：回到原寸（100%）");
  const inBtn  = mkBtn("zoom-in", "＋", "放大");
  bottomBar.insertBefore(bar, seek);

  const setZoom = function (nz, anchorClientX, anchorClientY) {
    nz = Math.min(ZMAX, Math.max(ZMIN, nz));
    if (Math.abs(nz - bz) < 1e-4) return;
    const rz = rootZoom();
    const rect = main.getBoundingClientRect();
    /* 锚点：视观 clientX → main 内布局偏移 lo（缺省＝视口中心） */
    const lo = anchorClientX == null
      ? main.clientWidth / 2
      : (anchorClientX - rect.left) / rz;
    const bp = (main.scrollLeft + lo) / bz;     /* 锚点下的 board 坐标 */
    const y = anchorClientY == null ? main.clientHeight / 2 : (anchorClientY - rect.top) / rz;
    const row = (main.scrollTop + y) / bz;
    bz = nz;
    if (bz === 1) board.style.zoom = "";        /* 复位＝清空行内，还原原样 */
    else board.style.zoom = String(bz);
    main.scrollLeft = Math.max(0, bp * bz - lo);  /* 锚点复归指下 */
    main.scrollTop = Math.max(0, row * bz - y);
    generationColumn.style.setProperty("--tree-scale", bz);
    updateScrollRange();
    zoomToggle.textContent = rstBtn.textContent = Math.round(bz * 100) + "%";
  };

  /* 双指捏合：起手记基距/基倍率/锚点，行中按距比调焦 */
  let pinching = false, baseDist = 0, baseZ = 1, anchorVis = 0, anchorY = 0;
  const tdist = function (t) {
    return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  };
  main.addEventListener("touchstart", function (e) {
    if (e.touches.length === 2) {
      pinching = true;
      baseDist = tdist(e.touches) || 1;
      baseZ = bz;
      anchorVis = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      anchorY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    }
  }, { passive: true });
  main.addEventListener("touchmove", function (e) {
    if (!pinching || e.touches.length !== 2) return;
    e.preventDefault();               /* touch-action 已豁免双指，事件可取消 */
    setZoom(baseZ * tdist(e.touches) / baseDist, anchorVis, anchorY);
  }, { passive: false });
  const pinchEnd = function (e) { if (e.touches.length < 2) pinching = false; };
  main.addEventListener("touchend", pinchEnd, { passive: true });
  main.addEventListener("touchcancel", pinchEnd, { passive: true });

  fitBtn.addEventListener("click", function () { setZoom(main.clientWidth / boardW, null); });
  outBtn.addEventListener("click", function () { setZoom(bz / STEP, null); });
  inBtn.addEventListener("click",  function () { setZoom(bz * STEP, null); });
  rstBtn.addEventListener("click", function () { setZoom(1, null); });
  bar.addEventListener("click", function (ev) { ev.stopPropagation(); });  /* 不触「点空白解除钉住」 */
}

})().then(function () {
  document.getElementById("lineage-loading")?.remove();
}, function (error) {
  const status = document.getElementById("lineage-loading");
  if (status) status.textContent = "世系图加载失败，请刷新重试";
  throw error;
});

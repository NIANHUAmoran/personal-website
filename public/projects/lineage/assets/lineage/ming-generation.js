// 明代页和 tools/validate.mjs 共用。字辈次序直接读《皇明祖訓》面板，
// 始封者只用作血缘起点，改封、入继或称帝都不重起字辈。
(function () {
  "use strict";
  const founders = new Map(Object.entries({
    東宮: "M000029", 秦王: "M000039", 晉王: "M000167", 燕王: "M000336", 周王: "M001060",
    楚王: "M001419", 齊王: "M001420", 潭王: "M001421", 魯王: "M001423", 蜀王: "M001565",
    湘王: "M001566", 代王: "M001567", 肅王: "M001568", 遼王: "M001569", 慶王: "M001570",
    寧王: "M001571", 岷王: "M001572", 谷王: "M001573", 韓王: "M001574", 瀋王: "M001575",
    安王: "M001576", 唐王: "M001577", 郢王: "M001646", 伊王: "M001647", 靖江王: "M000024"
  }));
  const taizu = "M000028", wenzheng = "M000023", xiongying = "M000030";
  // 《明史》卷一一六至一一八记此四王无子封除。《大明會典》卷一
  // 取名定式另载无国号六十字。其余世次不以当前录入人数推断是否用过。
  const extinct = new Set(["潭王", "湘王", "安王", "郢王"]);
  const reserved = new Set(["毖初", "薦謂", "慧堅"]);
  // 只对本支本代的辈字生效。不能用全局简繁表校名，如鍾、鐘均可简作钟。
  const variants = [
    "慎愼", "奇竒", "高髙", "祐佑", "噐器", "敷旉", "尚尙", "恵惠", "荘莊",
    "賔賓", "彞彝", "壮壯", "恒恆", "䖏處", "啓啟", "勛勳", "迴回", "晳皙",
    "耀燿", "隲騭", "毗毘", "𢒊彥彦", "暦曆", "恊協", "皐皋", "賛贊", "𥫄襲"
  ];
  const forms = new Map();
  for (const group of variants) for (const ch of group) forms.set(ch, group);

  function inspect(rows, byId) {
    const problems = [], entries = [], seen = new Set();
    const report = (node, msg) => problems.push({ node, msg });
    const exception = byId.get(xiongying);
    for (const row of rows) {
      const { house, text } = row;
      const letters = [...text.replace(/[，。\s\u200c]/gu, "")];
      const prefix = letters.slice(0, 2).join("");
      row.unused = extinct.has(house) || (!house && reserved.has(prefix));
      // 《今言》卷一第三十三条称賦焮无后，《續文獻通考》亦载不再传。
      // 《名山藏·分藩記》有异说，自第二字「質」暂标，保留复核提示。
      row.tentativeFrom = house === "谷王" ? 1 : null;
      if (letters.length !== 20) report(row, (house || prefix) + " 字辈谱应有二十字");
      if (!house && row.unused) continue;
      if (!founders.has(house) || seen.has(house)) {
        report(row, "字辈谱支名无法唯一识别：" + (house || prefix));
        continue;
      }
      seen.add(house);
      const fatherId = house === "靖江王" ? wenzheng : taizu;
      const headId = founders.get(house);
      const father = byId.get(fatherId), root = byId.get(headId);
      if (!father || !root || root.parent !== father) {
        problems.push({ node: root || row, invalidId: true,
          msg: house + " 字辈起点须能唯一定位到 " + fatherId + " 之子 " + headId + "，请核对永久 ID 和父子关系" });
        continue;
      }
      if (house === "東宮" && exception?.parent !== root) {
        problems.push({ node: exception || row, invalidId: true,
          msg: "東宮字辈特例 " + xiongying + " 须能唯一定位且为 " + headId + " 之子" });
      }
      if (row.unused && root.children.length) report(root, house + " 已标无子除封，请核对新录子嗣");
      function visit(n, index) {
        const expected = letters[index];
        if (!expected) return;
        const [surname, actual, tail] = [...n.name];
        const group = forms.get(expected) || expected;
        // 《明史》卷一一八。仅限朱標的此子，不豁免其他同名者。
        const exempt = house === "東宮" && index === 0 && n === exception;
        const valid = surname === "朱" && tail && group.includes(actual);
        if (row.tentativeFrom != null && index >= row.tentativeFrom && valid) {
          report(n, n.name + " 已用谷府暂标存疑的辈字，请复核「質」以下的标色范围");
          row.tentativeFrom = null;
        }
        if (!valid && !exempt) {
          report(n, n.name + "（父" + n.parent.name + "）属" + house + "位下第" +
            (index + 1) + "字，谱定「" + expected + "」，请核对姓名或父子层级");
        }
        entries.push({ node: n, house, index, exempt, group: valid ? group : "" });
        for (const child of n.children) visit(child, index + 1);
      }
      for (const child of root.children) visit(child, 0);
    }
    for (const house of founders.keys()) if (!seen.has(house)) report({}, "字辈谱缺少" + house + "位下");
    return { entries, problems };
  }

  const api = { inspect, variants, forms };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else window.MingGeneration = api;
})();

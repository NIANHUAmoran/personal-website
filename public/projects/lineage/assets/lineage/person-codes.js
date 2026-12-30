// 四谱、模板和校验器共用。永久 ID 写在人物行，世系码只从当前完整父子树计算。
(function () {
  "use strict";
  const regular = "123456789abcdefghijklmnopqrstuvwxyz";
  const special = "ZYXWVUTSRQPONMLKJIHGFEDCBA";
  const idPattern = /^[A-Z](?!000000$)(?:\d{6}|[1-9]\d{6,})$/;
  const isPersonId = text => typeof text === "string" && idPattern.test(text) &&
    Number.isSafeInteger(Number(text.slice(1)));
  const pad = path => path.padEnd(20, "0");

  function fields(line, report) {
    let personId = "", ordinalStatus = "";
    const parts = line.split("|").filter(field => {
      const value = field.trim();
      if (value.startsWith("ID=")) {
        if (personId || !isPersonId(value.slice(3))) report("永久 ID 格式错误或重复：" + value);
        personId = value.slice(3);
      } else if (/^(?:未序[齒齿]|序[齒齿]不[詳详])$/.test(value)) {
        if (ordinalStatus) report("未序齒、序齒不詳只能写一个");
        ordinalStatus = value.startsWith("未") ? "未序齒" : "序齒不詳";
      } else return true;
      return false;
    });
    return { parts, personId, ordinalStatus };
  }

  function reference(text) {
    const key = text.trim();
    if (isPersonId(key)) return { name: "", ti: null, id: key };
    // 编辑草稿可写姓名及称号。迁移旧引用时保留显式 ID 和文字供比对。
    const parts = text.split("|").map(s => s.trim());
    const id = parts.at(-1).startsWith("ID=") ? parts.pop().slice(3) : null;
    return { name: parts[0] || "", ti: parts.length > 1 ? parts.slice(1).join("|") : null, id };
  }

  // 唯一的前缀可简写。同名名单按首位 ID 区分，歧义键不解析到任意一支。
  function groupIndex(groups) {
    const index = new Map();
    const add = (key, group) => index.set(key, index.has(key) ? null : group);
    for (const group of groups) {
      const first = group.resolved[0]?.personId;
      add(group.prefix, group);
      if (first) add(group.prefix + "@" + first, group);
    }
    return index;
  }

  function build(nodes, strip, report) {
    const byId = new Map(), byCode = new Map(), byName = new Map();
    for (const n of nodes) {
      const key = strip(n.name);
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key).push(n);
      n.lineageCode = "";
      if (!isPersonId(n.personId)) continue;
      if (byId.has(n.personId)) {
        report(n, "永久 ID 重复：" + n.personId);
        byId.set(n.personId, null); // 有歧义时禁用该入口，避免定位到另一个人。
      } else byId.set(n.personId, n);
    }

    // 同父先预留所有明载序齒。排行与序齒错开前可用未被预留的排行，
    // 错开后的空白不再猜测序齒。特殊码只用于定位，不据此改写史料。
    function assign(siblings, prefix) {
      const reserved = new Set(siblings.map(n => n.xc).filter(Boolean));
      let aligned = true, nextSpecial = 0;
      siblings.forEach((n, index) => {
        const rank = index + 1;
        if (n.xc && n.ordinalStatus) report(n, "不可同时填写序齒和" + n.ordinalStatus);
        if (n.ordinalStatus || (n.xc && n.xc !== rank)) aligned = false;
        const ordinal = n.xc || (aligned && !reserved.has(rank) ? rank : 0);
        const ch = ordinal ? regular[ordinal - 1] : special[nextSpecial++];
        if (!ch) {
          report(n, ordinal ? "序齒或排行超过 35" : "同父特殊人物超过 26 人");
          return;
        }
        const path = prefix + ch;
        const code = pad(path);
        if (byCode.has(code)) {
          report(n, "世系编码重复：" + code);
          byCode.set(code, null);
          return;
        }
        n.lineageCode = code;
        byCode.set(code, n);
        if (n.children.length) assign(n.children, path);
      });
    }
    if (nodes.length) assign([nodes[0]], "");

    // 仅无 ID 的编辑草稿需要按姓名匹配。显式 ID 找不到时禁止退回姓名。
    function matches(ref, shortTitle = false, mismatch) {
      const named = n => strip(n.name) === strip(ref.name) &&
        (!ref.ti || strip(n.ti) === strip(ref.ti) ||
          (shortTitle && strip(n.ti.split(" ")[0]) === strip(ref.ti)));
      if (ref.id === null) return (byName.get(strip(ref.name)) || []).filter(named);
      const n = byId.get(ref.id);
      if (!n) {
        mismatch?.("引用的永久 ID 不存在或不唯一：" + ref.id);
        return [];
      }
      if (ref.name && !named(n)) mismatch?.(ref.id + " 对应 " + n.name + "|" + n.ti + "，请核对所写姓名或称号");
      return [n];
    }
    return { byId, byCode, byName, matches };
  }

  const api = { fields, isPersonId, reference, groupIndex, build, pad };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else window.PersonCodes = api;
})();

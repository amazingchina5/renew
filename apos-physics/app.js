(() => {
  "use strict";

  const STORAGE_KEY = "gewu_apos_state_v1";
  const STATE_BACKUP_KEY = `${STORAGE_KEY}_backup`;
  const SERVER_STATE_PERSIST = window.location.protocol !== "file:"
    && !new URLSearchParams(window.location.search).has("noPersist");
  const HAD_LOCAL_STATE = (() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed.students) && Array.isArray(parsed.rounds);
    } catch {
      return false;
    }
  })();
  const STAGE_ORDER = ["A", "P", "O", "S"];
  const STAGES = {
    A: {
      label: "操作",
      en: "Action",
      short: "套用规则、模仿例题",
      detail: "能在明确提示下调用公式或固定步骤完成任务，但离开样例后迁移较弱。",
      color: "A",
    },
    P: {
      label: "过程",
      en: "Process",
      short: "独立推导、解释步骤",
      detail: "能脱离外部提示组织解题过程，说明每一步为何成立，并检查结果。",
      color: "P",
    },
    O: {
      label: "对象",
      en: "Object",
      short: "整体调用、条件转换",
      detail: "能把概念作为完整对象调用，在图像、文字、公式和情境之间转换。",
      color: "O",
    },
    S: {
      label: "图式",
      en: "Schema",
      short: "跨概念联结、综合迁移",
      detail: "能连接多个物理概念，识别模型边界，并把方法迁移到陌生综合情境。",
      color: "S",
    },
  };

  const VIEW_META = {
    dashboard: { crumb: "教学总览", title: "教学总览" },
    exams: { crumb: "本轮命题", title: "本轮命题" },
    grading: { crumb: "成绩录入", title: "成绩录入" },
    bank: { crumb: "离线题库", title: "离线题库" },
    profiles: { crumb: "学生档案", title: "学生档案" },
    reports: { crumb: "期末报告", title: "期末报告" },
  };

  const PHYSICS_CURRICULUM = [
    {
      id: "required_1",
      title: "人教版高中物理必修第一册",
      short: "必修一",
      chapters: [
        { id: "r1_ch1", title: "第一章 运动的描述", sections: ["质点 参考系", "时间 位移", "位置变化快慢的描述——速度", "速度变化快慢的描述——加速度"] },
        { id: "r1_ch2", title: "第二章 匀变速直线运动的研究", sections: ["实验：探究小车速度随时间变化的规律", "匀变速直线运动的速度与时间的关系", "匀变速直线运动的位移与时间的关系", "匀变速直线运动的速度与位移的关系", "自由落体运动"] },
        { id: "r1_ch3", title: "第三章 相互作用——力", sections: ["重力与弹力", "摩擦力", "牛顿第三定律", "力的合成与分解", "共点力的平衡"] },
        { id: "r1_ch4", title: "第四章 运动和力的关系", sections: ["牛顿第一定律", "实验：探究加速度与力、质量的关系", "牛顿第二定律", "力学单位制", "牛顿运动定律的应用", "超重和失重"] },
      ],
    },
    {
      id: "required_2",
      title: "人教版高中物理必修第二册",
      short: "必修二",
      chapters: [
        { id: "r2_ch5", title: "第五章 抛体运动", sections: ["曲线运动", "运动的合成与分解", "实验：探究平抛运动的特点", "抛体运动的规律"] },
        { id: "r2_ch6", title: "第六章 圆周运动", sections: ["圆周运动", "向心力", "向心加速度", "生活中的圆周运动"] },
        { id: "r2_ch7", title: "第七章 万有引力与宇宙航行", sections: ["行星的运动", "万有引力定律", "万有引力理论的成就", "宇宙航行", "相对论时空观与牛顿力学的局限性"] },
        { id: "r2_ch8", title: "第八章 机械能守恒定律", sections: ["功与功率", "重力势能", "动能和动能定理", "机械能守恒定律", "实验：验证机械能守恒定律"] },
      ],
    },
    {
      id: "required_3",
      title: "人教版高中物理必修第三册",
      short: "必修三",
      chapters: [
        { id: "r3_ch9", title: "第九章 静电场及其应用", sections: ["电荷", "库仑定律", "电场 电场强度", "静电的防止与利用"] },
        { id: "r3_ch10", title: "第十章 静电场中的能量", sections: ["电势能和电势", "电势差", "电势差与电场强度的关系", "电容器的电容", "带电粒子在电场中的运动"] },
        { id: "r3_ch11", title: "第十一章 电路及其应用", sections: ["电源和电流", "导体的电阻", "导体电阻率的测量", "串联电路和并联电路", "实验：练习使用多用电表"] },
        { id: "r3_ch12", title: "第十二章 电能 能量守恒定律", sections: ["电路中的能量转化", "闭合电路欧姆定律", "实验：电池电动势和内阻的测量", "能源与可持续发展"] },
        { id: "r3_ch13", title: "第十三章 电磁感应与电磁波初步", sections: ["磁场 磁感线", "磁感应强度 磁通量", "电磁感应现象及应用", "电磁波的发现及应用", "能量量子化"] },
      ],
    },
    {
      id: "selective_1",
      title: "人教版高中物理选择性必修第一册",
      short: "选择性必修一",
      chapters: [
        { id: "s1_ch1", title: "第一章 动量守恒定律", sections: ["动量", "动量定理", "动量守恒定律", "实验：验证动量守恒定律", "弹性碰撞和非弹性碰撞", "反冲现象 火箭"] },
        { id: "s1_ch2", title: "第二章 机械振动", sections: ["简谐运动", "简谐运动的描述", "简谐运动的回复力和能量", "单摆", "实验：用单摆测量重力加速度", "受迫振动 共振"] },
        { id: "s1_ch3", title: "第三章 机械波", sections: ["波的形成", "波的描述", "波的反射、折射和衍射", "波的干涉", "多普勒效应"] },
        { id: "s1_ch4", title: "第四章 光", sections: ["光的折射", "全反射", "光的干涉", "实验：用双缝干涉测量光的波长", "光的衍射", "光的偏振 激光"] },
      ],
    },
    {
      id: "selective_2",
      title: "人教版高中物理选择性必修第二册",
      short: "选择性必修二",
      chapters: [
        { id: "s2_ch1", title: "第一章 安培力与洛伦兹力", sections: ["磁场对通电导线的作用力", "磁场对运动电荷的作用力", "带电粒子在匀强磁场中的运动", "质谱仪与回旋加速器"] },
        { id: "s2_ch2", title: "第二章 电磁感应", sections: ["楞次定律", "法拉第电磁感应定律", "涡流、电磁阻尼和电磁驱动", "互感和自感"] },
        { id: "s2_ch3", title: "第三章 交变电流", sections: ["交变电流", "交变电流的描述", "变压器", "电能的输送"] },
        { id: "s2_ch4", title: "第四章 电磁振荡与电磁波", sections: ["电磁振荡", "电磁场与电磁波", "无线电波的发射和接收", "电磁波谱"] },
        { id: "s2_ch5", title: "第五章 传感器", sections: ["认识传感器", "常见传感器的工作原理及应用"] },
      ],
    },
    {
      id: "selective_3",
      title: "人教版高中物理选择性必修第三册",
      short: "选择性必修三",
      chapters: [
        { id: "s3_ch1", title: "第一章 分子动理论", sections: ["分子动理论的基本内容", "实验：用油膜法估测油酸分子的大小", "分子运动速率分布规律", "分子动能和分子势能"] },
        { id: "s3_ch2", title: "第二章 气体、固体和液体", sections: ["温度和温标", "气体的等温变化", "气体的等压变化和等容变化", "固体", "液体"] },
        { id: "s3_ch3", title: "第三章 热力学定律", sections: ["功、热和内能的改变", "热力学第一定律", "能量守恒定律", "热力学第二定律"] },
        { id: "s3_ch4", title: "第四章 原子结构和波粒二象性", sections: ["普朗克黑体辐射理论", "光电效应", "原子的核式结构模型", "氢原子光谱和玻尔的原子模型", "粒子的波动性和量子力学的建立"] },
        { id: "s3_ch5", title: "第五章 原子核", sections: ["原子核的组成", "放射性元素的衰变", "核力与结合能", "核裂变与核聚变", "“基本”粒子"] },
      ],
    },
  ];

  function curriculumBook(bookId) {
    return PHYSICS_CURRICULUM.find((book) => book.id === bookId);
  }

  function curriculumChapter(bookId, chapterId) {
    return curriculumBook(bookId)?.chapters.find((chapter) => chapter.id === chapterId);
  }

  function scopeSectionKey(bookId, chapterId, section) {
    return `${bookId}||${chapterId}||${section}`;
  }

  function parseScopeSectionKey(key) {
    const [bookId, chapterId, section] = String(key || "").split("||");
    if (!bookId || !chapterId || !section) return null;
    const book = curriculumBook(bookId);
    const chapter = curriculumChapter(bookId, chapterId);
    if (!book || !chapter || !chapter.sections.includes(section)) return null;
    return { book, chapter, section, key };
  }

  function getBookScopeKeys(bookId) {
    const book = curriculumBook(bookId);
    if (!book) return [];
    return book.chapters.flatMap((chapter) => chapter.sections.map((section) => scopeSectionKey(book.id, chapter.id, section)));
  }

  function getChapterScopeKeys(bookId, chapterId) {
    const chapter = curriculumChapter(bookId, chapterId);
    if (!chapter) return [];
    return chapter.sections.map((section) => scopeSectionKey(bookId, chapter.id, section));
  }

  function getRoundScopeKeys(roundItem) {
    const keys = Array.isArray(roundItem?.scopeSelections) ? roundItem.scopeSelections : [];
    return keys.filter((key) => parseScopeSectionKey(key));
  }

  function inferScopeKeysFromText(roundItem) {
    return getRoundScopeKeys(roundItem);
  }

  function describeScopeKeys(keys) {
    const valid = keys.map(parseScopeSectionKey).filter(Boolean);
    if (!valid.length) return "尚未选择教材范围";
    const grouped = new Map();
    valid.forEach((item) => {
      if (!grouped.has(item.book.id)) grouped.set(item.book.id, { book: item.book, chapters: new Map() });
      const bookGroup = grouped.get(item.book.id);
      if (!bookGroup.chapters.has(item.chapter.id)) bookGroup.chapters.set(item.chapter.id, { chapter: item.chapter, sections: new Set() });
      bookGroup.chapters.get(item.chapter.id).sections.add(item.section);
    });
    return [...grouped.values()].map(({ book, chapters }) => {
      const chapterDescriptions = [...chapters.values()].map(({ chapter, sections }) => {
        return sections.size === chapter.sections.length ? chapter.title : `${chapter.title}（${sections.size} 节）`;
      });
      return `${book.short} · ${chapterDescriptions.join("、")}`;
    }).join("；");
  }

  function formatScopeForPrompt(roundItem) {
    const valid = getRoundScopeKeys(roundItem).map(parseScopeSectionKey).filter(Boolean);
    if (!valid.length) {
      return `教材范围：${roundItem.scope || "未指定"}\n知识点：${(roundItem.knowledgePoints || []).join("、") || "未指定"}`;
    }
    const grouped = new Map();
    valid.forEach((item) => {
      if (!grouped.has(item.book.id)) grouped.set(item.book.id, { book: item.book, chapters: new Map() });
      const bookGroup = grouped.get(item.book.id);
      if (!bookGroup.chapters.has(item.chapter.id)) bookGroup.chapters.set(item.chapter.id, { chapter: item.chapter, sections: [] });
      bookGroup.chapters.get(item.chapter.id).sections.push(item.section);
    });
    return [...grouped.values()].map(({ book, chapters }) => {
      return `${book.title}\n${[...chapters.values()].map(({ chapter, sections }) => `  - ${chapter.title}：${sections.join("、")}`).join("\n")}`;
    }).join("\n");
  }

  function groupScopeKeys(keys) {
    const grouped = new Map();
    keys.map(parseScopeSectionKey).filter(Boolean).forEach((item) => {
      if (!grouped.has(item.book.id)) grouped.set(item.book.id, { book: item.book, chapters: new Map() });
      const bookGroup = grouped.get(item.book.id);
      if (!bookGroup.chapters.has(item.chapter.id)) bookGroup.chapters.set(item.chapter.id, { chapter: item.chapter, sections: new Set() });
      bookGroup.chapters.get(item.chapter.id).sections.add(item.section);
    });
    return grouped;
  }

  function renderRoundScopeSelector(roundItem) {
    const keys = inferScopeKeysFromText(roundItem);
    const summary = keys.length
      ? describeScopeKeys(keys)
      : (roundItem.scope ? `旧版范围：${roundItem.scope}，请重新勾选具体章节` : "尚未选择教材和章节");
    const chips = [];
    groupScopeKeys(keys).forEach(({ book, chapters }) => {
      chapters.forEach(({ chapter, sections }) => {
        const fullChapter = sections.size === chapter.sections.length;
        chips.push(`${book.short} · ${chapter.title}${fullChapter ? "" : ` · ${sections.size}节`}`);
      });
    });
    return `
      <input type="hidden" data-round-field="scope" value="${escapeHTML(roundItem.scope || "")}">
      <div class="scope-selector-row">
        <div class="scope-selector-display">
          ${icon("book-open")}
          <span>${escapeHTML(summary)}</span>
        </div>
        <button class="button" type="button" data-action="open-scope-picker">${icon("list-filter")}选择范围</button>
      </div>
      <div class="scope-chip-list">
        ${chips.length
          ? chips.slice(0, 8).map((label) => `<span class="scope-chip">${escapeHTML(label)}</span>`).join("") + (chips.length > 8 ? `<span class="scope-chip">另有 ${chips.length - 8} 个章节</span>` : "")
          : `<span class="field-hint">可以按教材、章节和小节逐级勾选，结果会写入 AI 命题提示词。</span>`}
      </div>
    `;
  }

  function openScopePickerModal() {
    const roundItem = captureRoundSettings() || getRound();
    if (!roundItem) return;
    const initialKeys = inferScopeKeysFromText(roundItem);
    scopePickerSelection = new Set(initialKeys);
    openModal(
      "选择教材与章节范围",
      "逐级勾选教材、章节和小节，范围会精确写入每位学生的 AI 命题提示词",
      `<div id="scopePickerWorkspace">${renderScopePickerWorkspace()}</div>`,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" data-action="apply-scope-picker">${icon("check-circle")}应用范围</button>
      `,
      true
    );
    syncScopePickerState();
  }

  function renderScopePickerWorkspace() {
    const selected = scopePickerSelection || new Set();
    return `
      <div class="scope-picker-toolbar">
        <div>
          <strong>人教版高中物理</strong>
          <span>已选择 <b id="scopePickerSelectedCount">${selected.size}</b> 个小节</span>
        </div>
        <button class="text-button" type="button" data-action="clear-scope-picker">清空选择</button>
      </div>
      <div class="scope-picker-books">
        ${PHYSICS_CURRICULUM.map((book, bookIndex) => {
          const bookKeys = getBookScopeKeys(book.id);
          const selectedInBook = bookKeys.filter((key) => selected.has(key)).length;
          const shouldOpen = selectedInBook > 0 || (selected.size === 0 && bookIndex === 0);
          return `
            <details class="scope-book-group" ${shouldOpen ? "open" : ""}>
              <summary>
                <span class="scope-book-title">
                  <strong>${escapeHTML(book.title)}</strong>
                  <small>${escapeHTML(book.short)} · ${book.chapters.length} 章</small>
                </span>
                <span class="scope-book-count" data-scope-book-count="${book.id}">${selectedInBook}/${bookKeys.length} 节</span>
              </summary>
              <div class="scope-book-body">
                <label class="scope-parent-check">
                  <input type="checkbox" data-scope-book="${book.id}">
                  <span>选择整册</span>
                </label>
                ${book.chapters.map((chapter) => {
                  const chapterKeys = getChapterScopeKeys(book.id, chapter.id);
                  const selectedInChapter = chapterKeys.filter((key) => selected.has(key)).length;
                  return `
                    <div class="scope-chapter-group">
                      <div class="scope-chapter-head">
                        <label class="scope-parent-check">
                          <input type="checkbox" data-scope-chapter="${book.id}||${chapter.id}">
                          <span>${escapeHTML(chapter.title)}</span>
                        </label>
                        <span data-scope-chapter-count="${book.id}||${chapter.id}">${selectedInChapter}/${chapterKeys.length} 节</span>
                      </div>
                      <div class="scope-section-grid">
                        ${chapter.sections.map((section) => {
                          const key = scopeSectionKey(book.id, chapter.id, section);
                          return `
                            <label class="scope-section-check">
                              <input type="checkbox" data-scope-section="${escapeHTML(key)}" ${selected.has(key) ? "checked" : ""}>
                              <span>${escapeHTML(section)}</span>
                            </label>
                          `;
                        }).join("")}
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            </details>
          `;
        }).join("")}
      </div>
      <div class="excel-import-note">
        ${icon("info")}
        <span>勾选小节后，AI 提示词会包含教材名称、章节、小节和本轮知识点。内置演示题组仍只覆盖必修一、必修二和必修三的部分内容，其他范围请使用 AI 提示词生成。</span>
      </div>
    `;
  }

  function syncScopePickerState() {
    if (!scopePickerSelection) return;
    $$("[data-scope-book]").forEach((input) => {
      const keys = getBookScopeKeys(input.dataset.scopeBook);
      const count = keys.filter((key) => scopePickerSelection.has(key)).length;
      input.checked = count > 0 && count === keys.length;
      input.indeterminate = count > 0 && count < keys.length;
      const label = $(`[data-scope-book-count="${input.dataset.scopeBook}"]`);
      if (label) label.textContent = `${count}/${keys.length} 节`;
    });
    $$("[data-scope-chapter]").forEach((input) => {
      const [bookId, chapterId] = input.dataset.scopeChapter.split("||");
      const keys = getChapterScopeKeys(bookId, chapterId);
      const count = keys.filter((key) => scopePickerSelection.has(key)).length;
      input.checked = count > 0 && count === keys.length;
      input.indeterminate = count > 0 && count < keys.length;
      const label = $(`[data-scope-chapter-count="${input.dataset.scopeChapter}"]`);
      if (label) label.textContent = `${count}/${keys.length} 节`;
    });
    const total = $("#scopePickerSelectedCount");
    if (total) total.textContent = String(scopePickerSelection.size);
  }

  function toggleScopeKeys(keys, enabled) {
    if (!scopePickerSelection) scopePickerSelection = new Set();
    keys.forEach((key) => {
      if (enabled) scopePickerSelection.add(key);
      else scopePickerSelection.delete(key);
    });
    syncScopePickerState();
  }

  function applyScopePicker() {
    if (!scopePickerSelection?.size) {
      showToast("请至少选择一个小节。", "error");
      return;
    }
    const roundItem = getRound();
    if (!roundItem) return;
    const orderedKeys = PHYSICS_CURRICULUM.flatMap((book) => {
      return book.chapters.flatMap((chapter) => chapter.sections.map((section) => scopeSectionKey(book.id, chapter.id, section)));
    }).filter((key) => scopePickerSelection.has(key));
    roundItem.scopeSelections = orderedKeys;
    roundItem.scope = describeScopeKeys(orderedKeys);
    const selectedChapterTitles = [];
    orderedKeys.map(parseScopeSectionKey).filter(Boolean).forEach((item) => {
      if (!selectedChapterTitles.includes(item.chapter.title)) selectedChapterTitles.push(item.chapter.title);
    });
    roundItem.knowledgePoints = selectedChapterTitles;
    saveState();
    closeModal();
    scopePickerSelection = null;
    render();
    showToast(`已选择 ${orderedKeys.length} 个小节。`);
  }

  const ICONS = {
    "layout-dashboard": '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    "file-plus": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="M9 15h6"/>',
    "clipboard-check": '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    "file-text": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h8"/><path d="M8 9h2"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.08a2 2 0 0 1 1 1.74v.5a2 2 0 0 1-1 1.73l-.15.08a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.73l.15-.08a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    sparkles: '<path d="m12 3-1.9 5.1L5 10l5.1 1.9L12 17l1.9-5.1L19 10l-5.1-1.9z"/><path d="M5 3v4"/><path d="M3 5h4"/><path d="M19 17v4"/><path d="M17 19h4"/>',
    "trending-up": '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
    "trending-down": '<path d="m3 7 6 6 4-4 8 8"/><path d="M14 17h7v-7"/>',
    "alert-circle": '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    "check-circle": '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5"/><path d="M14 11v5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    "book-open": '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    "bar-chart": '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    "pen-line": '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3"/>',
    "rotate-ccw": '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    "arrow-right": '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    "file-down": '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M12 18v-6"/><path d="m9 15 3 3 3-3"/>',
    "list-filter": '<path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>',
    "calendar": '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  };

  function icon(name, extraClass = "") {
    const paths = ICONS[name] || ICONS.info;
    return `<span class="icon-slot ${extraClass}" data-icon="${name}" aria-hidden="true"><svg viewBox="0 0 24 24">${paths}</svg></span>`;
  }

  function hydrateIcons(root = document) {
    root.querySelectorAll(".icon-slot[data-icon]").forEach((slot) => {
      if (slot.querySelector("svg")) return;
      const paths = ICONS[slot.dataset.icon] || ICONS.info;
      slot.innerHTML = `<svg viewBox="0 0 24 24">${paths}</svg>`;
    });
  }

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function escapeHTML(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function round(value, digits = 0) {
    if (!Number.isFinite(Number(value))) return 0;
    const factor = 10 ** digits;
    return Math.round(Number(value) * factor) / factor;
  }

  function mean(values) {
    const nums = values.map(Number).filter(Number.isFinite);
    if (!nums.length) return 0;
    return nums.reduce((sum, value) => sum + value, 0) / nums.length;
  }

  function sum(values) {
    return values.reduce((total, value) => total + (Number(value) || 0), 0);
  }

  function formatDate(value, short = false) {
    if (!value) return "未设置";
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("zh-CN", short
      ? { month: "numeric", day: "numeric" }
      : { year: "numeric", month: "2-digit", day: "2-digit" }
    ).format(date).replaceAll("/", ".");
  }

  function todayISO() {
    const date = new Date();
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 10);
  }

  function normalizeStage(value) {
    const text = String(value || "").trim().toUpperCase();
    if (STAGES[text]) return text;
    if (text.includes("操作") || text.includes("行动") || text.includes("ACTION")) return "A";
    if (text.includes("过程") || text.includes("PROCESS")) return "P";
    if (text.includes("对象") || text.includes("OBJECT")) return "O";
    if (text.includes("图式") || text.includes("SCHEMA")) return "S";
    return "P";
  }

  function normalizeAPOS(values = {}) {
    const safe = (value) => {
      const numeric = Number(value);
      return Number.isFinite(numeric) ? clamp(numeric, 0, 100) : 0;
    };
    return {
      A: safe(values.A ?? values.action ?? values.操作),
      P: safe(values.P ?? values.process ?? values.过程),
      O: safe(values.O ?? values.object ?? values.对象),
      S: safe(values.S ?? values.schema ?? values.图式),
    };
  }

  function normalizeKnowledge(values = {}) {
    const clean = {};
    Object.entries(values || {}).forEach(([key, value]) => {
      const num = Number(value);
      if (key && Number.isFinite(num)) clean[key] = clamp(num, 0, 100);
    });
    return clean;
  }

  function scorePercent(history) {
    if (!history) return 0;
    const total = Number(history.total) || 100;
    return clamp((Number(history.score) / total) * 100, 0, 100);
  }

  function getStageScores(history) {
    if (!history) return { A: 0, P: 0, O: 0, S: 0 };
    if (history.stages) return normalizeAPOS(history.stages);
    const items = Array.isArray(history.items) ? history.items : [];
    const result = {};
    STAGE_ORDER.forEach((stage) => {
      const stageItems = items.filter((item) => normalizeStage(item.apos) === stage);
      if (!stageItems.length) {
        result[stage] = 0;
        return;
      }
      const earned = sum(stageItems.map((item) => item.earned));
      const max = sum(stageItems.map((item) => item.maxScore || item.max || 10));
      result[stage] = max ? clamp((earned / max) * 100, 0, 100) : 0;
    });
    return result;
  }

  function getKnowledgeScores(history) {
    if (!history) return {};
    if (history.knowledge) return normalizeKnowledge(history.knowledge);
    const items = Array.isArray(history.items) ? history.items : [];
    const grouped = {};
    items.forEach((item) => {
      const key = item.knowledge || "未标注知识点";
      if (!grouped[key]) grouped[key] = { earned: 0, max: 0 };
      grouped[key].earned += Number(item.earned) || 0;
      grouped[key].max += Number(item.maxScore || item.max || 10) || 10;
    });
    return Object.fromEntries(Object.entries(grouped).map(([key, value]) => [
      key,
      value.max ? clamp((value.earned / value.max) * 100, 0, 100) : 0,
    ]));
  }

  function makeSeedHistory(round, score, stages, knowledge) {
    return {
      roundId: round.id,
      roundTitle: round.title,
      date: round.date,
      score,
      total: 100,
      stages: normalizeAPOS(stages),
      knowledge: normalizeKnowledge(knowledge),
      summary: "",
    };
  }

  function createSeedState() {
    const rounds = [
      {
        id: "round_1",
        index: 1,
        title: "运动学基础",
        scope: "人教版必修一",
        date: "2026-09-18",
        status: "closed",
        questionCount: 8,
        knowledgePoints: ["匀变速直线运动", "运动图像", "自由落体", "追及相遇"],
        goal: "检验运动学概念的操作熟练度与图像转换能力，观察学生能否从公式套用走向过程表达。",
        plans: {},
        tierPlans: {},
      },
      {
        id: "round_2",
        index: 2,
        title: "牛顿运动定律",
        scope: "人教版必修一",
        date: "2026-10-16",
        status: "closed",
        questionCount: 8,
        knowledgePoints: ["牛顿第二定律", "受力分析", "连接体", "超重失重"],
        goal: "聚焦受力分析的过程完整性与连接体模型的整体调用，逐步增加综合情境。",
        plans: {},
        tierPlans: {},
      },
      {
        id: "round_3",
        index: 3,
        title: "曲线运动",
        scope: "人教版必修二",
        date: "2026-11-13",
        status: "open",
        questionCount: 8,
        knowledgePoints: ["曲线运动", "平抛运动", "圆周运动", "向心力"],
        goal: "推进平抛与圆周运动的图式建构，重点观察模型选择、方向判断和跨情境迁移。",
        plans: {},
        tierPlans: {},
      },
    ];

    const rosterSeeds = [
      {
        name: "张晨",
        no: "01",
        baseline: 82,
        attempts: [
          [82, { A: 92, P: 84, O: 74, S: 66 }, { 匀变速直线运动: 88, 运动图像: 78, 自由落体: 84, 追及相遇: 70 }],
          [86, { A: 94, P: 88, O: 82, S: 72 }, { 牛顿第二定律: 90, 受力分析: 86, 连接体: 76, 超重失重: 84 }],
        ],
        note: "计算稳定，能在熟悉情境中快速调用规律；陌生综合题的模型选择仍需放慢。",
      },
      {
        name: "李沐",
        no: "02",
        baseline: 74,
        attempts: [
          [71, { A: 80, P: 68, O: 58, S: 49 }, { 匀变速直线运动: 78, 运动图像: 62, 自由落体: 74, 追及相遇: 54 }],
          [76, { A: 86, P: 74, O: 63, S: 55 }, { 牛顿第二定律: 80, 受力分析: 70, 连接体: 57, 超重失重: 73 }],
        ],
        note: "规则记忆清楚，但过程书写跳跃。建议每次解题后补一句“这一步为什么成立”。",
      },
      {
        name: "周屿",
        no: "03",
        baseline: 63,
        attempts: [
          [58, { A: 67, P: 52, O: 43, S: 35 }, { 匀变速直线运动: 63, 运动图像: 48, 自由落体: 60, 追及相遇: 39 }],
          [64, { A: 73, P: 60, O: 49, S: 41 }, { 牛顿第二定律: 68, 受力分析: 54, 连接体: 43, 超重失重: 62 }],
        ],
        note: "公式使用已有进步，但受力图和过程拆分不稳定。适合先做低计算量、强表达的补偿题。",
      },
      {
        name: "陈一帆",
        no: "04",
        baseline: 90,
        attempts: [
          [91, { A: 96, P: 94, O: 89, S: 84 }, { 匀变速直线运动: 96, 运动图像: 92, 自由落体: 94, 追及相遇: 82 }],
          [93, { A: 98, P: 96, O: 93, S: 88 }, { 牛顿第二定律: 97, 受力分析: 95, 连接体: 88, 超重失重: 92 }],
        ],
        note: "已具备较强对象化能力，下一阶段应增加多过程、多模型的图式挑战，避免重复基础训练。",
      },
      {
        name: "赵可欣",
        no: "05",
        baseline: 68,
        attempts: [
          [66, { A: 77, P: 62, O: 51, S: 42 }, { 匀变速直线运动: 72, 运动图像: 58, 自由落体: 69, 追及相遇: 47 }],
          [69, { A: 82, P: 68, O: 56, S: 48 }, { 牛顿第二定律: 76, 受力分析: 64, 连接体: 49, 超重失重: 68 }],
        ],
        note: "认真但迁移速度偏慢。图像信息提取和图式连接需要连续几轮小步递进。",
      },
      {
        name: "王浩然",
        no: "06",
        baseline: 55,
        attempts: [
          [52, { A: 61, P: 45, O: 31, S: 25 }, { 匀变速直线运动: 58, 运动图像: 42, 自由落体: 55, 追及相遇: 34 }],
          [57, { A: 68, P: 51, O: 38, S: 29 }, { 牛顿第二定律: 62, 受力分析: 46, 连接体: 35, 超重失重: 54 }],
        ],
        note: "基础操作正在形成，需要减少同时加工的信息量，并用口头解释巩固过程。",
      },
      {
        name: "林语桐",
        no: "07",
        baseline: 79,
        attempts: [
          [78, { A: 88, P: 79, O: 68, S: 59 }, { 匀变速直线运动: 84, 运动图像: 74, 自由落体: 81, 追及相遇: 64 }],
          [81, { A: 90, P: 83, O: 72, S: 64 }, { 牛顿第二定律: 86, 受力分析: 79, 连接体: 67, 超重失重: 80 }],
        ],
        note: "过程表达完整，综合题中容易漏掉临界条件。适合用“条件清单”提高图式稳定性。",
      },
      {
        name: "沈嘉禾",
        no: "08",
        baseline: 71,
        attempts: [
          [69, { A: 81, P: 66, O: 55, S: 44 }, { 匀变速直线运动: 77, 运动图像: 61, 自由落体: 72, 追及相遇: 51 }],
          [73, { A: 85, P: 72, O: 60, S: 50 }, { 牛顿第二定律: 80, 受力分析: 67, 连接体: 53, 超重失重: 71 }],
        ],
        note: "整体呈稳步上升，关键是把“会算”进一步转化为“会解释、会选择模型”。",
      },
    ];

    const students = rosterSeeds.map((seed, index) => {
      const student = {
        id: `student_${index + 1}`,
        name: seed.name,
        studentNo: seed.no,
        baseline: seed.baseline,
        note: seed.note,
        createdAt: "2026-09-01",
        history: [],
        mistakes: [],
      };
      seed.attempts.forEach((attempt, attemptIndex) => {
        student.history.push(makeSeedHistory(
          rounds[attemptIndex],
          attempt[0],
          attempt[1],
          attempt[2]
        ));
      });
      return student;
    });

    const seedState = {
      version: 2,
      meta: {
        schoolName: "明德中学",
        className: "高二（3）班",
        term: "2026 秋季学期",
        teacherName: "林老师",
        passingScore: 60,
      },
      activeRoundId: "round_3",
      rounds,
      students,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    seedState.activeClassId = "class_seed_1";
    seedState.classes = [{
      id: "class_seed_1",
      name: seedState.meta.className,
      term: seedState.meta.term,
      createdAt: "2026-09-01",
      updatedAt: seedState.updatedAt,
      activeRoundId: seedState.activeRoundId,
      rounds: seedState.rounds,
      students: seedState.students,
    }];
    return seedState;
  }

  function normalizeRoundRecord(roundItem, index = 0) {
    return {
      ...roundItem,
      id: roundItem?.id || `round_${index + 1}`,
      index: Number(roundItem?.index) || index + 1,
      title: roundItem?.title || "待设置主题",
      plans: roundItem?.plans && typeof roundItem.plans === "object" ? roundItem.plans : {},
      tierPlans: roundItem?.tierPlans && typeof roundItem.tierPlans === "object" ? roundItem.tierPlans : {},
      knowledgePoints: Array.isArray(roundItem?.knowledgePoints) ? roundItem.knowledgePoints : [],
      scope: typeof roundItem?.scope === "string" ? roundItem.scope : "",
      scopeSelections: Array.isArray(roundItem?.scopeSelections) ? roundItem.scopeSelections : [],
    };
  }

  function normalizeStudentRecord(student) {
    return {
      ...student,
      history: Array.isArray(student?.history) ? student.history : [],
      mistakes: Array.isArray(student?.mistakes) ? student.mistakes : [],
    };
  }

  function createBlankRound(classId = "class_1", index = 1) {
    return normalizeRoundRecord({
      id: `${classId}_round_${index}_${Date.now().toString(36)}`,
      index,
      title: "待设置主题",
      scope: "",
      scopeSelections: [],
      date: todayISO(),
      status: "open",
      questionCount: 8,
      knowledgePoints: ["待设置知识点"],
      goal: "请输入本轮观察目标。",
      plans: {},
      tierPlans: {},
    }, index - 1);
  }

  function normalizeClassRecord(classRecord, index, fallbackMeta) {
    const classId = String(classRecord?.id || `class_${index + 1}`);
    const name = String(classRecord?.name || classRecord?.meta?.className || fallbackMeta.className || `班级${index + 1}`);
    const term = String(classRecord?.term || classRecord?.meta?.term || fallbackMeta.term || "");
    const students = Array.isArray(classRecord?.students)
      ? classRecord.students.map(normalizeStudentRecord)
      : [];
    let rounds = Array.isArray(classRecord?.rounds)
      ? classRecord.rounds.map((roundItem, roundIndex) => normalizeRoundRecord(roundItem, roundIndex))
      : [];
    if (!rounds.length) rounds = [createBlankRound(classId, 1)];
    const requestedRoundId = classRecord?.activeRoundId;
    const activeRoundId = rounds.some((roundItem) => roundItem.id === requestedRoundId)
      ? requestedRoundId
      : (rounds.find((roundItem) => roundItem.status === "open")?.id || rounds.at(-1)?.id);
    return {
      id: classId,
      name,
      term,
      createdAt: classRecord?.createdAt || new Date().toISOString(),
      updatedAt: classRecord?.updatedAt || new Date().toISOString(),
      activeRoundId,
      rounds,
      students,
    };
  }

  function migrateState(raw) {
    if (!raw || typeof raw !== "object") return createSeedState();
    const seed = createSeedState();
    const state = {
      ...seed,
      ...raw,
      version: 2,
      meta: { ...seed.meta, ...(raw.meta || {}) },
    };
    const fallbackMeta = state.meta;
    const sourceClasses = Array.isArray(raw.classes) && raw.classes.length
      ? raw.classes
      : [{
          id: raw.activeClassId || "class_1",
          name: raw.meta?.className || fallbackMeta.className,
          term: raw.meta?.term || fallbackMeta.term,
          students: Array.isArray(raw.students) ? raw.students : [],
          rounds: Array.isArray(raw.rounds) ? raw.rounds : [],
          activeRoundId: raw.activeRoundId,
          createdAt: raw.createdAt,
          updatedAt: raw.updatedAt,
        }];
    state.classes = sourceClasses.map((classRecord, index) => normalizeClassRecord(classRecord, index, fallbackMeta));
    state.activeClassId = state.classes.some((classRecord) => classRecord.id === raw.activeClassId)
      ? raw.activeClassId
      : state.classes[0].id;
    const activeClass = state.classes.find((classRecord) => classRecord.id === state.activeClassId) || state.classes[0];
    state.meta.className = activeClass.name;
    state.meta.term = activeClass.term || state.meta.term;
    state.students = activeClass.students;
    state.rounds = activeClass.rounds;
    state.activeRoundId = activeClass.activeRoundId;
    return state;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(STATE_BACKUP_KEY);
      return raw ? migrateState(JSON.parse(raw)) : createSeedState();
    } catch (error) {
      try {
        const backup = localStorage.getItem(STATE_BACKUP_KEY);
        return backup ? migrateState(JSON.parse(backup)) : createSeedState();
      } catch (backupError) {
        console.warn("无法读取本地数据，已载入演示数据。", backupError);
        return createSeedState();
      }
    }
  }

  let state = loadState();
  let ui = {
    view: "dashboard",
    examStudentId: state.students[0]?.id || "",
    examTab: "paper",
    profileStudentId: state.students[0]?.id || "",
    profileTab: "overview",
    reportStudentId: state.students[0]?.id || "",
  };
  let rosterImportState = null;
  let scopePickerSelection = null;
  let questionBankState = {
    loaded: false,
    loading: false,
    error: "",
    questions: [],
    filters: { bookId: "", chapterId: "", section: "", difficulty: "", apos: "", search: "" },
  };
  let bankImportState = null;
  let bankManualState = null;
  const AI_SERVER_BASE = "";
  let aiStatus = {
    serverOnline: false,
    configured: false,
    baseUrl: "",
    model: "",
    protocol: "responses",
    hasApiKey: false,
  };
  let onlineGenerationRunning = false;
  let serverStateSaveTimer = null;
  const AI_SERVICE_PRESETS = {
    deepseek_flash: {
      label: "DeepSeek Flash",
      protocol: "chat",
      baseUrl: "https://api.deepseek.com",
      model: "deepseek-flash",
    },
    deepseek_pro: {
      label: "DeepSeek V4 Pro",
      protocol: "chat",
      baseUrl: "https://api.deepseek.com",
      model: "deepseek-v4-pro",
    },
    custom: {
      label: "自定义 OpenAI 兼容接口",
      protocol: "chat",
      baseUrl: "https://api.openai.com/v1",
      model: "",
    },
  };
  const TIER_DEFINITIONS = {
    wake: {
      id: "wake",
      name: "概念唤醒层",
      short: "Ⅰ层",
      focus: "操作 → 过程",
      description: "先恢复基本概念、物理量方向与单位，降低同时加工的信息量。",
      stageMix: { A: 0.5, P: 0.3, O: 0.15, S: 0.05 },
      difficulty: "1 级",
    },
    rule: {
      id: "rule",
      name: "规则支持层",
      short: "Ⅱ层",
      focus: "操作 → 过程",
      description: "在有支架的条件下稳定公式选择、受力分析和基本步骤。",
      stageMix: { A: 0.35, P: 0.4, O: 0.2, S: 0.05 },
      difficulty: "1～2 级",
    },
    process: {
      id: "process",
      name: "过程建立层",
      short: "Ⅲ层",
      focus: "过程 → 对象",
      description: "减少样例依赖，强化独立推导、步骤说明和结果检查。",
      stageMix: { A: 0.15, P: 0.45, O: 0.3, S: 0.1 },
      difficulty: "2 级",
    },
    object: {
      id: "object",
      name: "对象联结层",
      short: "Ⅳ层",
      focus: "过程 → 对象",
      description: "训练图像、公式、文字和情境之间的转换，形成可调用的对象。",
      stageMix: { A: 0.05, P: 0.25, O: 0.5, S: 0.2 },
      difficulty: "2～3 级",
    },
    transfer: {
      id: "transfer",
      name: "迁移挑战层",
      short: "Ⅴ层",
      focus: "对象 → 图式",
      description: "增加多过程、多概念联结和陌生情境，挑战关系图式与迁移。",
      stageMix: { A: 0.05, P: 0.15, O: 0.35, S: 0.45 },
      difficulty: "3～4 级",
    },
  };

  function saveState() {
    state.updatedAt = new Date().toISOString();
    syncActiveClassToState();
    try {
      const existing = localStorage.getItem(STORAGE_KEY);
      if (existing) localStorage.setItem(STATE_BACKUP_KEY, existing);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      showToast("本地存储空间不足，请先导出数据备份。", "error");
      console.error(error);
    }
    scheduleStateServerSave();
  }

  function scheduleStateServerSave() {
    if (!SERVER_STATE_PERSIST) return;
    clearTimeout(serverStateSaveTimer);
    serverStateSaveTimer = setTimeout(async () => {
      try {
        await fetch("/api/app-state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ state }),
        });
      } catch {
        // Browser-local data remains available when the local service is offline.
      }
    }, 350);
  }

  async function restoreStateFromServer() {
    if (!SERVER_STATE_PERSIST) return false;
    try {
      const response = await fetch("/api/app-state", { cache: "no-store" });
      if (!response.ok) return false;
      const payload = await response.json();
      const remote = payload?.state;
      if (!remote || !Array.isArray(remote.students) || !Array.isArray(remote.rounds)) {
        if (HAD_LOCAL_STATE) scheduleStateServerSave();
        return false;
      }
      const localTime = new Date(state.updatedAt || 0).getTime();
      const remoteTime = new Date(remote.updatedAt || 0).getTime();
      if (HAD_LOCAL_STATE && localTime >= remoteTime) {
        scheduleStateServerSave();
        return false;
      }
      state = migrateState(remote);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      localStorage.setItem(STATE_BACKUP_KEY, JSON.stringify(state));
      const firstStudentId = state.students[0]?.id || "";
      if (!state.students.some((student) => student.id === ui.profileStudentId)) ui.profileStudentId = firstStudentId;
      if (!state.students.some((student) => student.id === ui.examStudentId)) ui.examStudentId = firstStudentId;
      if (!state.students.some((student) => student.id === ui.reportStudentId)) ui.reportStudentId = firstStudentId;
      render();
      showToast("已从本地服务恢复最新班级数据。");
      return true;
    } catch {
      return false;
    }
  }

  function getStudent(id) {
    return state.students.find((student) => student.id === id) || state.students[0];
  }

  function getRound(id = state.activeRoundId) {
    return state.rounds.find((roundItem) => roundItem.id === id);
  }

  function getActiveClassRecord() {
    return state.classes?.find((classRecord) => classRecord.id === state.activeClassId) || state.classes?.[0];
  }

  function syncActiveClassToState() {
    if (!Array.isArray(state.classes)) state.classes = [];
    let record = getActiveClassRecord();
    if (!record) {
      record = {
        id: state.activeClassId || uid("class"),
        name: state.meta.className,
        term: state.meta.term,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        activeRoundId: state.activeRoundId,
        rounds: state.rounds,
        students: state.students,
      };
      state.classes.push(record);
      state.activeClassId = record.id;
    }
    record.name = state.meta.className;
    record.term = state.meta.term;
    record.students = state.students;
    record.rounds = state.rounds;
    record.activeRoundId = state.activeRoundId;
    record.updatedAt = new Date().toISOString();
    return record;
  }

  function applyClassRecordToState(classRecord) {
    state.activeClassId = classRecord.id;
    state.meta.className = classRecord.name;
    state.meta.term = classRecord.term || state.meta.term;
    state.students = classRecord.students;
    state.rounds = classRecord.rounds;
    state.activeRoundId = classRecord.activeRoundId;
  }

  function resetUiForActiveClass() {
    const firstStudentId = state.students[0]?.id || "";
    ui.examStudentId = firstStudentId;
    ui.profileStudentId = firstStudentId;
    ui.reportStudentId = firstStudentId;
    ui.examTab = "paper";
    ui.profileTab = "overview";
  }

  function switchClass(classId, { silent = false } = {}) {
    if (!classId || classId === state.activeClassId) return false;
    captureRoundSettings();
    syncActiveClassToState();
    const target = state.classes.find((classRecord) => classRecord.id === classId);
    if (!target) {
      showToast("没有找到该班级。", "error");
      return false;
    }
    applyClassRecordToState(target);
    resetUiForActiveClass();
    saveState();
    closeModal();
    render();
    if (!silent) showToast(`已切换到${target.name}。`);
    return true;
  }

  function getLatestHistory(student) {
    if (!student?.history?.length) return null;
    return [...student.history].sort((a, b) => {
      const roundA = state.rounds.find((item) => item.id === a.roundId)?.index || 0;
      const roundB = state.rounds.find((item) => item.id === b.roundId)?.index || 0;
      return roundB - roundA || String(b.date).localeCompare(String(a.date));
    })[0];
  }

  function getStudentStats(student) {
    const history = [...(student?.history || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const latest = getLatestHistory(student);
    const scores = history.map(scorePercent);
    const latestStage = getStageScores(latest);
    const aggregateStage = {};
    STAGE_ORDER.forEach((stage) => {
      aggregateStage[stage] = round(mean(history.map((item) => getStageScores(item)[stage])), 0);
    });
    const knowledge = {};
    history.forEach((attempt) => {
      Object.entries(getKnowledgeScores(attempt)).forEach(([key, value]) => {
        if (!knowledge[key]) knowledge[key] = [];
        knowledge[key].push(value);
      });
    });
    const knowledgeAvg = Object.fromEntries(Object.entries(knowledge).map(([key, values]) => [key, round(mean(values), 0)]));
    const trend = scores.length > 1 ? round(scores.at(-1) - scores[0], 0) : 0;
    const shortTrend = scores.length > 1 ? round(scores.at(-1) - scores.at(-2), 0) : 0;
    const weakestStage = [...STAGE_ORDER].sort((a, b) => latestStage[a] - latestStage[b])[0];
    const strongestStage = [...STAGE_ORDER].sort((a, b) => latestStage[b] - latestStage[a])[0];
    return {
      history,
      latest,
      scores,
      average: round(mean(scores), 0),
      current: round(scores.at(-1) || 0, 0),
      trend,
      shortTrend,
      latestStage,
      aggregateStage,
      knowledgeAvg,
      weakestStage,
      strongestStage,
    };
  }

  function getClassStats() {
    const attempts = state.students.map((student) => ({
      student,
      latest: getLatestHistory(student),
      stats: getStudentStats(student),
    })).filter((item) => item.latest);
    const stages = {};
    STAGE_ORDER.forEach((stage) => {
      stages[stage] = round(mean(attempts.map((item) => item.stats.latestStage[stage])), 0);
    });
    const knowledge = {};
    attempts.forEach(({ latest }) => {
      Object.entries(getKnowledgeScores(latest)).forEach(([key, value]) => {
        if (!knowledge[key]) knowledge[key] = [];
        knowledge[key].push(value);
      });
    });
    const knowledgeAvg = Object.fromEntries(Object.entries(knowledge).map(([key, values]) => [key, round(mean(values), 0)]));
    const average = round(mean(attempts.map((item) => scorePercent(item.latest))), 1);
    const attention = attempts.filter(({ latest, stats }) => scorePercent(latest) < state.meta.passingScore || stats.shortTrend <= -5);
    return { attempts, stages, knowledgeAvg, average, attention };
  }

  function buildStudentPlacement(student) {
    const stats = getStudentStats(student);
    const hasHistory = stats.history.length > 0;
    const baseline = Number(student.baseline);
    const current = hasHistory ? stats.current : (Number.isFinite(baseline) ? baseline : 60);
    const average = hasHistory ? stats.average : current;
    const stages = hasHistory
      ? stats.latestStage
      : { A: current, P: current, O: Math.max(0, current - 5), S: Math.max(0, current - 10) };
    const stageReadiness = stages.A * 0.15 + stages.P * 0.25 + stages.O * 0.3 + stages.S * 0.3;
    const achievement = current * 0.65 + average * 0.35;
    const placement = achievement * 0.72 + stageReadiness * 0.28;
    return {
      student,
      stats,
      hasHistory,
      current: round(current, 1),
      average: round(average, 1),
      stages,
      placement: round(placement, 1),
    };
  }

  function getTierAssignments() {
    const tierIds = Object.keys(TIER_DEFINITIONS);
    const raw = state.students.map(buildStudentPlacement);
    const assignments = new Map();
    if (!raw.length) return assignments;
    const sorted = [...raw].sort((a, b) => a.placement - b.placement || a.current - b.current);
    const denominator = Math.max(1, sorted.length - 1);

    sorted.forEach((item, index) => {
      const percentile = sorted.length === 1 ? 0.5 : index / denominator;
      const relativeLevel = clamp(Math.floor(percentile * 5), 0, 4);
      const absoluteLevel = item.placement < 45
        ? 0
        : item.placement < 55
          ? 1
          : item.placement < 65
            ? 2
            : item.placement < 75
              ? 3
              : 4;
      let level = clamp(Math.round(relativeLevel * 0.65 + absoluteLevel * 0.35), 0, 4);

      if (item.stages.A < 45 && level > 1) level -= 1;
      if (item.stages.P < 50 && level > 2) level -= 1;
      if (item.stages.O < 50 && level > 3) level -= 1;
      if (item.stats.shortTrend <= -8 && level > 1) level -= 1;
      if (item.stages.S >= 70 && item.stats.shortTrend >= 0 && level < 4) level += 1;
      level = clamp(level, 0, 4);

      assignments.set(item.student.id, {
        tierId: tierIds[level],
        tier: TIER_DEFINITIONS[tierIds[level]],
        level,
        placement: item.placement,
        current: item.current,
        average: item.average,
        stages: item.stages,
        stats: item.stats,
      });
    });

    const uniqueLevels = new Set([...assignments.values()].map((item) => item.level));
    const desiredLevels = Math.min(5, sorted.length);
    if (uniqueLevels.size < desiredLevels && sorted.length >= 5) {
      sorted.forEach((item, index) => {
        const level = clamp(Math.floor((index / denominator) * 5), 0, 4);
        assignments.set(item.student.id, {
          tierId: tierIds[level],
          tier: TIER_DEFINITIONS[tierIds[level]],
          level,
          placement: item.placement,
          current: item.current,
          average: item.average,
          stages: item.stages,
          stats: item.stats,
        });
      });
    }
    return assignments;
  }

  function classifyStudentTier(student, assignments = null) {
    return (assignments || getTierAssignments()).get(student.id);
  }

  function getTierGroups() {
    const groups = Object.fromEntries(Object.keys(TIER_DEFINITIONS).map((tierId) => [tierId, []]));
    const assignments = getTierAssignments();
    state.students.forEach((student) => {
      const classification = assignments.get(student.id);
      if (!classification) return;
      groups[classification.tierId].push({ student, classification });
    });
    return groups;
  }

  function aggregateTierProfile(entries) {
    const stages = {};
    STAGE_ORDER.forEach((stage) => {
      stages[stage] = round(mean(entries.map(({ classification }) => classification.stages[stage])), 0);
    });
    const knowledge = {};
    entries.forEach(({ student }) => {
      const latest = getLatestHistory(student);
      Object.entries(getKnowledgeScores(latest)).forEach(([name, value]) => {
        if (!knowledge[name]) knowledge[name] = [];
        knowledge[name].push(value);
      });
    });
    const knowledgeAvg = Object.fromEntries(Object.entries(knowledge).map(([name, values]) => [
      name,
      round(mean(values), 0),
    ]));
    return {
      stages,
      knowledgeAvg,
      currentAvg: round(mean(entries.map(({ classification }) => classification.current)), 1),
      placementAvg: round(mean(entries.map(({ classification }) => classification.placement)), 1),
      scoreMin: round(Math.min(...entries.map(({ classification }) => classification.current)), 1),
      scoreMax: round(Math.max(...entries.map(({ classification }) => classification.current)), 1),
    };
  }

  function allocateTierQuestionCounts(stageMix, total) {
    const raw = STAGE_ORDER.map((stage) => ({
      stage,
      exact: (stageMix[stage] || 0) * total,
    }));
    const counts = Object.fromEntries(raw.map((item) => [item.stage, Math.floor(item.exact)]));
    let remaining = total - sum(Object.values(counts));
    const byRemainder = [...raw].sort((a, b) => (b.exact - Math.floor(b.exact)) - (a.exact - Math.floor(a.exact)));
    let index = 0;
    while (remaining > 0) {
      counts[byRemainder[index % byRemainder.length].stage] += 1;
      remaining -= 1;
      index += 1;
    }
    return counts;
  }

  function buildTierPrompt(tier, entries, roundItem) {
    const profile = aggregateTierProfile(entries);
    const counts = allocateTierQuestionCounts(tier.stageMix, roundItem.questionCount || 8);
    const weakKnowledge = Object.entries(profile.knowledgeAvg).sort((a, b) => a[1] - b[1]).slice(0, 4);
    return `你是一名熟悉中国高中物理课程标准和 APOS 理论的高中物理教师。请为同一学习层级的学生生成一份共享诊断卷。

【层级信息】
层级：${tier.name}（${tier.short}）
层级目标：${tier.focus}
层级说明：${tier.description}
学生人数：${entries.length}
最近成绩范围：${profile.scoreMin}～${profile.scoreMax} 分
最近均分：${profile.currentAvg} 分
分层指数均值：${profile.placementAvg}
建议难度：${tier.difficulty}

【层级 APOS 画像】
操作 Action：${profile.stages.A}%
过程 Process：${profile.stages.P}%
对象 Object：${profile.stages.O}%
图式 Schema：${profile.stages.S}%
共同薄弱知识点：${weakKnowledge.map(([name, value]) => `${name} ${value}%`).join("；") || "暂无足够知识点数据"}

【本轮范围】
${formatScopeForPrompt(roundItem)}
主题：${roundItem.title}
知识点范围：${(roundItem.knowledgePoints || []).join("、")}
观察目标：${roundItem.goal}

【题目分配】
总题量：${roundItem.questionCount || 8}
操作类：${counts.A} 题
过程类：${counts.P} 题
对象类：${counts.O} 题
图式类：${counts.S} 题

【命题要求】
1. 这份卷供本层级全体学生共用，不要针对某个学生。
2. 题目必须严格限定在上述教材、章节和小节范围。
3. 按照指定 APOS 数量分配题目，整体难度符合 ${tier.difficulty}。
4. 题目情境完整，数据合理，答案明确，并提供可执行的评分要点。
5. 避免同名知识点机械重复，应在不同表征和情境中诊断该层级的关键障碍。
6. 只输出 JSON，不要代码围栏，不要解释文字。

【输出结构】
{
  "tierId": "${tier.id}",
  "tierName": "${tier.name}",
  "diagnosis": "本卷的层级命题依据",
  "questions": [
    {
      "id": "q1",
      "apos": "P",
      "knowledge": "知识点名称",
      "level": 2,
      "stem": "完整题干",
      "answer": "参考答案",
      "rubric": "评分要点",
      "maxScore": 10,
      "target": "层级目标",
      "rationale": "为什么该层级需要这道题"
    }
  ]
}`;
  }

  function activeRoundPlans(roundItem = getRound()) {
    return Object.values(roundItem?.plans || {});
  }

  function roundPlanCount(roundItem = getRound()) {
    return activeRoundPlans(roundItem).filter((plan) => Array.isArray(plan.questions) && plan.questions.length).length;
  }

  function roundHistorySummary(roundItem) {
    const histories = state.students
      .map((student) => student.history.find((history) => history.roundId === roundItem.id))
      .filter(Boolean);
    return {
      count: histories.length,
      average: round(mean(histories.map(scorePercent)), 1),
    };
  }

  function stageBadge(stage) {
    const safe = normalizeStage(stage);
    return `<span class="stage-badge stage-${safe}">${STAGES[safe].label} · ${STAGES[safe].en}</span>`;
  }

  function scoreTone(value) {
    if (value < 50) return "weak";
    if (value < 65) return "warn";
    return "";
  }

  function avatarClass(index) {
    return ["", "warm", "cool", "alert"][index % 4];
  }

  function showToast(message, type = "success") {
    const region = $("#toastRegion");
    if (!region) return;
    const toast = document.createElement("div");
    toast.className = `toast ${type === "error" ? "error" : ""}`;
    toast.innerHTML = `${icon(type === "error" ? "alert-circle" : "check-circle")}<span>${escapeHTML(message)}</span>`;
    region.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  }

  function renderShell() {
    $("#sidebarClassName").textContent = state.meta.className;
    $("#sidebarTerm").textContent = state.meta.term;
    $("#teacherName").textContent = state.meta.teacherName;
    $("#teacherAvatar").textContent = state.meta.teacherName.slice(0, 1) || "师";
    $("#pageCrumb").textContent = VIEW_META[ui.view].crumb;
    const activeRound = getRound();
    $("#currentRoundLabel").textContent = activeRound
      ? `第 ${activeRound.index} 轮 · ${activeRound.title}`
      : "尚未创建轮次";
    const planCount = roundPlanCount(activeRound);
    const examNavCount = $("#examNavCount");
    examNavCount.textContent = planCount ? String(planCount) : "";
    examNavCount.dataset.zero = planCount ? "false" : "true";
    $$(".nav-item").forEach((button) => {
      button.classList.toggle("active", button.dataset.view === ui.view);
    });
  }

  function render() {
    renderShell();
    const main = $("#appMain");
    let content = "";
    if (ui.view === "dashboard") content = renderDashboard();
    else if (ui.view === "exams") content = renderExams();
    else if (ui.view === "grading") content = renderGrading();
    else if (ui.view === "bank") content = renderQuestionBank();
    else if (ui.view === "profiles") content = renderProfiles();
    else if (ui.view === "reports") content = renderReports();
    main.innerHTML = `<div class="fade-in">${content}</div>`;
    hydrateIcons(document);
    document.body.classList.remove("menu-open");
  }

  function pageHead(title, subtitle, actions = "") {
    return `
      <header class="page-head">
        <div class="page-title">
          <h1>${escapeHTML(title)}</h1>
          <p>${escapeHTML(subtitle)}</p>
        </div>
        ${actions ? `<div class="page-actions">${actions}</div>` : ""}
      </header>
    `;
  }

  function renderWorkflow(roundItem) {
    const planCount = roundPlanCount(roundItem);
    const resultCount = state.students.filter((student) => student.history.some((item) => item.roundId === roundItem.id)).length;
    const statuses = [
      planCount >= state.students.length && state.students.length ? "done" : "active",
      planCount ? "done" : "",
      resultCount ? "done" : planCount ? "active" : "",
      resultCount ? "done" : "",
    ];
    const labels = [
      ["分层命题", `${planCount}/${state.students.length} 人已生成`],
      ["组织施测", roundItem.date ? formatDate(roundItem.date, true) : "待定日期"],
      ["逐题批改", resultCount ? `${resultCount} 人已归档` : "等待阅卷"],
      ["档案更新", resultCount ? "画像已同步" : "等待成绩"],
    ];
    return `
      <section class="panel">
        <div class="panel-head">
          <div class="panel-title">
            <h2>当前轮次闭环</h2>
            <p>第 ${roundItem.index} 轮 · ${escapeHTML(roundItem.title)}</p>
          </div>
          <button class="text-button" type="button" data-view="exams">进入本轮</button>
        </div>
        <div class="workflow-strip">
          ${labels.map(([title, subtitle], index) => `
            <div class="workflow-step ${statuses[index]}">
              <div class="workflow-step-head">
                <span class="workflow-number">${statuses[index] === "done" ? "✓" : index + 1}</span>
                <strong>${title}</strong>
              </div>
              <p>${escapeHTML(subtitle)}</p>
            </div>
          `).join("")}
        </div>
      </section>
    `;
  }

  function renderDashboard() {
    const classStats = getClassStats();
    const roundItem = getRound();
    const planCount = roundPlanCount(roundItem);
    const resultCount = roundItem
      ? state.students.filter((student) => student.history.some((item) => item.roundId === roundItem.id)).length
      : 0;
    const focusStudents = state.students
      .map((student, index) => ({ student, index, stats: getStudentStats(student) }))
      .filter((item) => item.stats.latest)
      .sort((a, b) => {
        const riskA = (100 - a.stats.current) + Math.max(0, -a.stats.shortTrend) * 1.5;
        const riskB = (100 - b.stats.current) + Math.max(0, -b.stats.shortTrend) * 1.5;
        return riskB - riskA;
      })
      .slice(0, 5);
    const knowledgeRows = Object.entries(classStats.knowledgeAvg)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 5);
    const recentRounds = [...state.rounds].sort((a, b) => b.index - a.index).slice(0, 4);
    const avgTrend = round(classStats.average - mean(
      classStats.attempts.map(({ stats }) => stats.scores.at(-2) || stats.scores.at(-1) || 0)
    ), 1);

    return `
      ${pageHead(
        "教学总览",
        `${state.meta.term} · 以 APOS 阶段观察学生的物理理解进程`,
        `
          <button class="button" type="button" data-view="profiles">${icon("users")}查看学生档案</button>
          <button class="button primary" type="button" data-view="exams">${icon("sparkles")}准备本轮命题</button>
        `
      )}

      <section class="metric-grid" aria-label="班级核心指标">
        <article class="metric-card">
          <div class="metric-top">
            <span class="metric-label">班级人数</span>
            <span class="metric-icon">${icon("users")}</span>
          </div>
          <div class="metric-value">${state.students.length}<small>人</small></div>
          <div class="metric-foot">已建立 ${classStats.attempts.length} 份连续学习档案</div>
        </article>
        <article class="metric-card">
          <div class="metric-top">
            <span class="metric-label">最近一次均分</span>
            <span class="metric-icon">${icon("bar-chart")}</span>
          </div>
          <div class="metric-value">${classStats.average || "—"}<small>分</small></div>
          <div class="metric-foot ${avgTrend >= 0 ? "trend-up" : "trend-down"}">
            ${icon(avgTrend >= 0 ? "trending-up" : "trending-down")}
            较上一次 ${avgTrend >= 0 ? "+" : ""}${avgTrend} 分
          </div>
        </article>
        <article class="metric-card">
          <div class="metric-top">
            <span class="metric-label">本轮命题进度</span>
            <span class="metric-icon">${icon("file-plus")}</span>
          </div>
          <div class="metric-value">${planCount}<small>/ ${state.students.length} 人</small></div>
          <div class="metric-foot">${planCount ? "已生成个体化题组" : "尚未生成本轮题组"}</div>
        </article>
        <article class="metric-card">
          <div class="metric-top">
            <span class="metric-label">重点关注</span>
            <span class="metric-icon">${icon("alert-circle")}</span>
          </div>
          <div class="metric-value">${classStats.attention.length}<small>人</small></div>
          <div class="metric-foot">${resultCount ? `本轮已归档 ${resultCount} 人` : "按最近成绩与趋势识别"}</div>
        </article>
      </section>

      <div class="dashboard-grid">
        <div class="stack">
          ${renderWorkflow(roundItem)}
          <section class="panel">
            <div class="panel-head">
              <div class="panel-title">
                <h2>本轮优先关注</h2>
                <p>综合最近成绩、短期变化与薄弱阶段排序</p>
              </div>
              <button class="text-button" type="button" data-view="profiles">查看全部</button>
            </div>
            <div class="focus-list">
              ${focusStudents.map(({ student, index, stats }) => `
                <div class="focus-row" role="button" tabindex="0" data-student-id="${student.id}" data-go-profile="true">
                  <span class="student-avatar ${avatarClass(index)}">${escapeHTML(student.name.slice(-1))}</span>
                  <div class="focus-copy">
                    <strong>${escapeHTML(student.name)}</strong>
                    <span>${STAGES[stats.weakestStage].label}阶段偏弱 · ${escapeHTML(weakKnowledgeText(stats))}</span>
                  </div>
                  <div class="focus-score">
                    <strong>${stats.current}</strong>
                    <span class="${stats.shortTrend >= 0 ? "trend-up" : "trend-down"}">${stats.shortTrend >= 0 ? "+" : ""}${stats.shortTrend}</span>
                  </div>
                </div>
              `).join("")}
            </div>
          </section>
        </div>

        <div class="stack">
          <section class="panel">
            <div class="panel-head">
              <div class="panel-title">
                <h2>班级 APOS 画像</h2>
                <p>最近一次已完成测验</p>
              </div>
              <span class="tag">${classStats.attempts.length} 份样本</span>
            </div>
            <div class="panel-body">
              <div class="radar-wrap">${renderRadar(classStats.stages)}</div>
              <div class="stage-legend">
                ${STAGE_ORDER.map((stage) => `
                  <div class="stage-legend-item">
                    <i data-stage-dot="${stage}"></i>
                    <span>${STAGES[stage].label}</span>
                    <strong>${classStats.stages[stage]}</strong>
                  </div>
                `).join("")}
              </div>
            </div>
          </section>

          <section class="panel">
            <div class="panel-head">
              <div class="panel-title">
                <h2>知识点掌握</h2>
                <p>由最近一次逐题结果聚合</p>
              </div>
            </div>
            <div class="panel-body">
              <div class="knowledge-heatmap">
                ${knowledgeRows.map(([name, value]) => `
                  <div class="heat-row">
                    <span>${escapeHTML(name)}</span>
                    <div class="heat-bar"><i class="${scoreTone(value)}" style="width:${value}%"></i></div>
                    <strong>${value}</strong>
                  </div>
                `).join("")}
              </div>
            </div>
          </section>
        </div>
      </div>

      <section class="panel" style="margin-top:16px">
        <div class="panel-head">
          <div class="panel-title">
            <h2>轮次记录</h2>
            <p>每次批改都会沉淀为后续命题依据</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>轮次</th>
                <th>主题</th>
                <th>日期</th>
                <th>状态</th>
                <th>完成人数</th>
                <th>班级均分</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${recentRounds.map((roundRow) => {
                const summary = roundHistorySummary(roundRow);
                return `
                  <tr>
                    <td class="strong">第 ${roundRow.index} 轮</td>
                    <td>${escapeHTML(roundRow.title)}</td>
                    <td>${formatDate(roundRow.date)}</td>
                    <td><span class="status-badge ${roundRow.status}">${roundRow.status === "closed" ? "已归档" : "进行中"}</span></td>
                    <td>${summary.count}/${state.students.length}</td>
                    <td class="strong">${summary.average || "—"}</td>
                    <td><button class="text-button" type="button" data-view="${roundRow.status === "open" ? "exams" : "profiles"}">${roundRow.status === "open" ? "继续本轮" : "查看记录"}</button></td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  function weakKnowledgeText(stats) {
    const rows = Object.entries(stats.knowledgeAvg).sort((a, b) => a[1] - b[1]);
    return rows.length ? `${rows[0][0]} ${rows[0][1]}%` : "等待更多测评分项";
  }

  function renderRadar(values, size = 244) {
    const center = size / 2;
    const radius = size * 0.34;
    const pointsAt = (factor) => STAGE_ORDER.map((stage, index) => {
      const angle = (-Math.PI / 2) + index * (Math.PI / 2);
      return [
        center + Math.cos(angle) * radius * factor,
        center + Math.sin(angle) * radius * factor,
      ];
    });
    const rings = [1, 0.75, 0.5, 0.25].map((factor) => {
      const points = pointsAt(factor).map(([x, y]) => `${x},${y}`).join(" ");
      return `<polygon class="radar-grid" points="${points}"/>`;
    }).join("");
    const dataPoints = STAGE_ORDER.map((stage, index) => {
      const factor = clamp((Number(values[stage]) || 0) / 100, 0.02, 1);
      const angle = (-Math.PI / 2) + index * (Math.PI / 2);
      return [
        center + Math.cos(angle) * radius * factor,
        center + Math.sin(angle) * radius * factor,
      ];
    });
    const labelPositions = [
      [center, 20, "middle"],
      [size - 10, center + 2, "end"],
      [center, size - 10, "middle"],
      [10, center + 2, "start"],
    ];
    return `
      <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="APOS 四维雷达图">
        ${rings}
        <line class="radar-grid" x1="${center}" y1="${center - radius}" x2="${center}" y2="${center + radius}"/>
        <line class="radar-grid" x1="${center - radius}" y1="${center}" x2="${center + radius}" y2="${center}"/>
        <polygon class="radar-data" points="${dataPoints.map(([x, y]) => `${x},${y}`).join(" ")}"/>
        ${dataPoints.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#146b5a"/>`).join("")}
        ${STAGE_ORDER.map((stage, index) => `
          <text class="radar-label" x="${labelPositions[index][0]}" y="${labelPositions[index][1]}" text-anchor="${labelPositions[index][2]}">${STAGES[stage].label} ${round(values[stage] || 0)}</text>
        `).join("")}
      </svg>
    `;
  }

  function renderExams() {
    const roundItem = getRound();
    if (!roundItem) {
      return `${pageHead("本轮命题", "尚无可用轮次")}<section class="panel"><div class="empty-state">${icon("file-plus")}<h3>尚未创建轮次</h3><p>可以在班级与数据设置中重置演示数据。</p></div></section>`;
    }
    if (!state.students.some((student) => student.id === ui.examStudentId)) {
      ui.examStudentId = state.students[0]?.id || "";
    }
    const selectedStudent = getStudent(ui.examStudentId);
    const plan = roundItem.plans?.[selectedStudent?.id];
    const planCount = roundPlanCount(roundItem);
    const expectedDemoBank = resolveDemoQuestionBank(roundItem);
    const demoPlans = Object.values(roundItem.plans || {}).filter((item) => item.source === "demo" && item.questions?.length);
    const demoRangeOutdated = demoPlans.length > 0 && (
      !expectedDemoBank
      || demoPlans.some((item) => !demoPlanMatchesBank(item, expectedDemoBank, roundItem))
    );
    const tierAssignments = getTierAssignments();
    const actions = `
      <button class="button primary" type="button" data-action="open-tiered-paper">${icon("users")}AI 分层出卷</button>
      <button class="button" type="button" data-action="open-online-paper">${icon("sparkles")}单人 AI 出卷</button>
      <button class="button" type="button" data-action="open-ai-import">${icon("upload")}导入 AI 结果</button>
      <button class="button" type="button" data-action="copy-all-prompts">${icon("copy")}复制提示词</button>
      <button class="button" type="button" data-action="open-paper-pdf" ${planCount ? "" : "disabled"}>${icon("file-down")}导出打印 PDF</button>
      <button class="button" type="button" data-action="generate-demo">${icon("book-open")}${expectedDemoBank ? "离线样例" : "查看离线范围"}</button>
      <button class="button" type="button" data-action="open-mistake-review">${icon("clipboard-check")}错题复盘</button>
    `;

    return `
      ${pageHead(
        ui.examTab === "paper" ? "本轮命题" : "AI 命题提示词",
        `第 ${roundItem.index} 轮 · ${roundItem.title} · 已完成 ${planCount}/${state.students.length} 人`,
        actions
      )}

      ${demoRangeOutdated ? `
        <div class="callout warn" style="margin-bottom:16px">
          ${icon("alert-circle")}
          <span>当前题组可能是在教材范围修改前生成的，已与“${escapeHTML(roundItem.scope || "当前范围")}”不一致。</span>
          <button class="button small" type="button" data-action="generate-demo">${icon("rotate-ccw")}按当前范围重新生成</button>
        </div>
      ` : ""}

      <section class="panel" style="margin-bottom:16px">
        <div class="panel-head">
          <div class="panel-title">
            <h2>轮次设置</h2>
            <p>命题目标会成为每位学生 AI 提示词的核心上下文</p>
          </div>
          <button class="button small" type="button" data-action="save-round-settings">${icon("check-circle")}保存设置</button>
        </div>
        <div class="panel-body">
          <div class="form-grid">
            <div class="field">
              <label for="roundTitle">轮次主题</label>
              <input id="roundTitle" data-round-field="title" value="${escapeHTML(roundItem.title)}">
            </div>
            <div class="field full">
              <label>教材与章节范围</label>
              ${renderRoundScopeSelector(roundItem)}
            </div>
            <div class="field">
              <label for="roundDate">施测日期</label>
              <input id="roundDate" type="date" data-round-field="date" value="${escapeHTML(roundItem.date)}">
            </div>
            <div class="field">
              <label for="roundQuestionCount">每人题量</label>
              <input id="roundQuestionCount" type="number" min="4" max="16" data-round-field="questionCount" value="${roundItem.questionCount || 8}">
            </div>
            <div class="field full">
              <label for="roundKnowledge">知识点范围</label>
              <input id="roundKnowledge" data-round-field="knowledgePoints" value="${escapeHTML(roundItem.knowledgePoints.join("、"))}">
            </div>
            <div class="field full">
              <label for="roundGoal">本轮观察目标</label>
              <textarea id="roundGoal" data-round-field="goal" style="min-height:70px">${escapeHTML(roundItem.goal)}</textarea>
            </div>
          </div>
        </div>
      </section>

      <div class="exam-layout">
        <aside class="panel student-rail">
          <div class="rail-head">
            <h2>学生题组</h2>
            <p>${planCount} 人已生成 · APOS 分层</p>
          </div>
          <div class="rail-list">
            ${state.students.map((student, index) => {
              const studentPlan = roundItem.plans?.[student.id];
              const stats = getStudentStats(student);
              const tierInfo = tierAssignments.get(student.id)?.tier || TIER_DEFINITIONS.wake;
              return `
                <button class="rail-student ${student.id === ui.examStudentId ? "active" : ""}" type="button" data-action="select-exam-student" data-student-id="${student.id}">
                  <span class="student-avatar ${avatarClass(index)}">${escapeHTML(student.name.slice(-1))}</span>
                  <span>
                    <strong>${escapeHTML(student.name)}</strong>
                    <span>${studentPlan ? `${studentPlan.questions.length} 题 · ${sourceLabel(studentPlan.source)}${studentPlan.tierShort ? ` · ${studentPlan.tierShort}` : ""}` : `${tierInfo.short} · ${STAGES[stats.weakestStage].label}待强化`}</span>
                  </span>
                  ${icon("chevron-right")}
                </button>
              `;
            }).join("")}
          </div>
        </aside>

        <section class="panel">
          <div class="panel-head">
            <div class="panel-title">
              <h2>${escapeHTML(selectedStudent?.name || "学生")} · ${ui.examTab === "paper" ? "专属题组" : "命题提示词"}</h2>
              <p>${plan ? `${plan.tierName ? `${plan.tierName} · ` : ""}${plan.questions.length} 题 · 生成于 ${formatPlanTime(plan.generatedAt)}` : "尚未生成本轮题组"}</p>
            </div>
            <div class="segmented">
              <button class="${ui.examTab === "paper" ? "active" : ""}" type="button" data-action="exam-tab" data-tab="paper">学生卷</button>
              <button class="${ui.examTab === "prompts" ? "active" : ""}" type="button" data-action="exam-tab" data-tab="prompts">AI 提示词</button>
            </div>
          </div>
          ${ui.examTab === "prompts"
            ? renderPromptView(selectedStudent, roundItem)
            : plan
              ? renderPaper(selectedStudent, plan, roundItem)
              : renderNoPlan(selectedStudent, roundItem)}
        </section>
      </div>
    `;
  }

  function sourceLabel(source) {
    if (source === "ai") return "AI";
    if (source === "tier-ai") return "分层";
    if (source === "bank-offline") return "题库";
    if (source === "mistake-review") return "复盘";
    if (source === "demo") return "演示";
    return "已有";
  }

  function formatPlanTime(value) {
    if (!value) return "未记录";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "未记录";
    return new Intl.DateTimeFormat("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date).replaceAll("/", ".");
  }

  function buildPaperExportData(roundItem, scope, mode, compact = false) {
    const candidates = scope === "current"
      ? [getStudent(ui.examStudentId)].filter(Boolean)
      : [...state.students];
    const papers = candidates.map((student) => {
      const plan = roundItem.plans?.[student.id];
      if (!plan?.questions?.length) return null;
      return {
        studentName: student.name,
        studentNo: student.studentNo,
        questions: plan.questions.map((question) => ({
          stem: question.stem,
          answer: question.answer,
          rubric: question.rubric,
          apos: question.apos,
          knowledge: question.knowledge,
          level: question.level,
          maxScore: question.maxScore || 10,
          target: question.target,
        })),
      };
    }).filter(Boolean);
    return {
      schoolName: state.meta.schoolName,
      className: state.meta.className,
      term: state.meta.term,
      roundTitle: roundItem.title,
      date: formatDate(roundItem.date),
      scope: roundItem.scope || (roundItem.knowledgePoints || []).join("、"),
      mode,
      compact,
      papers,
    };
  }

  function openPaperPdfModal() {
    const roundItem = captureRoundSettings() || getRound();
    if (!roundItem) return;
    const availableStudents = state.students.filter((student) => roundItem.plans?.[student.id]?.questions?.length);
    if (!availableStudents.length) {
      showToast("本轮还没有可导出的题组。", "error");
      return;
    }
    const selected = getStudent(ui.examStudentId);
    const selectedHasPlan = selected && roundItem.plans?.[selected.id]?.questions?.length;
    openModal(
      "导出打印 PDF",
      "按当前班级和本轮题组生成 A4 PDF，文件会直接保存到本地",
      `
        <div class="online-paper-summary">
          <div><span>当前班级</span><strong>${escapeHTML(state.meta.className)}</strong></div>
          <div><span>已生成题组</span><strong>${availableStudents.length} 人</strong></div>
          <div><span>当前轮次</span><strong>第 ${roundItem.index} 轮 · ${escapeHTML(roundItem.title)}</strong></div>
        </div>
        <div class="form-grid" style="margin-top:14px">
          <div class="field">
            <label for="pdfPaperScope">导出范围</label>
            <select id="pdfPaperScope">
              <option value="all">全班（${availableStudents.length} 名学生）</option>
              <option value="current" ${selectedHasPlan ? "" : "disabled"}>当前学生${selected ? `（${escapeHTML(selected.name)}）` : ""}</option>
            </select>
          </div>
          <div class="field">
            <label for="pdfPaperMode">试卷版本</label>
            <select id="pdfPaperMode">
              <option value="student">学生卷：不显示答案</option>
              <option value="teacher">教师卷：含答案与评分要点</option>
            </select>
          </div>
        </div>
        <label class="pdf-layout-option" for="pdfCompactMode">
          <input id="pdfCompactMode" type="checkbox" checked>
          <span>
            <strong>单页紧凑版</strong>
            <small>学生卷不留答题区，收紧字号与间距，尽量让每位学生占一页；教师卷保留答案与评分要点。</small>
          </span>
        </label>
        <div class="callout" style="margin-top:12px">
          ${icon("info")}
          <span>每位学生始终从新的一页开始；内容超过一页时可自动恢复正常分页，题目不会被截断。</span>
        </div>
      `,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" data-action="generate-paper-pdf">${icon("file-down")}生成并保存 PDF</button>
      `
    );
  }

  function parseDownloadFilename(disposition, fallback) {
    const utf8Match = disposition?.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match) {
      try {
        return decodeURIComponent(utf8Match[1]);
      } catch {
        return fallback;
      }
    }
    const plainMatch = disposition?.match(/filename="?([^";]+)"?/i);
    return plainMatch?.[1] || fallback;
  }

  async function downloadPaperPDF() {
    const scope = $("#pdfPaperScope")?.value || "all";
    const mode = $("#pdfPaperMode")?.value || "student";
    const compact = $("#pdfCompactMode")?.checked ?? true;
    const roundItem = captureRoundSettings() || getRound();
    if (!roundItem) return;
    const payload = buildPaperExportData(roundItem, scope, mode, compact);
    if (!payload.papers.length) {
      showToast("所选范围没有可导出的题组。", "error");
      return;
    }
    const button = $('[data-action="generate-paper-pdf"]');
    if (button) {
      button.disabled = true;
      button.innerHTML = `${icon("file-down")}正在生成…`;
    }
    try {
      const response = await fetch("/api/export-papers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const message = await response.text();
        let detail = message;
        try {
          detail = JSON.parse(message)?.error || message;
        } catch {
          // Keep the raw response text.
        }
        throw new Error(detail || `HTTP ${response.status}`);
      }
      const blob = await response.blob();
      const fallback = `${state.meta.className}_${roundItem.title}_${mode === "teacher" ? "教师卷" : "学生卷"}${compact ? "_单页" : ""}.pdf`;
      const filename = parseDownloadFilename(response.headers.get("Content-Disposition"), fallback);
      downloadBlob(filename, blob);
      closeModal();
      showToast(`PDF 已生成：${filename}`);
    } catch (error) {
      showToast(`PDF 生成失败：${error.message}`, "error");
      if (button) {
        button.disabled = false;
        button.innerHTML = `${icon("file-down")}生成并保存 PDF`;
      }
    }
  }

  function renderNoPlan(student, roundItem) {
    return `
      <div class="empty-state">
        <div class="empty-icon">${icon("sparkles")}</div>
        <h3>${escapeHTML(student?.name || "该学生")}的本轮题组还未生成</h3>
        <p>先用本地演示题组查看完整体验，或复制该学生的 AI 提示词生成更贴合知识范围的题组。</p>
        <div class="split-actions" style="justify-content:center">
          <button class="button" type="button" data-action="exam-tab" data-tab="prompts">${icon("copy")}查看 AI 提示词</button>
          <button class="button primary" type="button" data-action="generate-demo">${icon("sparkles")}生成演示题组</button>
        </div>
      </div>
    `;
  }

  function renderPaper(student, plan, roundItem) {
    const stats = getStudentStats(student);
    return `
      <div class="paper-sheet">
        <header class="paper-head">
          <span class="eyebrow">${escapeHTML(state.meta.schoolName)} · 高二物理</span>
          <h2>${escapeHTML(roundItem.title)} · 个性化诊断卷</h2>
          <div class="paper-meta">
            <span>姓名：${escapeHTML(student.name)}</span>
            <span>学号：${escapeHTML(student.studentNo)}</span>
            <span>日期：${formatDate(roundItem.date)}</span>
            <span>满分：${sum(plan.questions.map((question) => question.maxScore || 10))} 分</span>
          </div>
        </header>
        <div class="student-paper-line">
          <span></span>
          <span></span>
          <span></span>
        </div>
        ${plan.questions.map((question, index) => `
          <article class="question-block">
            <div class="question-head">
              <span class="question-number">${index + 1}</span>
              <div class="question-title">
                <div class="question-tags">
                  ${stageBadge(question.apos)}
                  <span class="level-badge">难度 ${Number(question.level) || 2}</span>
                  <span class="tag">${escapeHTML(question.knowledge || "综合")}</span>
                  <span class="source-badge">${escapeHTML(question.target || "阶段强化")}</span>
                </div>
                <p class="question-stem">${escapeHTML(question.stem)}</p>
                ${question.rationale ? `<p class="question-rationale">命题依据：${escapeHTML(question.rationale)}</p>` : ""}
              </div>
              <span class="question-score">${Number(question.maxScore) || 10} 分</span>
            </div>
            <div class="answer-box">
              <strong>参考答案：</strong>${escapeHTML(question.answer || "待补充")}
              ${question.rubric ? `<br><strong>评分要点：</strong>${escapeHTML(question.rubric)}` : ""}
            </div>
          </article>
        `).join("")}
        <div class="callout" style="margin-top:18px">
          ${icon("target")}
          <span>本轮个体命题侧重：${STAGES[stats.weakestStage].label}（${STAGES[stats.weakestStage].en}）阶段，并保留 ${STAGES[stats.strongestStage].label} 阶段的稳固题。</span>
        </div>
      </div>
    `;
  }

  function renderPromptView(student, roundItem) {
    if (!student) return "";
    const prompt = buildPrompt(student, roundItem);
    return `
      <div class="panel-body">
        <div class="toolbar" style="margin-bottom:10px">
          <div class="callout" style="flex:1">
            ${icon("info")}
            <span>提示词只包含当前轮次所需的学情摘要与结构化输出约束。把 AI 返回结果导入后，即可进入逐题批改。</span>
          </div>
          <button class="button small" type="button" data-action="copy-current-prompt" data-student-id="${student.id}">${icon("copy")}复制该提示词</button>
        </div>
        <pre class="prompt-box">${escapeHTML(prompt)}</pre>
      </div>
    `;
  }

  function buildPrompt(student, roundItem) {
    const stats = getStudentStats(student);
    const knowledge = Object.entries(stats.knowledgeAvg)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 5)
      .map(([name, value]) => `${name} ${value}%`)
      .join("；") || "暂无历史知识点数据";
    const previousTitle = stats.latest?.roundTitle || "尚无已完成测验";
    return `你是一名熟悉高中物理课程标准和 APOS 理论的高二物理教师。请为下面这名学生生成一份个体化诊断题组。

【学生信息】
姓名：${student.name}
学号：${student.studentNo}
内部学生 ID：${student.id}
累计测验次数：${stats.history.length}
最近成绩：${stats.current} 分
历史均分：${stats.average} 分
近两次变化：${stats.shortTrend >= 0 ? "+" : ""}${stats.shortTrend} 分
最近一次主题：${previousTitle}

【APOS 阶段画像】
操作 Action：${stats.latestStage.A}%
过程 Process：${stats.latestStage.P}%
对象 Object：${stats.latestStage.O}%
图式 Schema：${stats.latestStage.S}%
当前最弱阶段：${STAGES[stats.weakestStage].label}（${STAGES[stats.weakestStage].en}）
当前优势阶段：${STAGES[stats.strongestStage].label}（${STAGES[stats.strongestStage].en}）

【知识点表现】
${knowledge}

【本轮信息】
轮次：第 ${roundItem.index} 轮
【教材与章节范围】
${formatScopeForPrompt(roundItem)}

主题：${roundItem.title}
知识点范围：${roundItem.knowledgePoints.join("、")}
观察目标：${roundItem.goal}
题量：${roundItem.questionCount} 题

【命题要求】
1. 每个 APOS 阶段都要覆盖，且在最弱阶段多安排 1 题；优势阶段保持 1 题用于确认稳定性。
2. 题目必须严格限定在上述教材、章节和小节范围内，不得超纲或混入其他教材模块。
3. 题目必须符合中国高中物理认知水平，情境清晰，数据合理，答案唯一或评分标准明确。
4. 不只训练计算。操作类题检查规则调用；过程类题要求解释或推演；对象类题要求在表征间转换；图式类题要求跨概念综合。
5. 避免使用学生姓名、学校等个人信息作为题干情节。
6. 每题 10 分，给出可操作的评分要点。
7. 只输出 JSON，不要代码围栏，不要解释文字。

【输出结构】
{
  "studentId": "${student.id}",
  "studentName": "${student.name}",
  "diagnosis": "一句话说明本轮命题依据",
  "questions": [
    {
      "id": "q1",
      "apos": "A",
      "knowledge": "知识点名称",
      "level": 1,
      "stem": "完整题干",
      "answer": "参考答案",
      "rubric": "评分要点",
      "maxScore": 10,
      "target": "本题针对的阶段目标",
      "rationale": "为什么给该生安排此题"
    }
  ]
}`;
  }

  function buildAllPrompts(roundItem = getRound()) {
    return state.students.map((student, index) => {
      return `==================== ${index + 1}. ${student.name}（${student.studentNo}） ====================\n${buildPrompt(student, roundItem)}`;
    }).join("\n\n");
  }

  const DEMO_QUESTION_POOL = {
    A: [
      {
        knowledge: "匀变速直线运动",
        stem: "一辆汽车由静止开始做匀加速直线运动，加速度大小为 3 m/s²。求第 4 s 末的速度，以及前 4 s 内的位移。",
        answer: "v = 12 m/s；x = 24 m。",
        rubric: "正确选择速度公式得 4 分，正确选择位移公式得 4 分，单位与结果正确得 2 分。",
      },
      {
        knowledge: "自由落体",
        stem: "物体从静止开始自由下落，取 g = 10 m/s²，不计空气阻力。求下落 2 s 时的速度和前 2 s 内的位移。",
        answer: "v = 20 m/s；x = 20 m。",
        rubric: "速度计算正确 5 分，位移计算正确 4 分，方向和单位 1 分。",
      },
      {
        knowledge: "圆周运动",
        stem: "半径 r = 0.5 m 的圆轨道上，物体以线速度 v = 2 m/s 做匀速圆周运动。求周期 T 和向心加速度大小。",
        answer: "T = π/2 s ≈ 1.57 s；a = 8 m/s²。",
        rubric: "周期公式与结果 5 分，向心加速度公式与结果 5 分。",
      },
      {
        knowledge: "平抛运动",
        stem: "小球以水平初速度 10 m/s 抛出，取 g = 10 m/s²，不计空气阻力。求抛出后 2 s 内的水平位移和竖直下落高度。",
        answer: "水平位移 20 m；竖直下落高度 20 m。",
        rubric: "正确分解运动 4 分，两个方向计算各 3 分。",
      },
    ],
    P: [
      {
        knowledge: "运动图像",
        stem: "某质点沿直线运动的 v-t 图像为：0～4 s 内速度由 0 均匀增加到 8 m/s，4～6 s 内保持 8 m/s。请说明两段的加速度，并计算 0～6 s 内的总位移。",
        answer: "0～4 s 加速度 2 m/s²；4～6 s 加速度 0；总位移 32 m。",
        rubric: "能从斜率判断加速度 4 分，能用面积求位移 4 分，过程表达完整 2 分。",
      },
      {
        knowledge: "超重失重",
        stem: "电梯向上加速时，站在体重计上的人发现示数变大。请用牛顿第二定律解释原因，并写出体重计支持力与加速度的关系。",
        answer: "取向上为正，N - mg = ma，因此 N = m(g + a) > mg，所以示数变大。",
        rubric: "正确选取研究对象 3 分，受力与正方向 3 分，方程及结论 4 分。",
      },
      {
        knowledge: "平抛运动",
        stem: "说明平抛运动为什么可以分解为水平方向的匀速直线运动和竖直方向的自由落体运动，并指出两个分运动之间用什么物理量联系。",
        answer: "水平方向不受力，竖直方向只受重力；两个分运动通过相同的运动时间联系。",
        rubric: "受力分析 4 分，两个分运动性质 4 分，时间联系 2 分。",
      },
      {
        knowledge: "向心力",
        stem: "汽车以恒定速率通过水平弯道。请说明是什么力提供向心力，并解释若速度增大而其他条件不变，所需向心力如何变化。",
        answer: "由静摩擦力提供向心力；F = mv²/r，因此速度增大时所需向心力按 v² 增大。",
        rubric: "指出向心力来源 4 分，写出关系式 3 分，变化结论 3 分。",
      },
    ],
    O: [
      {
        knowledge: "匀变速直线运动",
        stem: "物体做匀减速直线运动，初速度为 20 m/s，加速度大小为 4 m/s²。求它停止前最后 1 s 内的位移，并说明可采用的两种方法。",
        answer: "最后 1 s 位移为 2 m。可用逆向思维视为初速度为零的匀加速运动，也可先求总运动时间再作位移差。",
        rubric: "模型转换合理 5 分，结果 3 分，能说明两种方法 2 分。",
      },
      {
        knowledge: "牛顿第二定律",
        stem: "质量为 2 kg 的物体在水平面上受到 10 N 水平拉力，动摩擦因数为 0.2，取 g = 10 m/s²。求加速度，并说明若拉力方向斜向上，受力分析需要增加哪些量。",
        answer: "a = 3 m/s²；斜向上时需分解拉力，并重新确定支持力和摩擦力，同时考虑拉力竖直分量。",
        rubric: "水平情形方程与结果 5 分，斜向受力转换 5 分。",
      },
      {
        knowledge: "圆周运动",
        stem: "同一物体分别以相同速率通过半径不同的两个水平弯道。请比较两种情况下所需向心力，并说明能否把“向心力”看成一个新的性质力。",
        answer: "半径越小所需向心力越大；向心力是效果力，不是新的性质力，可由摩擦力、重力、拉力等提供。",
        rubric: "比较关系 5 分，向心力概念辨析 5 分。",
      },
      {
        knowledge: "平抛运动",
        stem: "从同一高度分别以不同水平速度抛出两个小球，不计空气阻力。判断落地时间是否相同，并说明水平射程与初速度的关系。",
        answer: "落地时间相同，因为竖直方向均做自由落体；射程 x = v₀t，与初速度成正比。",
        rubric: "时间独立性 5 分，射程关系 5 分。",
      },
    ],
    S: [
      {
        knowledge: "追及相遇",
        stem: "汽车以 20 m/s 匀速行驶，司机发现前方 25 m 处有一自行车以 5 m/s 同向匀速行驶，经过 0.5 s 反应时间后汽车以 5 m/s² 的加速度匀减速。通过计算判断两车是否会发生碰撞。",
        answer: "先算反应距离 10 m，再判断减速阶段两车速度相等时距离最近；需比较最近距离是否大于零。",
        rubric: "反应阶段 2 分，速度相等临界条件 3 分，两段位移关系 4 分，结论清晰 1 分。",
      },
      {
        knowledge: "连接体",
        stem: "质量分别为 1 kg 和 2 kg 的两物体通过轻绳连接，放在光滑水平面上，用 9 N 水平力拉 2 kg 物体。求系统加速度和轻绳张力，并说明若两物体位置互换，张力是否变化。",
        answer: "a = 3 m/s²；T = 3 N；互换后张力变为 6 N。",
        rubric: "整体法求加速度 4 分，隔离法求张力 4 分，互换比较 2 分。",
      },
      {
        knowledge: "平抛运动",
        stem: "小球从高台边缘水平抛出，落在倾角为 37° 的斜面上。已知抛出点距落点高度 h = 5 m，取 g = 10 m/s²。写出求解初速度的完整关系，并说明如何检验结果是否合理。",
        answer: "由 h = ½gt² 求 t = 1 s；结合水平位移 x = v₀t 与斜面的几何关系求 v₀，最后检查速度方向、时间与位移是否同量级。",
        rubric: "模型分解 3 分，几何关系 3 分，方程求解 3 分，合理性检验 1 分。",
      },
      {
        knowledge: "向心力",
        stem: "小球在竖直平面内沿光滑圆轨道运动。请分析小球在最高点刚好不脱离轨道的临界条件，并说明若轨道改为轻杆连接，临界条件为什么不同。",
        answer: "光滑圆轨道最高点临界时只由重力提供向心力，mg = mv²/R；轻杆可提供支持力，最高点速度临界值可为零。",
        rubric: "轨道模型临界条件 4 分，轻杆模型差异 4 分，图式迁移表达 2 分。",
      },
    ],
  };

  const DEMO_QUESTION_POOL_REQUIRED3 = {
    A: [
      {
        knowledge: "库仑定律",
        stem: "真空中两个点电荷的电荷量分别为 2×10⁻⁶ C 和 3×10⁻⁶ C，相距 0.3 m，取静电力常量 k = 9×10⁹ N·m²/C²。求它们之间的静电力大小，并说明方向。",
        answer: "F = kQ₁Q₂/r² = 0.6 N；两同种电荷相互排斥。",
        rubric: "正确选择库仑定律 4 分，代入与单位换算 4 分，方向判断 2 分。",
      },
      {
        knowledge: "电容器的电容",
        stem: "一个电容为 2 μF 的电容器两端电压为 10 V。求电容器所带电荷量，并说明电压变为 20 V 时电容是否改变。",
        answer: "Q = CU = 2×10⁻⁵ C；电容由电容器本身决定，仍为 2 μF。",
        rubric: "电荷量计算 6 分，电容概念辨析 4 分。",
      },
      {
        knowledge: "欧姆定律与电功率",
        stem: "一段阻值为 10 Ω 的导体两端加 5 V 电压。求通过导体的电流和导体消耗的电功率。",
        answer: "I = U/R = 0.5 A；P = UI = 2.5 W。",
        rubric: "欧姆定律 5 分，电功率计算 4 分，单位 1 分。",
      },
      {
        knowledge: "磁通量",
        stem: "一个面积为 0.5 m² 的线框垂直放在磁感应强度为 0.2 T 的匀强磁场中。求穿过线框的磁通量。",
        answer: "Φ = BS = 0.1 Wb。",
        rubric: "磁通量公式 5 分，垂直条件判断 3 分，单位 2 分。",
      },
    ],
    P: [
      {
        knowledge: "电场强度",
        stem: "请说明电场强度的定义式 E = F/q 中各项的含义，并解释为什么电场中某点的电场强度与试探电荷的电荷量无关。",
        answer: "E 表示电场强弱和方向，F 为试探电荷所受电场力，q 为其电荷量；E 由场源电荷和空间位置决定，比值 F/q 对同一点不随 q 改变。",
        rubric: "定义理解 4 分，方向说明 2 分，场源决定因素 4 分。",
      },
      {
        knowledge: "电势差",
        stem: "电荷量为 1×10⁻⁵ C 的正电荷从 A 点移到 B 点，静电力做功 2×10⁻⁴ J。求 A、B 两点间的电势差 U_AB，并说明哪一点电势较高。",
        answer: "U_AB = W_AB/q = 20 V；A 点电势比 B 点高 20 V。",
        rubric: "电势差定义式 5 分，结果与单位 3 分，电势高低判断 2 分。",
      },
      {
        knowledge: "闭合电路欧姆定律",
        stem: "电源电动势为 6 V，内阻为 0.5 Ω，外接 2.5 Ω 的电阻。求电路电流和电源的路端电压，并说明路端电压为什么小于电动势。",
        answer: "I = E/(R+r) = 2 A；U = IR = 5 V；电源内部有内阻分压。",
        rubric: "闭合电路方程 4 分，电流与路端电压 4 分，物理解释 2 分。",
      },
      {
        knowledge: "电磁感应现象",
        stem: "请说明产生感应电流需要满足什么条件，并解释“导体在磁场中运动”为什么不一定会产生感应电流。",
        answer: "需要闭合回路且穿过回路的磁通量发生变化；只有导体运动但回路未闭合，或穿过闭合回路的磁通量不变时，不会产生感应电流。",
        rubric: "闭合回路 3 分，磁通量变化 4 分，反例分析 3 分。",
      },
    ],
    O: [
      {
        knowledge: "电容器的动态分析",
        stem: "平行板电容器始终与电源相连。现将两极板间距增大为原来的 2 倍，其他条件不变。判断电容、极板电荷量和板间电场强度如何变化，并说明理由。",
        answer: "电压不变；C = εS/(4πkd) 变为原来的一半，Q = CU 也变为一半；E = U/d 变为原来的一半。",
        rubric: "识别电压不变 3 分，电容变化 3 分，电荷量与场强变化 4 分。",
      },
      {
        knowledge: "电场强度的叠加",
        stem: "两个等量异种点电荷相距 0.4 m，电荷量大小均为 2×10⁻⁸ C。求两电荷连线中点处的电场强度大小和方向。",
        answer: "两个分场强方向相同，E = 2kQ/r² = 9×10³ N/C，方向由正电荷指向负电荷。",
        rubric: "方向判断 4 分，场强叠加 4 分，数值计算 2 分。",
      },
      {
        knowledge: "串并联电路",
        stem: "6 Ω 和 3 Ω 的电阻并联后，再与 4 Ω 电阻串联，接到电动势 12 V、内阻不计的电源上。求总电阻、干路电流和 4 Ω 电阻两端电压。",
        answer: "并联部分 2 Ω，总电阻 6 Ω；干路电流 2 A；4 Ω 电阻两端电压 8 V。",
        rubric: "等效电阻 4 分，干路电流 3 分，局部电压 3 分。",
      },
      {
        knowledge: "磁通量的变化",
        stem: "面积为 S 的矩形线框处在磁感应强度为 B 的匀强磁场中。线框由与磁场垂直转到与磁场平行，求磁通量的变化量大小，并说明这一过程中是否会产生感应电流。",
        answer: "初磁通量为 BS，末磁通量为 0，变化量大小为 BS；若线框闭合且磁通量发生变化，会产生感应电流。",
        rubric: "初末磁通量 4 分，变化量 3 分，感应条件 3 分。",
      },
    ],
    S: [
      {
        knowledge: "带电粒子在电场中的加速",
        stem: "质量为 m、电荷量为 q 的正粒子由静止经过电压为 U 的加速电场，忽略重力。推导粒子离开电场时的速度大小，并说明若电压加倍，速度变为原来的多少倍。",
        answer: "由 qU = ½mv² 得 v = √(2qU/m)；电压加倍时速度变为原来的 √2 倍。",
        rubric: "能量关系 4 分，速度表达式 4 分，比例关系 2 分。",
      },
      {
        knowledge: "闭合电路的能量转化",
        stem: "电源电动势为 12 V，内阻为 1 Ω，外接 5 Ω 电阻。求电流、电源输出功率和电源效率，并说明其余能量转化为什么形式。",
        answer: "I = 2 A；P出 = I²R = 20 W；η = R/(R+r) = 83.3%；其余功率主要转化为电源内阻的热能。",
        rubric: "闭合电路电流 3 分，输出功率 3 分，效率与能量说明 4 分。",
      },
      {
        knowledge: "法拉第电磁感应定律",
        stem: "100 匝线圈的面积为 0.05 m²，穿过线圈的磁感应强度以 0.2 T/s 均匀增大，线圈总电阻为 2 Ω。求感应电动势和感应电流。",
        answer: "E = N·S·ΔB/Δt = 1 V；I = E/R = 0.5 A。",
        rubric: "感应电动势表达式 4 分，数值 3 分，感应电流 3 分。",
      },
      {
        knowledge: "含电容器的稳态电路",
        stem: "20 μF 的电容器与 10 kΩ 电阻串联后接在 10 V 直流电源两端。电路达到稳态后，求电容器所带电荷量、电路电流和电容器两端电压。",
        answer: "稳态时电路无电流，I = 0；电容器两端电压等于电源电压 10 V；Q = CU = 2×10⁻⁴ C。",
        rubric: "稳态电流判断 3 分，电压判断 3 分，电荷量计算 4 分。",
      },
    ],
  };

  const DEMO_QUESTION_POOL_REQUIRED1 = {
    A: DEMO_QUESTION_POOL.A.slice(0, 2),
    P: DEMO_QUESTION_POOL.P.slice(0, 2),
    O: DEMO_QUESTION_POOL.O.slice(0, 2),
    S: DEMO_QUESTION_POOL.S.slice(0, 2),
  };

  const DEMO_QUESTION_POOL_REQUIRED2 = {
    A: DEMO_QUESTION_POOL.A.slice(2),
    P: DEMO_QUESTION_POOL.P.slice(2),
    O: DEMO_QUESTION_POOL.O.slice(2),
    S: DEMO_QUESTION_POOL.S.slice(2),
  };

  function resolveDemoQuestionBank(roundItem) {
    const selectedKeys = getRoundScopeKeys(roundItem);
    if (selectedKeys.length) {
      const selectedSet = new Set(selectedKeys);
      const banks = {
        required_1: DEMO_QUESTION_POOL_REQUIRED1,
        required_2: DEMO_QUESTION_POOL_REQUIRED2,
        required_3: DEMO_QUESTION_POOL_REQUIRED3,
      };
      for (const [bookId, bank] of Object.entries(banks)) {
        const bookKeys = getBookScopeKeys(bookId);
        if (bookKeys.length === selectedKeys.length && bookKeys.every((key) => selectedSet.has(key))) {
          return bank;
        }
      }
      return null;
    }
    const scopeText = String(roundItem.scope || "").replace(/\s/g, "");
    if (/选择性必修|选必/.test(scopeText)) return null;
    if (/必修三/.test(scopeText)) return DEMO_QUESTION_POOL_REQUIRED3;
    if (/必修二/.test(scopeText)) return DEMO_QUESTION_POOL_REQUIRED2;
    if (/必修一/.test(scopeText)) return DEMO_QUESTION_POOL_REQUIRED1;
    const context = [
      roundItem.scope,
      roundItem.title,
      roundItem.goal,
      ...(roundItem.knowledgePoints || []),
    ].filter(Boolean).join(" ").replace(/\s/g, "");
    if (/选择性必修|选必/.test(context)) return null;
    if (/必修三|静电场|库仑定律|电势|电容器|电容|闭合电路|欧姆定律|电阻|电动势|电磁感应|磁通量|电磁波|能量量子化/.test(context)) {
      return DEMO_QUESTION_POOL_REQUIRED3;
    }
    if (/必修二|曲线运动|平抛运动|圆周运动|万有引力|机械能|功和功率|动能定理/.test(context)) {
      return DEMO_QUESTION_POOL_REQUIRED2;
    }
    if (/必修一|运动学|牛顿|受力|匀变速|自由落体|超重失重/.test(context)) {
      return DEMO_QUESTION_POOL_REQUIRED1;
    }
    return null;
  }

  function demoPlanMatchesBank(plan, bank, roundItem) {
    if (plan.source !== "demo" || !bank) return false;
    const currentScope = getRoundScopeKeys(roundItem).join("|");
    const planScope = Array.isArray(plan.scopeSelections) ? plan.scopeSelections.join("|") : "";
    if (planScope && currentScope && planScope !== currentScope) return false;
    const allowedKnowledge = new Set(
      Object.values(bank).flat().map((question) => question.knowledge)
    );
    return plan.questions.every((question) => allowedKnowledge.has(question.knowledge));
  }

  function openDemoBankUnavailableModal() {
    const roundItem = getRound();
    openModal(
      "当前范围暂无本地演示题库",
      "为避免生成与教材范围不符的题目，本次没有使用内置力学题库",
      `
        <div class="callout warn">
          ${icon("alert-circle")}
          <span>当前设置为“${escapeHTML(roundItem?.scope || "未指定教材范围")}”。内置离线样例只支持人教版必修一、必修二和必修三整册预览；章节级、跨册或其他教材范围请使用 AI 提示词生成。</span>
        </div>
        <div class="callout" style="margin-top:12px">
          ${icon("info")}
          <span>AI 提示词会携带教材范围、知识点、学生 APOS 画像和输出结构，生成后可通过“导入 AI 结果”写回本轮。</span>
        </div>
      `,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" data-action="go-exam-prompts">${icon("copy")}查看 AI 提示词</button>
      `
    );
  }

  function generateDemoRound() {
    const roundItem = captureRoundSettings() || getRound();
    if (!roundItem || !state.students.length) return;
    saveState();
    const demoBank = resolveDemoQuestionBank(roundItem);
    if (!demoBank) {
      openDemoBankUnavailableModal();
      return;
    }
    const totalQuestions = clamp(Number(roundItem.questionCount) || 8, 4, 16);
    const base = Math.floor(totalQuestions / 4);
    let remainder = totalQuestions % 4;
    const counts = Object.fromEntries(STAGE_ORDER.map((stage) => {
      const value = base + (remainder > 0 ? 1 : 0);
      remainder -= 1;
      return [stage, value];
    }));

    state.students.forEach((student, studentIndex) => {
      const stats = getStudentStats(student);
      const weakest = stats.weakestStage;
      const strongest = stats.strongestStage;
      if (weakest !== strongest && counts[strongest] > 1) {
        counts[weakest] += 1;
        counts[strongest] -= 1;
      }
      const questions = [];
      STAGE_ORDER.forEach((stage, stageIndex) => {
        const pool = demoBank[stage];
        for (let i = 0; i < counts[stage]; i += 1) {
          const template = pool[(studentIndex + stageIndex + i) % pool.length];
          questions.push({
            id: `${roundItem.id}_${student.id}_q${questions.length + 1}`,
            apos: stage,
            knowledge: template.knowledge,
            level: clamp((STAGE_ORDER.indexOf(stage) + 1) + (i === 0 ? 0 : 1), 1, 4),
            stem: template.stem,
            answer: template.answer,
            rubric: template.rubric,
            maxScore: 10,
            target: i === 0 ? `${STAGES[stage].label}基线` : `${STAGES[stage].label}强化`,
            rationale: stage === weakest
              ? `最近画像显示${STAGES[stage].label}阶段最弱，优先用低干扰情境建立稳定过程。`
              : stage === strongest
                ? `用 1 题确认${STAGES[stage].label}阶段的稳定性，避免只补短板。`
                : `保持四阶段均衡采样，观察${STAGES[stage].label}阶段能否迁移到本轮主题。`,
            earned: null,
          });
        }
      });
      roundItem.plans[student.id] = {
        studentId: student.id,
        generatedAt: new Date().toISOString(),
        source: "demo",
        scope: roundItem.scope || "",
        scopeSelections: [...(roundItem.scopeSelections || [])],
        diagnosis: `依据${STAGES[weakest].label}阶段相对薄弱的历史画像，并结合${roundItem.scope || "当前知识点范围"}生成，共 ${questions.length} 题。`,
        questions,
      };
    });

    saveState();
    render();
    showToast(`已为 ${state.students.length} 名学生生成本轮演示题组。`);
  }

  function captureRoundSettings() {
    const roundItem = getRound();
    if (!roundItem) return null;
    const title = $('[data-round-field="title"]')?.value.trim();
    const scope = $('[data-round-field="scope"]')?.value.trim();
    const date = $('[data-round-field="date"]')?.value;
    const questionCountValue = $('[data-round-field="questionCount"]')?.value;
    const knowledgeValue = $('[data-round-field="knowledgePoints"]')?.value;
    const goal = $('[data-round-field="goal"]')?.value.trim();
    if (typeof title === "string" && title) roundItem.title = title;
    if (typeof scope === "string") roundItem.scope = scope;
    if (date) roundItem.date = date;
    if (questionCountValue !== undefined) roundItem.questionCount = clamp(Number(questionCountValue) || 8, 4, 16);
    if (typeof knowledgeValue === "string") {
      const knowledgePoints = knowledgeValue
        .split(/[、,，;；]/)
        .map((item) => item.trim())
        .filter(Boolean);
      if (knowledgePoints.length) roundItem.knowledgePoints = knowledgePoints;
    }
    if (typeof goal === "string") roundItem.goal = goal;
    return roundItem;
  }

  function saveRoundSettings() {
    const roundItem = captureRoundSettings();
    if (!roundItem) return;
    saveState();
    render();
    showToast("本轮设置已保存。");
  }

  function renderGrading() {
    const roundItem = getRound();
    const plans = activeRoundPlans(roundItem).filter((plan) => plan.questions?.length);
    if (!roundItem || !plans.length) {
      return `
        ${pageHead("成绩录入", `第 ${roundItem?.index || "—"} 轮 · 逐题批改会自动更新 APOS 档案`)}
        <section class="panel">
          <div class="empty-state">
            <div class="empty-icon">${icon("clipboard-check")}</div>
            <h3>本轮还没有可批改的题组</h3>
            <p>先生成学生题组并组织施测，再回到这里按题录入得分。</p>
            <button class="button primary" type="button" data-view="exams">${icon("file-plus")}前往本轮命题</button>
          </div>
        </section>
      `;
    }
    const allScored = plans.every((plan) => plan.questions.every((question) => question.earned !== null && question.earned !== undefined && question.earned !== ""));
    return `
      ${pageHead(
        "成绩录入",
        `第 ${roundItem.index} 轮 · ${roundItem.title} · 每一题的得分都会归入对应 APOS 阶段`,
        `
          <button class="button" type="button" data-action="fill-full-marks">${icon("check-circle")}全部记满分</button>
          <button class="button primary" type="button" data-action="save-results">${icon("database")}${allScored ? "归档本轮成绩" : "保存并归档本轮"}</button>
        `
      )}

      <div class="callout warn" style="margin-bottom:16px">
        ${icon("info")}
        <span>只录总分无法区分“会套公式”和“能建构图式”。建议按题给分；若暂时只掌握总分，可先把总分平均分配到各题，后续再补充逐题数据。</span>
      </div>

      <section class="grading-list">
        ${state.students.map((student, studentIndex) => {
          const plan = roundItem.plans?.[student.id];
          if (!plan?.questions?.length) return "";
          const scoredCount = plan.questions.filter((question) => question.earned !== null && question.earned !== undefined && question.earned !== "").length;
          const current = sum(plan.questions.map((question) => Number(question.earned) || 0));
          const max = sum(plan.questions.map((question) => Number(question.maxScore) || 10));
          const progress = Math.round((scoredCount / plan.questions.length) * 100);
          return `
            <details class="grading-card" ${studentIndex === 0 ? "open" : ""} data-grading-card="${student.id}">
              <summary>
                <span class="student-avatar ${avatarClass(studentIndex)}">${escapeHTML(student.name.slice(-1))}</span>
                <span class="grading-student">
                  <strong>${escapeHTML(student.name)}</strong>
                  <span>${escapeHTML(student.studentNo)} · ${plan.questions.length} 题 · ${sourceLabel(plan.source)}题组</span>
                </span>
                <span class="grading-progress">
                  <span data-progress-label="${student.id}">${scoredCount}/${plan.questions.length} 已评分</span>
                  <span class="small-progress"><i data-progress-bar="${student.id}" style="width:${progress}%"></i></span>
                </span>
                <span class="grading-total">
                  <strong data-student-total="${student.id}">${current}</strong><span> / ${max}</span>
                </span>
              </summary>
              <div class="grading-body">
                ${plan.questions.map((question, questionIndex) => `
                  <div class="grading-item">
                    <span class="grading-item-number">${questionIndex + 1}</span>
                    <div class="grading-item-copy">
                      <strong>${escapeHTML(question.stem)}</strong>
                      <span>${STAGES[normalizeStage(question.apos)].label} · ${escapeHTML(question.knowledge || "综合")} · ${escapeHTML(question.target || "阶段诊断")}</span>
                    </div>
                    <input
                      class="score-input"
                      type="number"
                      min="0"
                      max="${Number(question.maxScore) || 10}"
                      step="0.5"
                      value="${question.earned ?? ""}"
                      aria-label="${escapeHTML(student.name)}第${questionIndex + 1}题得分"
                      data-score-student="${student.id}"
                      data-score-question="${question.id}"
                    >
                    <span class="score-max">/ ${Number(question.maxScore) || 10} 分</span>
                  </div>
                `).join("")}
              </div>
            </details>
          `;
        }).join("")}
      </section>
    `;
  }

  function fillFullMarks() {
    const roundItem = getRound();
    activeRoundPlans(roundItem).forEach((plan) => {
      (plan.questions || []).forEach((question) => {
        question.earned = Number(question.maxScore) || 10;
      });
    });
    saveState();
    render();
    showToast("已将所有题目记为满分，可按需逐题调整。");
  }

  function updateStudentMistakes(student, items, roundItem) {
    if (!Array.isArray(student.mistakes)) student.mistakes = [];
    const bySignature = new Map(student.mistakes.map((mistake) => [mistake.signature, mistake]));
    items.forEach((item) => {
      const signature = String(item.stem || item.sourceQuestionId || "").replace(/\s+/g, "").slice(0, 400);
      if (!signature) return;
      const ratio = item.maxScore ? item.earned / item.maxScore : 0;
      const existing = bySignature.get(signature);
      if (ratio < 0.8) {
        const mistake = existing || {
          id: uid("mistake"),
          signature,
          attempts: 0,
          wrongCount: 0,
          firstWrongAt: new Date().toISOString(),
          resolved: false,
        };
        Object.assign(mistake, {
          stem: item.stem,
          answer: item.answer,
          rubric: item.rubric,
          apos: item.apos,
          knowledge: item.knowledge,
          level: item.level,
          lastEarned: item.earned,
          maxScore: item.maxScore,
          attempts: (mistake.attempts || 0) + 1,
          wrongCount: (mistake.wrongCount || 0) + 1,
          lastAttemptAt: new Date().toISOString(),
          roundTitle: roundItem.title,
          date: roundItem.date,
          resolved: false,
        });
        bySignature.set(signature, mistake);
      } else if (existing) {
        existing.resolved = true;
        existing.lastEarned = item.earned;
        existing.lastAttemptAt = new Date().toISOString();
      }
    });
    student.mistakes = [...bySignature.values()]
      .sort((a, b) => String(b.lastAttemptAt || "").localeCompare(String(a.lastAttemptAt || "")))
      .slice(0, 250);
  }

  function unresolvedMistakes(student) {
    return (student.mistakes || []).filter((mistake) => !mistake.resolved && mistake.stem);
  }

  function openMistakeReviewModal() {
    const rows = state.students.map((student) => ({
      student,
      mistakes: unresolvedMistakes(student),
    }));
    const total = rows.reduce((sumValue, row) => sumValue + row.mistakes.length, 0);
    openModal(
      "错题复盘组卷",
      "把每位学生尚未订正的错题重新整理成个人复盘卷",
      `
        <div class="callout ${total ? "" : "warn"}">
          ${icon(total ? "check-circle" : "alert-circle")}
          <span>${total ? `当前共有 ${total} 道未订正错题，覆盖 ${rows.filter((row) => row.mistakes.length).length} 名学生。` : "还没有可用的错题记录。请先在成绩录入中完成至少一次逐题批改。"}</span>
        </div>
        <div class="table-wrap" style="margin-top:14px">
          <table class="data-table">
            <thead><tr><th>学生</th><th>未订正错题</th><th>薄弱知识点</th></tr></thead>
            <tbody>
              ${rows.map(({ student, mistakes }) => {
                const knowledge = {};
                mistakes.forEach((mistake) => {
                  knowledge[mistake.knowledge] = (knowledge[mistake.knowledge] || 0) + 1;
                });
                const weak = Object.entries(knowledge).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name);
                return `<tr><td class="strong">${escapeHTML(student.name)}</td><td>${mistakes.length}</td><td>${escapeHTML(weak.join("、") || "—")}</td></tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
        <div class="callout" style="margin-top:14px">
          ${icon("info")}
          <span>组卷不调用 AI。每名学生的复盘卷优先选择重复出错、得分率较低的题目；题量不足时使用现有全部错题。</span>
        </div>
      `,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" data-action="generate-mistake-review" ${total ? "" : "disabled"}>${icon("clipboard-check")}生成错题复盘卷</button>
      `,
      true
    );
  }

  function generateMistakeReviewPaper() {
    const roundItem = captureRoundSettings() || getRound();
    if (!roundItem) return;
    let affected = 0;
    state.students.forEach((student) => {
      const mistakes = unresolvedMistakes(student)
        .sort((a, b) => (b.wrongCount || 0) - (a.wrongCount || 0));
      if (!mistakes.length) return;
      const count = Math.min(Number(roundItem.questionCount) || 8, mistakes.length);
      const selected = mistakes.slice(0, count);
      roundItem.plans[student.id] = {
        studentId: student.id,
        generatedAt: new Date().toISOString(),
        source: "mistake-review",
        scope: roundItem.scope || "",
        scopeSelections: [...(roundItem.scopeSelections || [])],
        diagnosis: `由 ${selected.length} 道历史错题重新组成个人复盘卷。`,
        questions: selected.map((mistake, index) => ({
          id: `${roundItem.id}_${student.id}_review_${index + 1}`,
          mistakeId: mistake.id,
          apos: mistake.apos,
          knowledge: mistake.knowledge,
          level: mistake.level,
          stem: mistake.stem,
          answer: mistake.answer,
          rubric: mistake.rubric,
          maxScore: mistake.maxScore || 10,
          target: `错题复盘 · 曾错 ${mistake.wrongCount || 1} 次`,
          rationale: `记录于${mistake.roundTitle || "历史测评"}，上次得分 ${mistake.lastEarned ?? "—"} / ${mistake.maxScore || 10}。`,
          earned: null,
        })),
      };
      affected += 1;
    });
    if (!affected) {
      showToast("没有可生成复盘卷的错题。", "error");
      return;
    }
    saveState();
    closeModal();
    ui.view = "exams";
    ui.examTab = "paper";
    render();
    showToast(`已为 ${affected} 名学生生成错题复盘卷。`);
  }

  function saveResults() {
    const roundItem = getRound();
    if (!roundItem) return;
    const plans = activeRoundPlans(roundItem).filter((plan) => plan.questions?.length);
    if (!plans.length) {
      showToast("本轮没有可归档的题组。", "error");
      return;
    }
    const unscored = plans.reduce((total, plan) => total + plan.questions.filter((question) => question.earned === null || question.earned === undefined || question.earned === "").length, 0);
    if (unscored && !window.confirm(`还有 ${unscored} 道题未评分，未评分题目将按 0 分归档。继续吗？`)) return;

    plans.forEach((plan) => {
      const student = getStudent(plan.studentId);
      if (!student) return;
      const items = plan.questions.map((question) => ({
        id: question.id,
        apos: normalizeStage(question.apos),
        knowledge: question.knowledge || "未标注知识点",
        target: question.target || "",
        stem: question.stem || "",
        answer: question.answer || "",
        rubric: question.rubric || "",
        level: Number(question.level) || 2,
        source: plan.source || "",
        sourceQuestionId: question.bankQuestionId || question.sharedQuestionId || question.id,
        earned: clamp(Number(question.earned) || 0, 0, Number(question.maxScore) || 10),
        maxScore: Number(question.maxScore) || 10,
      }));
      const total = sum(items.map((item) => item.maxScore));
      const score = sum(items.map((item) => item.earned));
      const stages = {};
      const knowledge = {};
      STAGE_ORDER.forEach((stage) => {
        const stageItems = items.filter((item) => item.apos === stage);
        const stageMax = sum(stageItems.map((item) => item.maxScore));
        stages[stage] = stageMax ? round((sum(stageItems.map((item) => item.earned)) / stageMax) * 100, 0) : 0;
      });
      items.forEach((item) => {
        if (!knowledge[item.knowledge]) knowledge[item.knowledge] = { earned: 0, max: 0 };
        knowledge[item.knowledge].earned += item.earned;
        knowledge[item.knowledge].max += item.maxScore;
      });
      const normalizedKnowledge = Object.fromEntries(Object.entries(knowledge).map(([key, value]) => [
        key,
        value.max ? round((value.earned / value.max) * 100, 0) : 0,
      ]));
      const history = {
        roundId: roundItem.id,
        roundTitle: roundItem.title,
        date: roundItem.date,
        score: round(score, 1),
        total,
        stages,
        knowledge: normalizedKnowledge,
        summary: plan.diagnosis || "",
        items,
      };
      const existingIndex = student.history.findIndex((item) => item.roundId === roundItem.id);
      if (existingIndex >= 0) student.history[existingIndex] = history;
      else student.history.push(history);
      updateStudentMistakes(student, items, roundItem);
    });

    roundItem.status = "closed";
    let nextRound = state.rounds.find((item) => item.index === roundItem.index + 1);
    if (!nextRound) {
      nextRound = {
        id: uid("round"),
        index: roundItem.index + 1,
        title: "待设置主题",
        scope: roundItem.scope || "",
        scopeSelections: [...(roundItem.scopeSelections || [])],
        date: todayISO(),
        status: "open",
        questionCount: roundItem.questionCount || 8,
        knowledgePoints: [...roundItem.knowledgePoints],
        goal: "根据上一轮 APOS 档案变化，调整下一轮概念重点与综合程度。",
        plans: {},
        tierPlans: {},
      };
      state.rounds.push(nextRound);
    } else {
      nextRound.status = "open";
    }
    state.activeRoundId = nextRound.id;
    ui.view = "dashboard";
    ui.examStudentId = state.students[0]?.id || "";
    ui.examTab = "paper";
    saveState();
    render();
    showToast(`第 ${roundItem.index} 轮已归档，已进入第 ${nextRound.index} 轮。`);
  }

  async function loadQuestionBank() {
    if (questionBankState.loading) return;
    questionBankState.loading = true;
    questionBankState.error = "";
    try {
      const response = await fetch("/api/question-bank", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error || "题库读取失败");
      questionBankState.questions = Array.isArray(payload.questions) ? payload.questions : [];
      questionBankState.loaded = true;
    } catch (error) {
      questionBankState.error = error.message === "Failed to fetch"
        ? "本地服务未启动，请运行 start-apos.bat 后打开本地服务地址"
        : error.message;
      questionBankState.loaded = true;
    } finally {
      questionBankState.loading = false;
      if (ui.view === "bank") render();
    }
  }

  function difficultyLabel(level) {
    return {
      1: "基础",
      2: "中等",
      3: "较难",
      4: "挑战",
    }[clamp(Number(level) || 2, 1, 4)] || "中等";
  }

  function bankQuestionRangeLabel(question) {
    const book = curriculumBook(question.bookId);
    const chapter = curriculumChapter(question.bookId, question.chapterId);
    return [book?.short || question.bookId, chapter?.title || question.chapterId, question.section]
      .filter(Boolean)
      .join(" · ");
  }

  function filteredBankQuestions() {
    const filters = questionBankState.filters;
    const search = filters.search.trim().toLowerCase();
    return questionBankState.questions.filter((question) => {
      if (filters.bookId && question.bookId !== filters.bookId) return false;
      if (filters.chapterId && question.chapterId !== filters.chapterId) return false;
      if (filters.section && question.section !== filters.section) return false;
      if (filters.difficulty && String(question.difficulty) !== String(filters.difficulty)) return false;
      if (filters.apos && question.apos !== filters.apos) return false;
      if (search) {
        const haystack = `${question.stem} ${question.knowledge} ${question.section}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });
  }

  function renderBankTableRows() {
    const questions = filteredBankQuestions();
    if (!questions.length) {
      return `<tr><td colspan="7"><div class="class-empty-cell">没有符合当前筛选条件的题目</div></td></tr>`;
    }
    return questions.map((question) => `
      <tr>
        <td><span class="status-badge closed">${STAGES[normalizeStage(question.apos)].label}</span></td>
        <td class="bank-range-cell">
          <strong>${escapeHTML(bankQuestionRangeLabel(question))}</strong>
          <span>${escapeHTML(question.knowledge || question.section)}</span>
        </td>
        <td>${difficultyLabel(question.difficulty)}</td>
        <td class="bank-stem-cell">${escapeHTML(question.stem)}</td>
        <td>${escapeHTML(question.sourceFile || "手动录入")}</td>
        <td>${formatDate(String(question.createdAt || "").slice(0, 10), true)}</td>
        <td><button class="delete-student-button" type="button" data-action="delete-bank-question" data-question-id="${question.id}" title="删除题目">${icon("trash")}</button></td>
      </tr>
    `).join("");
  }

  function refreshBankTable() {
    const target = $("#bankTableContainer");
    if (!target) return;
    target.innerHTML = renderBankTableRows();
    hydrateIcons(target);
  }

  function renderQuestionBank() {
    if (!questionBankState.loaded && !questionBankState.loading) {
      setTimeout(loadQuestionBank, 0);
    }
    const filters = questionBankState.filters;
    const selectedBook = filters.bookId ? curriculumBook(filters.bookId) : null;
    const selectedChapter = filters.bookId && filters.chapterId
      ? curriculumChapter(filters.bookId, filters.chapterId)
      : null;
    const filtered = filteredBankQuestions();
    const difficultyCounts = [1, 2, 3, 4].map((level) => questionBankState.questions.filter((question) => Number(question.difficulty) === level).length);
    return `
      ${pageHead(
        "离线题库",
        "按教材、章节、知识点、APOS 阶段和难度管理本地题目",
        `
          <button class="button" type="button" data-action="reload-question-bank">${icon("rotate-ccw")}刷新</button>
          <button class="button" type="button" data-action="open-bank-generate">${icon("file-plus")}离线组卷</button>
          <button class="button" type="button" data-action="open-bank-manual">${icon("plus")}手动添加</button>
          <button class="button primary" type="button" data-action="open-bank-import">${icon("upload")}导入 Word/文档</button>
        `
      )}
      ${questionBankState.error ? `<div class="callout warn" style="margin-bottom:16px">${icon("alert-circle")}<span>${escapeHTML(questionBankState.error)}</span></div>` : ""}
      <section class="metric-grid bank-metrics">
        <article class="metric-card"><div class="metric-top"><span class="metric-label">题库总量</span><span class="metric-icon">${icon("database")}</span></div><div class="metric-value">${questionBankState.questions.length}<small>题</small></div><div class="metric-foot">${selectedBook ? `当前筛选：${escapeHTML(selectedBook.short)}` : "全部教材范围"}</div></article>
        ${[1, 2, 3, 4].map((level, index) => `
          <article class="metric-card"><div class="metric-top"><span class="metric-label">${difficultyLabel(level)}题</span><span class="metric-icon">${icon("bar-chart")}</span></div><div class="metric-value">${difficultyCounts[index]}<small>题</small></div><div class="metric-foot">难度 ${level} 级</div></article>
        `).join("")}
      </section>
      <section class="panel">
        <div class="panel-head">
          <div class="panel-title"><h2>题目筛选</h2><p>当前显示 ${filtered.length} 题</p></div>
        </div>
        <div class="panel-body">
          <div class="form-grid">
            <div class="field"><label>教材</label><select data-bank-filter="bookId"><option value="">全部教材</option>${PHYSICS_CURRICULUM.map((book) => `<option value="${book.id}" ${filters.bookId === book.id ? "selected" : ""}>${escapeHTML(book.short)}</option>`).join("")}</select></div>
            <div class="field"><label>章节</label><select data-bank-filter="chapterId"><option value="">全部章节</option>${(selectedBook?.chapters || []).map((chapter) => `<option value="${chapter.id}" ${filters.chapterId === chapter.id ? "selected" : ""}>${escapeHTML(chapter.title)}</option>`).join("")}</select></div>
            <div class="field"><label>小节</label><select data-bank-filter="section"><option value="">全部小节</option>${(selectedChapter?.sections || []).map((section) => `<option value="${escapeHTML(section)}" ${filters.section === section ? "selected" : ""}>${escapeHTML(section)}</option>`).join("")}</select></div>
            <div class="field"><label>难度</label><select data-bank-filter="difficulty"><option value="">全部难度</option>${[1, 2, 3, 4].map((level) => `<option value="${level}" ${String(filters.difficulty) === String(level) ? "selected" : ""}>${difficultyLabel(level)} · ${level} 级</option>`).join("")}</select></div>
            <div class="field"><label>APOS 阶段</label><select data-bank-filter="apos"><option value="">全部阶段</option>${STAGE_ORDER.map((stage) => `<option value="${stage}" ${filters.apos === stage ? "selected" : ""}>${STAGES[stage].label} · ${STAGES[stage].en}</option>`).join("")}</select></div>
            <div class="field"><label>搜索</label><input data-bank-filter="search" value="${escapeHTML(filters.search)}" placeholder="题干或知识点"></div>
          </div>
        </div>
      </section>
      <section class="panel" style="margin-top:16px">
        <div class="panel-head">
          <div class="panel-title"><h2>题库列表</h2><p>${filtered.length} 题符合当前条件</p></div>
          <button class="text-button" type="button" data-action="clear-bank-filters">清除筛选</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>APOS</th><th>教材与章节</th><th>难度</th><th>题干</th><th>来源</th><th>录入时间</th><th></th></tr></thead>
            <tbody id="bankTableContainer">${renderBankTableRows()}</tbody>
          </table>
        </div>
      </section>
    `;
  }

  function openBankImportModal() {
    const firstBook = PHYSICS_CURRICULUM[0];
    const firstChapter = firstBook.chapters[0];
    bankImportState = {
      fileName: "",
      fileText: "",
      parsed: [],
      bookId: firstBook.id,
      chapterId: firstChapter.id,
      section: firstChapter.sections[0],
      difficulty: 2,
      apos: "P",
    };
    openModal(
      "导入离线题目",
      "支持 Word .docx、TXT 和 Markdown，文件在浏览器本地解析",
      `<div id="bankImportWorkspace">${renderBankImportWorkspace()}</div>`,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" data-action="import-bank-documents">${icon("upload")}导入题目</button>
      `,
      true
    );
  }

  function renderBankImportWorkspace() {
    const stateData = bankImportState;
    const book = curriculumBook(stateData.bookId) || PHYSICS_CURRICULUM[0];
    const chapter = curriculumChapter(stateData.bookId, stateData.chapterId) || book.chapters[0];
    return `
      <input id="bankDocumentFile" data-bank-document-file type="file" accept=".docx,.txt,.md,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden>
      <div class="excel-dropzone" data-bank-doc-dropzone data-action="pick-bank-document" role="button" tabindex="0">
        <span class="excel-dropzone-icon">${icon("file-down")}</span>
        <span>
          <strong>${stateData.fileName ? escapeHTML(stateData.fileName) : "选择或拖入题目文档"}</strong>
          <span>推荐 Word 使用“1. 题干 / 【答案】 / 【解析】 / 【难度】”格式。旧版 .doc 请先另存为 .docx。</span>
        </span>
      </div>
      <div class="excel-settings" style="margin-top:14px">
        <div class="excel-settings-head">
          <strong>题目归档范围</strong>
          <span>本次导入的题目会按该范围分层存储</span>
        </div>
        <div class="form-grid">
          <div class="field"><label>教材</label><select data-bank-import-book>${PHYSICS_CURRICULUM.map((item) => `<option value="${item.id}" ${item.id === stateData.bookId ? "selected" : ""}>${escapeHTML(item.title)}</option>`).join("")}</select></div>
          <div class="field"><label>章节</label><select data-bank-import-chapter>${book.chapters.map((item) => `<option value="${item.id}" ${item.id === chapter.id ? "selected" : ""}>${escapeHTML(item.title)}</option>`).join("")}</select></div>
          <div class="field"><label>小节 / 默认知识点</label><select data-bank-import-section>${chapter.sections.map((section) => `<option value="${escapeHTML(section)}" ${section === stateData.section ? "selected" : ""}>${escapeHTML(section)}</option>`).join("")}</select></div>
          <div class="field"><label>默认难度</label><select data-bank-import-difficulty>${[1, 2, 3, 4].map((level) => `<option value="${level}" ${Number(stateData.difficulty) === level ? "selected" : ""}>${difficultyLabel(level)} · ${level} 级</option>`).join("")}</select></div>
          <div class="field"><label>默认 APOS 阶段</label><select data-bank-import-apos>${STAGE_ORDER.map((stage) => `<option value="${stage}" ${stateData.apos === stage ? "selected" : ""}>${STAGES[stage].label} · ${STAGES[stage].en}</option>`).join("")}</select></div>
        </div>
      </div>
      <div class="excel-preview" style="margin-top:14px">
        <div class="excel-preview-head">
          <strong>解析预览</strong>
          <span>${stateData.parsed.length} 题</span>
        </div>
        ${stateData.parsed.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>难度</th><th>APOS</th><th>题干</th><th>答案状态</th></tr></thead>
              <tbody>
                ${stateData.parsed.slice(0, 5).map((question) => `
                  <tr>
                    <td>${difficultyLabel(question.difficulty)}</td>
                    <td>${STAGES[normalizeStage(question.apos)].label}</td>
                    <td class="bank-stem-cell">${escapeHTML(question.stem)}</td>
                    <td>${question.answer ? "已识别" : "未识别"}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : `<div class="excel-preview-empty">选择文件后，系统会按数字题号或空行分隔题目。</div>`}
      </div>
      <div class="excel-import-note">
        ${icon("info")}
        <span>文档中的【知识点】【难度】【APOS】标记会覆盖默认值。缺少标记时使用上方设置。当前版本支持 .docx，不支持旧版 .doc。</span>
      </div>
    `;
  }

  function refreshBankImportWorkspace() {
    const target = $("#bankImportWorkspace");
    if (!target) return;
    target.innerHTML = renderBankImportWorkspace();
    hydrateIcons(target);
  }

  function parseImportedQuestionDocument(text) {
    const normalized = String(text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
    if (!normalized) return [];
    const lines = normalized.split("\n");
    const blocks = [];
    let current = [];
    lines.forEach((line) => {
      const heading = line.match(/^\s*\d{1,3}[.、．)]\s*/);
      if (heading && current.length) {
        blocks.push(current.join("\n").trim());
        current = [line.replace(/^\s*\d{1,3}[.、．)]\s*/, "")];
      } else if (heading) {
        current = [line.replace(/^\s*\d{1,3}[.、．)]\s*/, "")];
      } else {
        current.push(line);
      }
    });
    if (current.length) blocks.push(current.join("\n").trim());
    const sourceBlocks = blocks.length ? blocks : [normalized];
    return sourceBlocks.map((block, index) => {
      const difficultyMatch = block.match(/【难度】\s*(?:难度)?\s*([1-4一二三四])/);
      const aposMatch = block.match(/【APOS】\s*([APOS]|操作|过程|对象|图式|action|process|object|schema)/i);
      const knowledgeMatch = block.match(/【知识点】\s*([^\n【]+)/);
      const answerMatch = block.match(/(?:【答案】|答案\s*[:：])\s*([\s\S]*?)(?=(?:【解析】|【评分】|解析\s*[:：]|评分\s*[:：]|$))/i);
      const rubricMatch = block.match(/(?:【解析】|【评分】|解析\s*[:：]|评分\s*[:：])\s*([\s\S]*)$/i);
      const answerIndex = block.search(/(?:【答案】|答案\s*[:：]|【解析】|【评分】|解析\s*[:：]|评分\s*[:：])/i);
      let stem = (answerIndex >= 0 ? block.slice(0, answerIndex) : block)
        .replace(/【知识点】[^\n]*/g, "")
        .replace(/【难度】[^\n]*/g, "")
        .replace(/【APOS】[^\n]*/g, "")
        .trim();
      const difficultyMap = { "一": 1, "二": 2, "三": 3, "四": 4 };
      const parsedDifficulty = difficultyMatch
        ? (difficultyMap[difficultyMatch[1]] || Number(difficultyMatch[1]) || null)
        : null;
      return {
        localId: `parsed_${index + 1}`,
        stem,
        answer: answerMatch ? answerMatch[1].trim() : "",
        rubric: rubricMatch ? rubricMatch[1].trim() : "",
        knowledge: knowledgeMatch ? knowledgeMatch[1].trim() : "",
        difficulty: parsedDifficulty,
        apos: aposMatch ? normalizeStage(aposMatch[1]) : null,
      };
    }).filter((question) => question.stem.length >= 4);
  }

  async function readBankDocumentFile(file) {
    if (!file || !bankImportState) return;
    if (file.size > 20 * 1024 * 1024) {
      showToast("文档超过 20 MB，请拆分后再导入。", "error");
      return;
    }
    const extension = file.name.split(".").pop().toLowerCase();
    try {
      let text = "";
      if (extension === "docx") {
        if (!window.mammoth) throw new Error("Word 解析组件未加载");
        const result = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
        text = result.value || "";
      } else if (extension === "txt" || extension === "md") {
        text = await file.text();
      } else {
        showToast("当前仅支持 .docx、.txt 和 .md；旧版 .doc 请另存为 .docx。", "error");
        return;
      }
      bankImportState.fileName = file.name;
      bankImportState.fileText = text;
      bankImportState.parsed = parseImportedQuestionDocument(text);
      refreshBankImportWorkspace();
      showToast(`已解析 ${bankImportState.parsed.length} 道题。`);
    } catch (error) {
      showToast(`文档解析失败：${error.message}`, "error");
    }
  }

  async function importBankDocuments() {
    if (!bankImportState?.parsed?.length) {
      showToast("没有可导入的题目，请先选择并解析文档。", "error");
      return;
    }
    const questions = bankImportState.parsed.map((question) => ({
      ...question,
      bookId: bankImportState.bookId,
      chapterId: bankImportState.chapterId,
      section: bankImportState.section,
      knowledge: question.knowledge || bankImportState.section,
      difficulty: question.difficulty || bankImportState.difficulty,
      apos: question.apos || bankImportState.apos,
      sourceFile: bankImportState.fileName,
    }));
    try {
      const response = await fetch("/api/question-bank/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error || "导入失败");
      questionBankState.questions = payload.questions || [];
      questionBankState.loaded = true;
      closeModal();
      ui.view = "bank";
      render();
      showToast(`题库已更新：新增 ${payload.added} 题，更新 ${payload.updated} 题。`);
    } catch (error) {
      showToast(`导入失败：${error.message}`, "error");
    }
  }

  function openBankManualModal() {
    const filters = questionBankState.filters;
    const book = curriculumBook(filters.bookId) || PHYSICS_CURRICULUM[0];
    const chapter = (filters.chapterId && curriculumChapter(book.id, filters.chapterId)) || book.chapters[0];
    bankManualState = {
      bookId: book.id,
      chapterId: chapter.id,
      section: chapter.sections.includes(filters.section) ? filters.section : chapter.sections[0],
      difficulty: Number(filters.difficulty) || 2,
      apos: filters.apos || "P",
    };
    openModal(
      "手动添加题目",
      "录入一道你喜欢的题目，并归档到指定教材、章节和小节",
      `<div id="bankManualWorkspace">${renderBankManualWorkspace()}</div>`,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" data-action="save-bank-manual">${icon("plus")}加入题库</button>
      `,
      true
    );
  }

  function renderBankManualWorkspace() {
    const stateData = bankManualState;
    const book = curriculumBook(stateData.bookId) || PHYSICS_CURRICULUM[0];
    const chapter = curriculumChapter(stateData.bookId, stateData.chapterId) || book.chapters[0];
    return `
      <div class="form-grid">
        <div class="field"><label>教材</label><select data-bank-manual-book>${PHYSICS_CURRICULUM.map((item) => `<option value="${item.id}" ${item.id === stateData.bookId ? "selected" : ""}>${escapeHTML(item.title)}</option>`).join("")}</select></div>
        <div class="field"><label>章节</label><select data-bank-manual-chapter>${book.chapters.map((item) => `<option value="${item.id}" ${item.id === chapter.id ? "selected" : ""}>${escapeHTML(item.title)}</option>`).join("")}</select></div>
        <div class="field"><label>小节</label><select data-bank-manual-section>${chapter.sections.map((section) => `<option value="${escapeHTML(section)}" ${section === stateData.section ? "selected" : ""}>${escapeHTML(section)}</option>`).join("")}</select></div>
        <div class="field"><label>知识点</label><input id="bankManualKnowledge" value="${escapeHTML(stateData.section)}"></div>
        <div class="field"><label>难度</label><select data-bank-manual-difficulty>${[1, 2, 3, 4].map((level) => `<option value="${level}" ${Number(stateData.difficulty) === level ? "selected" : ""}>${difficultyLabel(level)} · ${level} 级</option>`).join("")}</select></div>
        <div class="field"><label>APOS 阶段</label><select data-bank-manual-apos>${STAGE_ORDER.map((stage) => `<option value="${stage}" ${stateData.apos === stage ? "selected" : ""}>${STAGES[stage].label} · ${STAGES[stage].en}</option>`).join("")}</select></div>
        <div class="field full"><label>题干</label><textarea id="bankManualStem" style="min-height:120px" placeholder="完整题干，可包含选项和物理情境"></textarea></div>
        <div class="field full"><label>参考答案</label><textarea id="bankManualAnswer" style="min-height:70px"></textarea></div>
        <div class="field full"><label>解析与评分要点</label><textarea id="bankManualRubric" style="min-height:70px"></textarea></div>
      </div>
    `;
  }

  function refreshBankManualWorkspace() {
    const target = $("#bankManualWorkspace");
    if (!target) return;
    target.innerHTML = renderBankManualWorkspace();
    hydrateIcons(target);
  }

  async function saveBankManualQuestion() {
    if (!bankManualState) return;
    const stem = $("#bankManualStem")?.value.trim();
    if (!stem) {
      showToast("请填写题干。", "error");
      return;
    }
    const question = {
      bookId: bankManualState.bookId,
      chapterId: bankManualState.chapterId,
      section: bankManualState.section,
      knowledge: $("#bankManualKnowledge")?.value.trim() || bankManualState.section,
      difficulty: bankManualState.difficulty,
      apos: bankManualState.apos,
      stem,
      answer: $("#bankManualAnswer")?.value.trim() || "",
      rubric: $("#bankManualRubric")?.value.trim() || "",
      sourceFile: "手动录入",
    };
    try {
      const response = await fetch("/api/question-bank/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions: [question] }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error || "保存失败");
      questionBankState.questions = payload.questions || [];
      questionBankState.loaded = true;
      closeModal();
      ui.view = "bank";
      render();
      showToast(`题目已加入离线题库${payload.updated ? "并更新了重复题" : ""}。`);
    } catch (error) {
      showToast(`保存失败：${error.message}`, "error");
    }
  }

  function openBankGenerateModal() {
    const pool = filteredBankQuestions();
    if (!pool.length) {
      showToast("当前筛选条件下没有题目。", "error");
      return;
    }
    openModal(
      "离线题库组卷",
      "使用当前筛选出的题目生成共享卷",
      `
        <div class="callout">
          ${icon("database")}
          <span>当前筛选共 ${pool.length} 题。离线组卷不会调用 API，也不产生模型费用。</span>
        </div>
        <div class="form-grid" style="margin-top:14px">
          <div class="field">
            <label for="bankPaperCount">题目数量</label>
            <input id="bankPaperCount" type="number" min="1" max="${pool.length}" value="${Math.min(8, pool.length)}">
          </div>
          <div class="field">
            <label for="bankPaperTarget">使用对象</label>
            <select id="bankPaperTarget">
              <option value="all">全班共用一份</option>
              <option value="current">只给当前学生</option>
            </select>
          </div>
        </div>
        <div class="callout warn" style="margin-top:12px">
          ${icon("info")}
          <span>题目不足时会使用当前筛选内全部可用题目。生成前请确认已在本轮命题中选择教材范围。</span>
        </div>
      `,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" data-action="generate-bank-paper">${icon("file-plus")}生成离线卷</button>
      `
    );
  }

  function generateBankPaper() {
    const roundItem = captureRoundSettings() || getRound();
    if (!roundItem) return;
    const pool = filteredBankQuestions();
    if (!pool.length) {
      showToast("当前筛选条件下没有题目。", "error");
      return;
    }
    const count = clamp(Number($("#bankPaperCount")?.value) || 8, 1, pool.length);
    const target = $("#bankPaperTarget")?.value || "all";
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, count);
    const targetStudents = target === "current"
      ? [getStudent(ui.examStudentId)].filter(Boolean)
      : [...state.students];
    targetStudents.forEach((student) => {
      roundItem.plans[student.id] = {
        studentId: student.id,
        generatedAt: new Date().toISOString(),
        source: "bank-offline",
        scope: roundItem.scope || "",
        scopeSelections: [...(roundItem.scopeSelections || [])],
        questions: selected.map((question, index) => ({
          id: `bank_${roundItem.id}_${student.id}_${index + 1}`,
          bankQuestionId: question.id,
          apos: question.apos,
          knowledge: question.knowledge,
          level: question.difficulty,
          stem: question.stem,
          answer: question.answer,
          rubric: question.rubric,
          maxScore: 10,
          target: "离线题库",
          rationale: `来自题库：${bankQuestionRangeLabel(question)}`,
          earned: null,
        })),
      };
    });
    saveState();
    closeModal();
    ui.view = "exams";
    ui.examTab = "paper";
    render();
    showToast(`已生成 ${selected.length} 题的离线卷，覆盖 ${targetStudents.length} 名学生。`);
  }

  async function deleteBankQuestion(questionId) {
    const question = questionBankState.questions.find((item) => item.id === questionId);
    if (!question) return;
    if (!window.confirm(`确定从离线题库删除这道题吗？\n\n${question.stem.slice(0, 100)}`)) return;
    try {
      const response = await fetch(`/api/question-bank/${encodeURIComponent(questionId)}`, { method: "DELETE" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error || "删除失败");
      questionBankState.questions = questionBankState.questions.filter((item) => item.id !== questionId);
      render();
      showToast("题目已从题库删除。");
    } catch (error) {
      showToast(`删除失败：${error.message}`, "error");
    }
  }

  function renderProfiles() {
    if (!state.students.some((student) => student.id === ui.profileStudentId)) {
      ui.profileStudentId = state.students[0]?.id || "";
    }
    const profileActions = `
      <button class="button" type="button" data-action="open-class-manager">${icon("users")}切换班级</button>
      <button class="button" type="button" data-action="open-roster-import">${icon("upload")}Excel 导入名单</button>
      <button class="button primary" type="button" data-action="open-add-student">${icon("plus")}新增学生</button>
      <button class="button danger" type="button" data-action="open-clear-all-students" ${state.students.length ? "" : "disabled"}>${icon("trash")}删除全部学生</button>
    `;
    const selected = getStudent(ui.profileStudentId);
    if (!selected) {
      return `
        ${pageHead("学生档案", `${state.meta.className} · 班级名单为空，可以导入 Excel 名单或逐个建立档案`, profileActions)}
        <section class="panel">
          <div class="empty-state">
            <div class="empty-icon">${icon("users")}</div>
            <h3>还没有学生档案</h3>
            <p>选择 Excel 文件一次性导入班级名单，或先为一名学生建立档案。</p>
            <div class="split-actions" style="justify-content:center">
              <button class="button primary" type="button" data-action="open-roster-import">${icon("upload")}Excel 导入名单</button>
              <button class="button" type="button" data-action="open-add-student">${icon("plus")}新增学生</button>
            </div>
          </div>
        </section>
      `;
    }
    const stats = getStudentStats(selected);
    return `
      ${pageHead(
        "学生档案",
        `${state.meta.className} · 把每一次得分放回概念理解进程中，看见变化而不只看见分数`,
        profileActions
      )}

      <div class="profiles-layout">
        <aside class="panel profile-roster">
          <div class="panel-head">
            <div class="panel-title">
              <h2>班级名单</h2>
              <p>${escapeHTML(state.meta.className)} · ${state.students.length} 人</p>
            </div>
          </div>
          <div class="panel-body" style="padding-bottom:10px">
            <div class="class-switch-inline">
              <label for="profileClassSwitcher">切换班级</label>
              <select id="profileClassSwitcher" data-class-switcher>
                ${state.classes.map((classRecord) => `<option value="${classRecord.id}" ${classRecord.id === state.activeClassId ? "selected" : ""}>${escapeHTML(classRecord.name)} · ${classRecord.students.length}人</option>`).join("")}
              </select>
              <button class="icon-button" type="button" data-action="open-create-class" title="新建班级">${icon("plus")}</button>
            </div>
            <div class="search-box" style="width:100%">
              ${icon("search")}
              <input type="search" placeholder="搜索姓名或学号" data-profile-search>
            </div>
          </div>
          <div class="panel-body">
            <div class="profile-list">
              ${state.students.map((student, index) => {
                const studentStats = getStudentStats(student);
                const searchKey = `${student.name} ${student.studentNo}`.toLowerCase();
                return `
                  <button class="profile-row ${student.id === selected.id ? "active" : ""}" type="button" data-action="select-profile" data-student-id="${student.id}" data-search-row="${searchKey}">
                    <span class="student-avatar ${avatarClass(index)}">${escapeHTML(student.name.slice(-1))}</span>
                    <span>
                      <strong>${escapeHTML(student.name)}</strong>
                      <span>${escapeHTML(student.studentNo)} · ${studentStats.history.length} 次记录</span>
                    </span>
                    <span class="score-mini">${studentStats.history.length ? studentStats.current : "—"}</span>
                  </button>
                `;
              }).join("")}
            </div>
          </div>
        </aside>

        <section class="panel">
          <div class="profile-hero">
            <div class="profile-identity">
              <span class="student-avatar">${escapeHTML(selected.name.slice(-1))}</span>
              <div>
                <h2>${escapeHTML(selected.name)}</h2>
                <p>学号 ${escapeHTML(selected.studentNo)} · 最近主题：${escapeHTML(stats.latest?.roundTitle || "尚无记录")}</p>
              </div>
            </div>
            <div class="profile-summary-metrics">
              <div class="profile-summary-metric">
                <span>最近成绩</span>
                <strong>${stats.history.length ? stats.current : "—"}</strong>
              </div>
              <div class="profile-summary-metric">
                <span>历史均分</span>
                <strong>${stats.history.length ? stats.average : "—"}</strong>
              </div>
              <div class="profile-summary-metric">
                <span>成长变化</span>
                <strong class="${stats.trend >= 0 ? "trend-up" : "trend-down"}">${stats.trend >= 0 ? "+" : ""}${stats.trend}</strong>
              </div>
            </div>
          </div>
          <div class="profile-tabs">
            <button class="${ui.profileTab === "overview" ? "active" : ""}" type="button" data-action="profile-tab" data-tab="overview">学习概况</button>
            <button class="${ui.profileTab === "diagnosis" ? "active" : ""}" type="button" data-action="profile-tab" data-tab="diagnosis">APOS 诊断</button>
            <button class="${ui.profileTab === "history" ? "active" : ""}" type="button" data-action="profile-tab" data-tab="history">学习轨迹</button>
          </div>
          <div class="profile-content">
            ${renderProfileContent(selected, stats)}
          </div>
        </section>
      </div>
    `;
  }

  function renderProfileContent(student, stats) {
    if (!stats.history.length) {
      return `
        <div class="empty-state">
          <div class="empty-icon">${icon("bar-chart")}</div>
          <h3>还没有形成学习画像</h3>
          <p>完成一次命题、施测和逐题批改后，这里会显示 APOS 阶段变化、知识点掌握和个体建议。</p>
          <button class="button primary" type="button" data-view="exams">${icon("file-plus")}准备第一轮</button>
        </div>
      `;
    }

    if (ui.profileTab === "diagnosis") {
      return `
        <div class="profile-overview-grid">
          <div class="subpanel">
            <div class="subpanel-head">
              <h3>四阶段理解证据</h3>
              <span class="muted">最近一次</span>
            </div>
            <div class="subpanel-body" style="display:grid;gap:12px">
              ${STAGE_ORDER.map((stage) => `
                <div class="recommendation-item ${stats.latestStage[stage] < 55 ? "alert" : stats.latestStage[stage] < 70 ? "warn" : ""}">
                  <strong>${STAGES[stage].label} · ${STAGES[stage].en}　${stats.latestStage[stage]}%</strong>
                  <p>${STAGES[stage].detail}</p>
                </div>
              `).join("")}
            </div>
          </div>
          <div class="subpanel">
            <div class="subpanel-head">
              <h3>教师观察记录</h3>
              <button class="button small" type="button" data-action="save-student-note" data-student-id="${student.id}">${icon("check-circle")}保存</button>
            </div>
            <div class="subpanel-body">
              <textarea class="note-box" data-student-note="${student.id}" placeholder="记录课堂表现、思维习惯或需要继续追踪的线索">${escapeHTML(student.note || "")}</textarea>
              <div class="callout" style="margin-top:12px">
                ${icon("info")}
                <span>观察记录会写入后续 AI 提示词，用于解释分数之外的课堂证据。</span>
              </div>
            </div>
          </div>
        </div>
        <div class="subpanel" style="margin-top:16px">
          <div class="subpanel-head">
            <h3>知识点掌握明细</h3>
            <span class="muted">跨轮次平均值</span>
          </div>
          <div class="subpanel-body">
            ${renderKnowledgeRows(stats.knowledgeAvg, 12)}
          </div>
        </div>
      `;
    }

    if (ui.profileTab === "history") {
      return `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>日期</th>
                <th>轮次主题</th>
                <th>得分</th>
                <th>操作</th>
                <th>过程</th>
                <th>对象</th>
                <th>图式</th>
              </tr>
            </thead>
            <tbody>
              ${[...stats.history].reverse().map((history) => {
                const stages = getStageScores(history);
                return `
                  <tr>
                    <td>${formatDate(history.date)}</td>
                    <td class="strong">${escapeHTML(history.roundTitle)}</td>
                    <td class="strong">${history.score} / ${history.total}</td>
                    ${STAGE_ORDER.map((stage) => `<td>${stages[stage]}</td>`).join("")}
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
        <div class="callout" style="margin-top:16px">
          ${icon("target")}
          <span>阶段值来自本轮对应题目的得分率。它表示当前表现证据，不等同于固定能力标签。</span>
        </div>
      `;
    }

    const recommendations = buildRecommendations(student, stats);
    return `
      <div class="profile-overview-grid">
        <div class="subpanel">
          <div class="subpanel-head">
            <h3>APOS 阶段画像</h3>
            <span class="muted">最近一次</span>
          </div>
          <div class="subpanel-body">
            ${renderStageBars(stats.latestStage)}
          </div>
        </div>
        <div class="subpanel">
          <div class="subpanel-head">
            <h3>成绩变化</h3>
            <span class="muted">${stats.history.length} 次记录</span>
          </div>
          <div class="subpanel-body">
            ${renderTrend(stats.history)}
          </div>
        </div>
      </div>
      <div class="profile-overview-grid" style="margin-top:16px">
        <div class="subpanel">
          <div class="subpanel-head">
            <h3>知识点掌握</h3>
            <span class="muted">平均值</span>
          </div>
          <div class="subpanel-body">
            ${renderKnowledgeRows(stats.knowledgeAvg, 6)}
          </div>
        </div>
        <div class="subpanel">
          <div class="subpanel-head">
            <h3>下一步建议</h3>
            <button class="text-button" type="button" data-action="go-report" data-student-id="${student.id}">生成阶段报告</button>
          </div>
          <div class="subpanel-body">
            <div class="recommendation-list">
              ${recommendations.map((item) => `
                <div class="recommendation-item ${item.tone || ""}">
                  <strong>${escapeHTML(item.title)}</strong>
                  <p>${escapeHTML(item.body)}</p>
                </div>
              `).join("")}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderStageBars(stages) {
    return `
      <div class="stage-bars">
        ${STAGE_ORDER.map((stage) => `
          <div class="stage-bar-row">
            <span class="stage-bar-label">
              ${STAGES[stage].label}
              <small>${STAGES[stage].en}</small>
            </span>
            <span class="stage-bar-track"><i class="stage-${stage}" style="width:${clamp(stages[stage], 0, 100)}%"></i></span>
            <span class="stage-bar-value">${round(stages[stage])}</span>
          </div>
        `).join("")}
      </div>
      <div class="callout" style="margin-top:14px">
        ${icon("target")}
        <span>当前最弱阶段：${STAGES[[...STAGE_ORDER].sort((a, b) => stages[a] - stages[b])[0]].label}。下一轮将提高该阶段的题目占比。</span>
      </div>
    `;
  }

  function renderTrend(history) {
    const points = history.map((item) => scorePercent(item));
    const width = 440;
    const height = 142;
    const padX = 28;
    const padTop = 17;
    const padBottom = 27;
    const innerWidth = width - padX * 2;
    const innerHeight = height - padTop - padBottom;
    const xFor = (index) => points.length === 1 ? width / 2 : padX + (index / (points.length - 1)) * innerWidth;
    const yFor = (value) => padTop + (1 - clamp(value, 0, 100) / 100) * innerHeight;
    const coords = points.map((value, index) => [xFor(index), yFor(value)]);
    const line = coords.map(([x, y]) => `${x},${y}`).join(" ");
    const area = coords.length
      ? `${coords[0][0]},${padTop + innerHeight} ${line} ${coords.at(-1)[0]},${padTop + innerHeight}`
      : "";
    return `
      <svg class="trend-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="成绩变化趋势">
        ${[0, 50, 100].map((value) => `
          <line x1="${padX}" y1="${yFor(value)}" x2="${width - padX}" y2="${yFor(value)}" stroke="#e5e7e0" stroke-dasharray="3 4"/>
          <text class="trend-label" x="2" y="${yFor(value) + 3}">${value}</text>
        `).join("")}
        ${area ? `<polygon class="trend-area" points="${area}"/>` : ""}
        ${coords.length > 1 ? `<polyline class="trend-line" points="${line}"/>` : ""}
        ${coords.map(([x, y], index) => `
          <circle class="trend-dot" cx="${x}" cy="${y}" r="3.5"/>
          <text class="trend-label" x="${x}" y="${Math.max(10, y - 8)}" text-anchor="middle">${round(points[index])}</text>
          <text class="trend-label" x="${x}" y="${height - 8}" text-anchor="middle">${formatDate(history[index].date, true)}</text>
        `).join("")}
      </svg>
    `;
  }

  function renderKnowledgeRows(knowledge, limit = 8) {
    const rows = Object.entries(knowledge).sort((a, b) => a[1] - b[1]).slice(0, limit);
    if (!rows.length) return `<div class="muted">暂无知识点数据。</div>`;
    return `
      <div class="knowledge-heatmap">
        ${rows.map(([name, value]) => `
          <div class="heat-row">
            <span>${escapeHTML(name)}</span>
            <div class="heat-bar"><i class="${scoreTone(value)}" style="width:${value}%"></i></div>
            <strong>${value}</strong>
          </div>
        `).join("")}
      </div>
    `;
  }

  function buildRecommendations(student, stats) {
    const weakest = stats.weakestStage;
    const weakestKnowledge = Object.entries(stats.knowledgeAvg).sort((a, b) => a[1] - b[1]);
    const actions = {
      A: {
        title: "先把操作变成可复述的步骤",
        body: "选择 2 道基础题，要求学生不看答案说清研究对象、已知量、所用规律和单位检查。连续两次完整表达后再增加计算量。",
      },
      P: {
        title: "增加无提示的推导与解释",
        body: "把“写出公式”改成“解释为什么能使用这个公式”。可采用口头推演、错题复述和同伴讲解，重点观察步骤之间是否连贯。",
      },
      O: {
        title: "练习同一物理对象的多种表征",
        body: "围绕一个情境同时画出文字描述、受力图、v-t 图和方程，再让学生从任一表征切换到另一表征，减少对固定题型的依赖。",
      },
      S: {
        title: "用多过程问题训练图式联结",
        body: "安排“单过程熟练—双过程连接—陌生情境迁移”的梯度任务，并要求学生在解题前标出模型边界、临界条件和状态变化。",
      },
    };
    const recommendations = [actions[weakest]];
    if (weakestKnowledge.length) {
      recommendations.push({
        title: `优先复盘“${weakestKnowledge[0][0]}”`,
        body: `当前平均达成度约 ${weakestKnowledge[0][1]}%。下一轮保留 1 道低干扰基线题和 1 道变式题，批改时分别记录规则调用与解释过程。`,
        tone: "warn",
      });
    }
    if (stats.shortTrend < -4) {
      recommendations.push({
        title: "先排查短期波动来源",
        body: `最近一次较上一次下降 ${Math.abs(stats.shortTrend)} 分。结合课堂状态、题目阅读量和时间压力，判断是理解问题还是作答条件变化。`,
        tone: "alert",
      });
    } else {
      recommendations.push({
        title: `保持${STAGES[stats.strongestStage].label}阶段优势`,
        body: "优势阶段不宜完全停止训练。每轮保留 1 道确认稳定性的题，同时把更多时间投入到最弱阶段。",
      });
    }
    return recommendations.slice(0, 3);
  }

  function saveStudentNote(studentId) {
    const student = getStudent(studentId);
    const textarea = $(`[data-student-note="${studentId}"]`);
    if (!student || !textarea) return;
    student.note = textarea.value.trim();
    saveState();
    showToast("教师观察记录已保存。");
  }

  function renderReports() {
    if (!state.students.some((student) => student.id === ui.reportStudentId)) {
      ui.reportStudentId = state.students[0]?.id || "";
    }
    const student = getStudent(ui.reportStudentId);
    if (!student) {
      return `
        ${pageHead("期末报告", "建立学生名单并完成至少一次逐题批改后生成报告")}
        <section class="panel">
          <div class="empty-state">
            <div class="empty-icon">${icon("users")}</div>
            <h3>班级中还没有学生</h3>
            <p>先在学生档案中新增或批量导入名单。</p>
            <button class="button primary" type="button" data-view="profiles">${icon("plus")}建立学生档案</button>
          </div>
        </section>
      `;
    }
    const stats = getStudentStats(student);
    const report = stats.history.length ? buildReport(student, stats) : null;
    return `
      ${pageHead(
        "期末报告",
        `${state.meta.term} · 汇总 APOS 阶段变化、知识点表现与下一阶段建议`,
        `
          <button class="button" type="button" data-action="export-all-reports">${icon("file-down")}导出全部报告</button>
          <button class="button" type="button" data-action="export-report">${icon("download")}导出当前报告</button>
          <button class="button primary" type="button" data-action="print-report">${icon("printer")}打印</button>
        `
      )}

      ${state.students.length ? `
        <div class="report-toolbar">
          <div class="report-toolbar-left">
            <span class="muted">报告对象</span>
            <select class="select-compact" data-report-select>
              ${state.students.map((item) => `<option value="${item.id}" ${item.id === student.id ? "selected" : ""}>${escapeHTML(item.name)} · ${escapeHTML(item.studentNo)}</option>`).join("")}
            </select>
            <span class="tag">${stats.history.length} 次测评</span>
          </div>
          <div class="report-toolbar-right">
            <span class="muted">报告状态：阶段性汇总</span>
            <button class="button small" type="button" data-view="profiles">${icon("users")}查看完整档案</button>
          </div>
        </div>
        ${stats.history.length ? renderReport(report, student, stats) : `
          <section class="panel">
            <div class="empty-state">
              <div class="empty-icon">${icon("file-text")}</div>
              <h3>${escapeHTML(student.name)}还没有可用于报告的成绩记录</h3>
              <p>至少完成一轮逐题批改后，才能形成 APOS 画像与阶段建议。</p>
            </div>
          </section>
        `}
      ` : `<section class="panel"><div class="empty-state"><h3>班级中还没有学生</h3></div></section>`}
    `;
  }

  function buildReport(student, stats) {
    const first = stats.history[0];
    const latest = stats.history.at(-1);
    const firstScore = round(scorePercent(first));
    const latestScore = round(scorePercent(latest));
    const growth = latestScore - firstScore;
    const strengths = Object.entries(stats.knowledgeAvg).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const weaknesses = Object.entries(stats.knowledgeAvg).sort((a, b) => a[1] - b[1]).slice(0, 3);
    const recommendations = buildRecommendations(student, stats);
    const stagePath = STAGE_ORDER.map((stage) => {
      const values = stats.history.map((history) => getStageScores(history)[stage]);
      return {
        stage,
        first: round(values[0]),
        latest: round(values.at(-1)),
        change: round(values.at(-1) - values[0]),
      };
    });
    const summary = `${student.name}在本学期已完成 ${stats.history.length} 次 APOS 诊断测评，最近一次成绩为 ${latestScore} 分，历史均分为 ${stats.average} 分，较首次记录${growth >= 0 ? "提升" : "下降"} ${Math.abs(growth)} 分。当前优势集中在${STAGES[stats.strongestStage].label}阶段，主要增长空间在${STAGES[stats.weakestStage].label}阶段。`;
    return {
      title: "高二物理个性化学习报告",
      student,
      stats,
      latestScore,
      growth,
      strengths,
      weaknesses,
      recommendations,
      stagePath,
      summary,
      generatedAt: todayISO(),
    };
  }

  function renderReport(report, student, stats) {
    return `
      <article class="report-shell">
        <header class="report-cover">
          <span class="eyebrow">${escapeHTML(state.meta.schoolName)} · ${escapeHTML(state.meta.term)}</span>
          <h1>高二物理个性化学习报告</h1>
          <p>基于 APOS 理论的阶段性学习证据汇总</p>
          <div class="report-cover-meta">
            <span>学生：${escapeHTML(student.name)}</span>
            <span>学号：${escapeHTML(student.studentNo)}</span>
            <span>班级：${escapeHTML(state.meta.className)}</span>
            <span>生成日期：${formatDate(report.generatedAt)}</span>
          </div>
        </header>

        <section class="report-section">
          <div class="report-section-head">
            <h2>学习概况</h2>
            <span>数据范围：已完成 ${stats.history.length} 次测评</span>
          </div>
          <p class="report-summary">${escapeHTML(report.summary)}</p>
          <div class="report-metrics">
            <div class="report-metric"><span>最近成绩</span><strong>${report.latestScore}</strong></div>
            <div class="report-metric"><span>历史均分</span><strong>${stats.average}</strong></div>
            <div class="report-metric"><span>首末变化</span><strong class="${report.growth >= 0 ? "trend-up" : "trend-down"}">${report.growth >= 0 ? "+" : ""}${report.growth}</strong></div>
            <div class="report-metric"><span>最弱阶段</span><strong style="font-family:inherit;font-size:16px">${STAGES[stats.weakestStage].label}</strong></div>
          </div>
        </section>

        <section class="report-section">
          <div class="report-section-head">
            <h2>APOS 理解进程</h2>
            <span>阶段得分率用于观察证据变化，不作为固定标签</span>
          </div>
          <div class="report-two-col">
            <div>
              ${renderStageBars(stats.latestStage)}
            </div>
            <div>
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr><th>阶段</th><th>首次</th><th>最近</th><th>变化</th></tr>
                  </thead>
                  <tbody>
                    ${report.stagePath.map((row) => `
                      <tr>
                        <td class="strong">${STAGES[row.stage].label}</td>
                        <td>${row.first}</td>
                        <td>${row.latest}</td>
                        <td class="${row.change >= 0 ? "trend-up" : "trend-down"}">${row.change >= 0 ? "+" : ""}${row.change}</td>
                      </tr>
                    `).join("")}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        <section class="report-section">
          <div class="report-section-head">
            <h2>知识掌握与学习证据</h2>
            <span>取各知识点跨轮次平均达成度</span>
          </div>
          <div class="report-two-col">
            <div>
              <h3 style="font-size:12px;margin:0 0 10px">稳定优势</h3>
              <ul class="report-list">
                ${report.strengths.map(([name, value]) => `<li>${escapeHTML(name)}：${value}%，能在较稳定情境中调用相关规律。</li>`).join("") || "<li>暂未形成稳定优势项。</li>"}
              </ul>
            </div>
            <div>
              <h3 style="font-size:12px;margin:0 0 10px">优先突破</h3>
              <ul class="report-list">
                ${report.weaknesses.map(([name, value]) => `<li>${escapeHTML(name)}：${value}%，建议下一阶段增加过程表达与变式迁移。</li>`).join("") || "<li>暂无足够的知识点对比数据。</li>"}
              </ul>
            </div>
          </div>
        </section>

        <section class="report-section">
          <div class="report-section-head">
            <h2>下一阶段行动建议</h2>
            <span>面向课堂、作业与个别辅导</span>
          </div>
          <ul class="report-list">
            ${report.recommendations.map((item) => `<li><strong>${escapeHTML(item.title)}：</strong>${escapeHTML(item.body)}</li>`).join("")}
          </ul>
          ${student.note ? `<div class="report-note"><strong>教师观察：</strong>${escapeHTML(student.note)}</div>` : ""}
        </section>

        <section class="report-section">
          <div class="report-section-head">
            <h2>评价说明</h2>
            <span>报告解释边界</span>
          </div>
          <p style="margin:12px 0 0;color:var(--ink-soft);font-size:10px;line-height:1.8">
            本报告依据教师录入的逐题成绩生成。APOS 阶段值为该阶段题目的得分率，用于描述当前表现证据，不应单独作为能力判定。若评分标准、题量或试题难度发生较大变化，应结合课堂观察与学生自述综合解释。
          </p>
        </section>
        <footer class="report-footer">
          ${escapeHTML(state.meta.schoolName)} · ${escapeHTML(state.meta.className)} · 物理教师 ${escapeHTML(state.meta.teacherName)}
        </footer>
      </article>
    `;
  }

  function closeModal() {
    $("#modalRoot").innerHTML = "";
  }

  function openModal(title, subtitle, body, footer = "", wide = false) {
    $("#modalRoot").innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop>
        <section class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true" aria-label="${escapeHTML(title)}">
          <header class="modal-head">
            <div>
              <h2>${escapeHTML(title)}</h2>
              ${subtitle ? `<p>${escapeHTML(subtitle)}</p>` : ""}
            </div>
            <button class="icon-button" type="button" data-action="close-modal" title="关闭">${icon("x")}</button>
          </header>
          <div class="modal-body">${body}</div>
          ${footer ? `<footer class="modal-foot">${footer}</footer>` : ""}
        </section>
      </div>
    `;
    hydrateIcons($("#modalRoot"));
  }

  function openSettingsModal() {
    openModal(
      "班级与数据设置",
      "管理班级信息、数据备份和 AI 在线出卷连接",
      `
        <div class="form-grid">
          <div class="field">
            <label for="settingSchool">学校名称</label>
            <input id="settingSchool" value="${escapeHTML(state.meta.schoolName)}">
          </div>
          <div class="field">
            <label for="settingClass">班级名称</label>
            <input id="settingClass" value="${escapeHTML(state.meta.className)}">
          </div>
          <div class="field">
            <label for="settingTerm">学期</label>
            <input id="settingTerm" value="${escapeHTML(state.meta.term)}">
          </div>
          <div class="field">
            <label for="settingTeacher">任课教师</label>
            <input id="settingTeacher" value="${escapeHTML(state.meta.teacherName)}">
          </div>
          <div class="field">
            <label for="settingPassing">重点线（分）</label>
            <input id="settingPassing" type="number" min="0" max="100" value="${escapeHTML(state.meta.passingScore)}">
          </div>
        </div>
        <div class="settings-section">
          <div class="settings-section-head">
            <div>
              <h3>AI 在线出卷</h3>
              <p>支持 OpenAI Responses API 或 OpenAI 兼容的 Chat Completions 接口</p>
            </div>
            <span class="status-badge ${aiStatus.configured ? "closed" : "open"}" id="aiConfigStatus">${aiStatus.configured ? "已配置" : "待配置"}</span>
          </div>
          <div class="form-grid">
            <div class="field full">
              <label for="aiService">服务预设</label>
              <select id="aiService">
                <option value="deepseek_flash">DeepSeek Flash（推荐）</option>
                <option value="deepseek_pro">DeepSeek V4 Pro</option>
                <option value="custom">自定义 OpenAI 兼容接口</option>
              </select>
            </div>
            <div class="field">
              <label for="aiModel">模型</label>
              <select id="aiModel">
                <option value="deepseek-flash">DeepSeek Flash</option>
                <option value="deepseek-v4-pro">DeepSeek V4 Pro</option>
                <option value="__custom__">自定义模型</option>
              </select>
            </div>
            <div class="field">
              <label for="aiProtocol">接口协议</label>
              <select id="aiProtocol">
                <option value="responses">OpenAI Responses API</option>
                <option value="chat">Chat Completions 兼容</option>
              </select>
            </div>
            <div class="field full" id="aiCustomModelField" hidden>
              <label for="aiCustomModel">自定义模型名称</label>
              <input id="aiCustomModel" value="${escapeHTML(aiStatus.model || "")}" placeholder="填写服务商提供的模型名称">
            </div>
            <div class="field full">
              <label for="aiBaseUrl">API 地址</label>
              <input id="aiBaseUrl" value="${escapeHTML(aiStatus.baseUrl || "https://api.openai.com/v1")}">
            </div>
            <div class="field full">
              <label for="aiApiKey">API Key</label>
              <input id="aiApiKey" type="password" autocomplete="off" placeholder="${aiStatus.hasApiKey ? "已保存，留空表示不修改" : "填写 API Key"}">
              <span class="field-hint">密钥只保存在本机 .ai-config.json，不会写入浏览器数据或导出文件。</span>
            </div>
          </div>
          <div class="callout" id="aiServerStatus" style="margin-top:12px">
            ${icon(aiStatus.serverOnline ? "check-circle" : "info")}
            <span>${aiStatus.serverOnline ? "本地 AI 服务已连接" : "本地 AI 服务未启动，请运行 start-apos.ps1 后刷新页面"}</span>
          </div>
          <div class="split-actions" style="margin-top:12px">
            <button class="button" type="button" data-action="save-ai-config">${icon("database")}保存 AI 连接</button>
            <button class="button" type="button" data-action="test-ai-connection">${icon("sparkles")}测试连接</button>
          </div>
          <div id="aiConfigMessage"></div>
        </div>
        <div class="callout warn" style="margin-top:16px">
          ${icon("database")}
          <span>所有班级的数据保存在同一套本地档案中，不会自动上传。更换电脑或清理浏览器数据前，请先导出完整备份。</span>
        </div>
        <div class="split-actions" style="margin-top:16px">
          <button class="button" type="button" data-action="export-backup">${icon("download")}导出数据备份</button>
          <button class="button" type="button" data-action="import-backup">${icon("upload")}导入数据备份</button>
          <button class="button" type="button" data-action="reset-demo">${icon("rotate-ccw")}恢复演示数据</button>
          <button class="button danger" type="button" data-action="clear-data">${icon("trash")}清空当前班级学生与成绩</button>
        </div>
      `,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" data-action="save-settings">${icon("check-circle")}保存设置</button>
      `
    );
    refreshAIStatus({ updateSettings: true });
  }

  function openClassManagerModal() {
    const classes = Array.isArray(state.classes) ? state.classes : [];
    openModal(
      "切换班级",
      "每个班级独立保存名单、轮次、题组、成绩和错题",
      `
        <div class="class-manager-list">
          ${classes.map((classRecord) => {
            const active = classRecord.id === state.activeClassId;
            const scoreCount = classRecord.students.reduce((total, student) => total + (student.history?.length || 0), 0);
            return `
              <button class="class-manager-item ${active ? "active" : ""}" type="button" data-action="switch-class" data-class-id="${classRecord.id}">
                <span class="class-manager-mark">${active ? icon("check-circle") : icon("users")}</span>
                <span class="class-manager-copy">
                  <strong>${escapeHTML(classRecord.name)}</strong>
                  <span>${escapeHTML(classRecord.term || state.meta.term)} · ${classRecord.students.length} 名学生 · ${scoreCount} 次成绩记录</span>
                </span>
                <span class="tag">${active ? "当前班级" : "切换"}</span>
              </button>
            `;
          }).join("")}
        </div>
        <div class="callout" style="margin-top:14px">
          ${icon("info")}
          <span>新建班级后，学生名单、名次和成绩将从空白开始，不会与原班级混合。</span>
        </div>
        <div class="split-actions" style="margin-top:14px">
          <button class="button primary" type="button" data-action="open-create-class">${icon("plus")}新建班级</button>
          <button class="button" type="button" data-action="open-settings">${icon("settings")}当前班级设置</button>
        </div>
      `,
      `<button class="button" type="button" data-action="close-modal">关闭</button>`
    );
  }

  function openCreateClassModal() {
    const defaultIndex = (state.classes?.length || 0) + 1;
    openModal(
      "新建班级",
      "建立独立班级空间，之后可导入该班学生名单",
      `
        <div class="form-grid">
          <div class="field">
            <label for="newClassName">班级名称</label>
            <input id="newClassName" placeholder="例如：高二（4）班">
          </div>
          <div class="field">
            <label for="newClassTerm">学期</label>
            <input id="newClassTerm" value="${escapeHTML(state.meta.term)}">
          </div>
        </div>
        <div class="callout" style="margin-top:14px">
          ${icon("info")}
          <span>这是第 ${defaultIndex} 个班级。新班级会自动获得一个空白轮次，可直接切换到“学生档案”导入 Excel。</span>
        </div>
      `,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" data-action="save-new-class">${icon("plus")}建立班级</button>
      `
    );
  }

  function createClassFromModal() {
    const name = $("#newClassName")?.value.trim();
    const term = $("#newClassTerm")?.value.trim();
    if (!name) {
      showToast("请填写班级名称。", "error");
      return;
    }
    if (state.classes.some((classRecord) => classRecord.name === name)) {
      showToast("已存在同名班级，请使用不同名称。", "error");
      return;
    }
    captureRoundSettings();
    syncActiveClassToState();
    const classId = uid("class");
    const newClass = normalizeClassRecord({
      id: classId,
      name,
      term: term || state.meta.term,
      students: [],
      rounds: [createBlankRound(classId, 1)],
      activeRoundId: null,
      createdAt: new Date().toISOString(),
    }, state.classes.length, state.meta);
    state.classes.push(newClass);
    applyClassRecordToState(newClass);
    resetUiForActiveClass();
    saveState();
    closeModal();
    ui.view = "profiles";
    render();
    showToast(`已建立${name}，现在可以导入学生名单。`);
  }

  function saveSettings() {
    const school = $("#settingSchool")?.value.trim();
    const className = $("#settingClass")?.value.trim();
    const term = $("#settingTerm")?.value.trim();
    const teacher = $("#settingTeacher")?.value.trim();
    const passing = Number($("#settingPassing")?.value);
    if (!className || !teacher) {
      showToast("班级名称和教师姓名不能为空。", "error");
      return;
    }
    if (state.classes.some((classRecord) => classRecord.id !== state.activeClassId && classRecord.name === className)) {
      showToast("已存在同名班级，请使用不同名称。", "error");
      return;
    }
    state.meta.schoolName = school || state.meta.schoolName;
    state.meta.className = className;
    state.meta.term = term || state.meta.term;
    state.meta.teacherName = teacher;
    state.meta.passingScore = clamp(Number.isFinite(passing) ? passing : 60, 0, 100);
    saveState();
    closeModal();
    render();
    showToast("班级设置已保存。");
  }

  function resetDemo() {
    if (!window.confirm("恢复演示数据会覆盖所有班级、学生和成绩。请先导出备份。继续吗？")) return;
    state = createSeedState();
    ui = {
      view: "dashboard",
      examStudentId: state.students[0]?.id || "",
      examTab: "paper",
      profileStudentId: state.students[0]?.id || "",
      profileTab: "overview",
      reportStudentId: state.students[0]?.id || "",
    };
    saveState();
    closeModal();
    render();
    showToast("已恢复演示数据。");
  }

  function clearData() {
    if (!window.confirm(`这会清空“${state.meta.className}”的学生名单、历史成绩和题组，其他班级不受影响。确定继续吗？`)) return;
    state.students = [];
    state.rounds = [{
      id: uid("round"),
      index: 1,
      title: "待设置主题",
      date: todayISO(),
      status: "open",
      questionCount: 8,
      knowledgePoints: ["待设置知识点"],
      goal: "请输入本轮观察目标。",
      plans: {},
      tierPlans: {},
    }];
    state.activeRoundId = state.rounds[0].id;
    ui = {
      view: "dashboard",
      examStudentId: "",
      examTab: "paper",
      profileStudentId: "",
      profileTab: "overview",
      reportStudentId: "",
    };
    saveState();
    closeModal();
    render();
    showToast(`${state.meta.className}的学生与成绩已清空，其他班级未修改。`);
  }

  function openAddStudentModal() {
    const nextNo = String(state.students.length + 1).padStart(2, "0");
    openModal(
      "新增学生",
      "建立档案后，后续每轮命题都会读取该生的历史画像",
      `
        <div class="form-grid">
          <div class="field">
            <label for="newStudentName">姓名</label>
            <input id="newStudentName" placeholder="学生姓名">
          </div>
          <div class="field">
            <label for="newStudentNo">学号</label>
            <input id="newStudentNo" value="${nextNo}">
          </div>
          <div class="field">
            <label for="newStudentBaseline">初始参考分</label>
            <input id="newStudentBaseline" type="number" min="0" max="100" placeholder="可选">
          </div>
          <div class="field full">
            <label for="newStudentNote">观察记录</label>
            <textarea id="newStudentNote" placeholder="可选：课堂表现、思维习惯、作业情况"></textarea>
          </div>
        </div>
      `,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" data-action="save-student">${icon("plus")}建立档案</button>
      `
    );
  }

  function addStudentFromModal() {
    const name = $("#newStudentName")?.value.trim();
    const studentNo = $("#newStudentNo")?.value.trim();
    const baseline = Number($("#newStudentBaseline")?.value);
    const note = $("#newStudentNote")?.value.trim();
    if (!name) {
      showToast("请填写学生姓名。", "error");
      return;
    }
    if (state.students.some((student) => student.name === name && student.studentNo === studentNo)) {
      showToast("已存在同姓名同学号的学生。", "error");
      return;
    }
    const student = {
      id: uid("student"),
      name,
      studentNo: studentNo || String(state.students.length + 1).padStart(2, "0"),
      baseline: Number.isFinite(baseline) ? baseline : null,
      note: note || "",
      createdAt: todayISO(),
      history: [],
      mistakes: [],
    };
    state.students.push(student);
    ui.examStudentId = student.id;
    ui.profileStudentId = student.id;
    ui.reportStudentId = student.id;
    saveState();
    closeModal();
    ui.view = "profiles";
    render();
    showToast(`已为${name}建立个人档案。`);
  }

  function openRosterImportModal() {
    rosterImportState = null;
    openModal(
      "导入学生名单",
      "直接读取 Excel 文件，在浏览器本地完成解析，不上传名单",
      `<div id="rosterImportWorkspace">${renderRosterImportWorkspace()}</div>`,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" data-action="import-roster">${icon("upload")}导入名单</button>
      `,
      true
    );
  }

  function renderRosterImportWorkspace() {
    const hasWorkbook = Boolean(rosterImportState?.workbook);
    return `
      <input id="rosterExcelFile" data-roster-file type="file" accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" hidden>
      <div class="excel-dropzone" data-excel-dropzone data-action="pick-roster-file" role="button" tabindex="0">
        <span class="excel-dropzone-icon">${icon("file-down")}</span>
        <span>
          <strong>${hasWorkbook ? "更换 Excel 文件" : "选择或拖入 Excel 文件"}</strong>
          <span>支持 .xlsx、.xls 和 .csv。首行建议使用“姓名、学号、初始分、观察记录”等表头。</span>
        </span>
      </div>
      ${hasWorkbook ? renderRosterWorkbookSettings() : `
        <div class="excel-import-note">
          ${icon("info")}
          <span>文件只在你的浏览器中读取。系统会自动寻找“姓名”列，并允许你手动调整工作表、表头行和字段对应关系。</span>
        </div>
      `}
      <details class="paste-import">
        <summary>也可以粘贴文本名单</summary>
        <div class="field">
          <label for="rosterImportText">每行一名学生</label>
          <textarea id="rosterImportText" style="min-height:130px" placeholder="张晨, 01, 82, 计算稳定&#10;李沐, 02, 74, 过程表达需加强"></textarea>
          <span class="field-hint">支持逗号、中文逗号或制表符分隔。首行若是“姓名、学号”等表头会自动跳过。</span>
        </div>
      </details>
      ${renderImportRosterManagement()}
    `;
  }

  function renderImportRosterManagement() {
    return `
      <section class="import-roster-manager">
        <div class="import-roster-manager-head">
          <strong>当前班级名单</strong>
          <span>${state.students.length} 人 · 删除会同时移除个人档案与历史成绩</span>
        </div>
        ${state.students.length ? `
          <div class="import-roster-scroll">
            ${state.students.map((student, index) => {
              const historyCount = student.history?.length || 0;
              return `
                <div class="import-roster-row">
                  <span class="student-avatar ${avatarClass(index)}">${escapeHTML(student.name.slice(-1))}</span>
                  <span class="import-roster-copy">
                    <strong>${escapeHTML(student.name)}</strong>
                    <span>学号 ${escapeHTML(student.studentNo)} · ${historyCount} 次成绩记录</span>
                  </span>
                  <button class="delete-student-button" type="button" data-action="delete-import-student" data-student-id="${student.id}" title="删除${escapeHTML(student.name)}">${icon("trash")}</button>
                </div>
              `;
            }).join("")}
          </div>
        ` : `<div class="import-roster-empty">当前班级还没有学生，可以从上方选择 Excel 文件导入。</div>`}
      </section>
    `;
  }

  function deleteStudentProfile(studentId) {
    const student = state.students.find((item) => item.id === studentId);
    if (!student) return;
    const historyCount = student.history?.length || 0;
    const planCount = state.rounds.filter((roundItem) => roundItem.plans?.[student.id]).length;
    const consequence = [
      historyCount ? `${historyCount} 次成绩记录` : "",
      planCount ? `${planCount} 个已生成题组` : "",
      "个人观察记录",
    ].filter(Boolean).join("、");
    if (!window.confirm(`确定删除学生“${student.name}”吗？\n\n将同时删除其${consequence}，且无法撤销。`)) {
      return;
    }

    const index = state.students.findIndex((item) => item.id === student.id);
    state.students.splice(index, 1);
    state.rounds.forEach((roundItem) => {
      if (roundItem.plans?.[student.id]) delete roundItem.plans[student.id];
      Object.entries(roundItem.tierPlans || {}).forEach(([tierId, plan]) => {
        if (!Array.isArray(plan.studentIds)) return;
        plan.studentIds = plan.studentIds.filter((studentId) => studentId !== student.id);
        if (!plan.studentIds.length) delete roundItem.tierPlans[tierId];
      });
    });
    const fallbackId = state.students[0]?.id || "";
    if (ui.profileStudentId === student.id) ui.profileStudentId = fallbackId;
    if (ui.examStudentId === student.id) ui.examStudentId = fallbackId;
    if (ui.reportStudentId === student.id) ui.reportStudentId = fallbackId;
    saveState();
    render();
    if ($("#rosterImportWorkspace")) refreshRosterImportWorkspace();
    showToast(`已删除${student.name}及其关联档案。`);
  }

  function openClearAllStudentsModal() {
    const studentCount = state.students.length;
    if (!studentCount) {
      showToast("当前班级没有学生信息。", "error");
      return;
    }
    const historyCount = state.students.reduce((total, student) => total + (student.history?.length || 0), 0);
    const planCount = state.rounds.reduce((total, roundItem) => {
      return total + Object.keys(roundItem.plans || {}).filter((studentId) => {
        return state.students.some((student) => student.id === studentId);
      }).length;
    }, 0);
    openModal(
      "删除全部学生信息",
      "此操作会清空当前班级所有学生的档案和成绩，不可撤销",
      `
        <div class="callout warn">
          ${icon("alert-circle")}
          <span>将删除 ${studentCount} 名学生、${historyCount} 次历史成绩记录和 ${planCount} 份当前题组。班级名称、学期设置和各轮主题会保留。</span>
        </div>
        <div class="field" style="margin-top:16px">
          <label for="clearAllConfirmInput">请输入“删除全部”确认</label>
          <input id="clearAllConfirmInput" autocomplete="off" placeholder="删除全部" data-clear-all-confirm-input>
          <span class="field-hint">这是不可恢复的操作。建议先使用“导出数据备份”保留完整记录。</span>
        </div>
        <div class="split-actions" style="margin-top:14px">
          <button class="button" type="button" data-action="export-backup">${icon("download")}先导出备份</button>
        </div>
      `,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button danger" type="button" data-action="confirm-clear-all-students" data-clear-all-confirm disabled>${icon("trash")}确认删除</button>
      `
    );
  }

  function clearAllStudents() {
    const studentCount = state.students.length;
    if (!studentCount) {
      showToast("当前班级没有学生信息。", "error");
      return;
    }
    state.students = [];
    state.rounds.forEach((roundItem) => {
      roundItem.plans = {};
      roundItem.tierPlans = {};
    });
    rosterImportState = null;
    ui.profileStudentId = "";
    ui.examStudentId = "";
    ui.reportStudentId = "";
    saveState();
    closeModal();
    render();
    showToast(`已删除${state.meta.className}全部 ${studentCount} 名学生的档案与成绩。`);
  }

  function renderRosterWorkbookSettings() {
    const importState = rosterImportState;
    const headers = importState.headers || [];
    const dataRows = getRosterMatrixDataRows();
    const previewRows = buildRosterRowsFromMatrix().slice(0, 6);
    const fieldLabels = {
      name: "姓名",
      studentNo: "学号",
      baseline: "初始参考分",
      note: "观察记录",
    };
    return `
      <div class="excel-file-bar">
        <span class="excel-file-name">
          ${icon("file-text")}
          <strong title="${escapeHTML(importState.fileName)}">${escapeHTML(importState.fileName)}</strong>
          <span class="tag">${dataRows.length} 行数据</span>
        </span>
        <button class="text-button" type="button" data-action="pick-roster-file">更换文件</button>
      </div>
      <div class="excel-settings">
        <div class="excel-settings-head">
          <strong>读取设置</strong>
          <span>切换工作表或表头行后，列匹配和预览会自动更新</span>
        </div>
        <div class="excel-settings-row">
          <div class="mapping-field">
            <label for="rosterSheetSelect">工作表</label>
            <select id="rosterSheetSelect" data-roster-sheet>
              ${importState.sheetNames.map((name) => `<option value="${escapeHTML(name)}" ${name === importState.sheetName ? "selected" : ""}>${escapeHTML(name)}</option>`).join("")}
            </select>
          </div>
          <div class="mapping-field">
            <label for="rosterHeaderRow">表头所在行</label>
            <input id="rosterHeaderRow" type="number" min="1" max="${Math.max(1, importState.matrix.length)}" value="${importState.headerRowIndex + 1}" data-roster-header-row>
          </div>
        </div>
        <div class="mapping-grid">
          ${Object.entries(fieldLabels).map(([field, label]) => `
            <div class="mapping-field">
              <label for="map-${field}">${label}${field === "name" ? " <span>*</span>" : ""}</label>
              <select id="map-${field}" data-roster-map="${field}">
                ${field !== "name" ? `<option value="">不导入</option>` : `<option value="">请选择</option>`}
                ${headers.map((header, index) => `
                  <option value="${index}" ${String(importState.mapping[field]) === String(index) ? "selected" : ""}>${escapeHTML(excelColumnName(index))} · ${escapeHTML(header || `第 ${index + 1} 列`)}</option>
                `).join("")}
              </select>
            </div>
          `).join("")}
        </div>
      </div>
      <div class="excel-preview">
        <div class="excel-preview-head">
          <strong>导入预览</strong>
          <span>显示前 ${Math.min(6, previewRows.length)} 行，共 ${dataRows.length} 行有效数据</span>
        </div>
        ${previewRows.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>姓名</th><th>学号</th><th>初始参考分</th><th>观察记录</th></tr>
              </thead>
              <tbody>
                ${previewRows.map((row) => `
                  <tr>
                    <td class="strong">${escapeHTML(row.name || "—")}</td>
                    <td>${escapeHTML(row.studentNo || "自动生成")}</td>
                    <td>${row.baseline === null ? "—" : row.baseline}</td>
                    <td>${escapeHTML(row.note || "—")}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : `<div class="excel-preview-empty">当前映射没有识别到有效学生行，请检查表头行和“姓名”列。</div>`}
      </div>
      <div class="excel-import-note">
        ${icon("info")}
        <span>同姓名且同学号的学生会自动跳过。学号为空时会按班级名单顺延生成，初始参考分和观察记录可以不导入。</span>
      </div>
    `;
  }

  function excelColumnName(index) {
    let number = index + 1;
    let result = "";
    while (number > 0) {
      const remainder = (number - 1) % 26;
      result = String.fromCharCode(65 + remainder) + result;
      number = Math.floor((number - 1) / 26);
    }
    return result;
  }

  function normalizeHeader(value) {
    return String(value ?? "")
      .trim()
      .toLowerCase()
      .replace(/[\s_*:：()（）\[\]【】/\\-]/g, "");
  }

  const ROSTER_HEADER_ALIASES = {
    name: ["姓名", "学生姓名", "学生", "名字", "name", "studentname"],
    studentNo: ["学号", "学生学号", "编号", "序号", "考号", "studentid", "studentno", "no"],
    baseline: ["初始分", "参考分", "基础分", "入学成绩", "中考成绩", "成绩", "分数", "score", "baseline"],
    note: ["观察记录", "教师观察", "备注", "说明", "情况", "note", "remark", "comment"],
  };

  function scoreHeaderMatch(header, field) {
    const normalized = normalizeHeader(header);
    if (!normalized) return 0;
    return ROSTER_HEADER_ALIASES[field].reduce((score, alias) => {
      const normalizedAlias = normalizeHeader(alias);
      if (normalized === normalizedAlias) return Math.max(score, 3);
      if (normalized.includes(normalizedAlias)) return Math.max(score, 2);
      return score;
    }, 0);
  }

  function matrixRowHasContent(row) {
    return Array.isArray(row) && row.some((cell) => String(cell ?? "").trim() !== "");
  }

  function detectRosterHeaderRow(matrix) {
    let bestIndex = 0;
    let bestScore = 0;
    matrix.slice(0, 12).forEach((row, index) => {
      if (!matrixRowHasContent(row)) return;
      const score = Object.keys(ROSTER_HEADER_ALIASES).reduce((total, field) => {
        return total + Math.max(...row.map((cell) => scoreHeaderMatch(cell, field)));
      }, 0);
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });
    return bestIndex;
  }

  function detectRosterMapping(headers) {
    const mapping = {};
    Object.keys(ROSTER_HEADER_ALIASES).forEach((field) => {
      let bestIndex = "";
      let bestScore = 0;
      headers.forEach((header, index) => {
        const score = scoreHeaderMatch(header, field);
        if (score > bestScore) {
          bestScore = score;
          bestIndex = index;
        }
      });
      mapping[field] = bestScore ? bestIndex : "";
    });
    if (mapping.name === "") mapping.name = headers.length ? 0 : "";
    if (mapping.studentNo === "" && headers.length > 1) mapping.studentNo = 1;
    if (mapping.baseline === "" && headers.length > 2) mapping.baseline = 2;
    if (mapping.note === "" && headers.length > 3) mapping.note = 3;
    return mapping;
  }

  function buildRosterHeaders(matrix, headerRowIndex) {
    const headerRow = matrix[headerRowIndex] || [];
    const width = Math.max(...matrix.slice(0, 30).map((row) => row.length), headerRow.length, 1);
    return Array.from({ length: width }, (_, index) => {
      const value = String(headerRow[index] ?? "").trim();
      return value || `第 ${index + 1} 列`;
    });
  }

  function getRosterMatrixDataRows() {
    if (!rosterImportState?.matrix) return [];
    return rosterImportState.matrix
      .slice(rosterImportState.headerRowIndex + 1)
      .filter(matrixRowHasContent);
  }

  function buildRosterRowsFromMatrix() {
    if (!rosterImportState) return [];
    const { mapping } = rosterImportState;
    return getRosterMatrixDataRows().map((row) => {
      const name = mapping.name === "" ? "" : String(row[Number(mapping.name)] ?? "").trim();
      const studentNo = mapping.studentNo === "" ? "" : String(row[Number(mapping.studentNo)] ?? "").trim();
      const rawBaseline = mapping.baseline === "" ? "" : String(row[Number(mapping.baseline)] ?? "").trim();
      const numericBaseline = Number(rawBaseline.replace(/[^\d.-]/g, ""));
      const note = mapping.note === "" ? "" : String(row[Number(mapping.note)] ?? "").trim();
      return {
        name,
        studentNo,
        baseline: rawBaseline && Number.isFinite(numericBaseline) ? clamp(numericBaseline, 0, 100) : null,
        note,
      };
    }).filter((row) => row.name);
  }

  function refreshRosterImportWorkspace() {
    const workspace = $("#rosterImportWorkspace");
    if (!workspace) return;
    workspace.innerHTML = renderRosterImportWorkspace();
    hydrateIcons(workspace);
  }

  function loadRosterSheet(sheetName, preferredHeaderRow = null) {
    if (!rosterImportState?.workbook) return;
    const sheet = rosterImportState.workbook.Sheets[sheetName];
    if (!sheet) return;
    const rawMatrix = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: "",
      raw: false,
      blankrows: false,
    });
    const matrix = rawMatrix.filter(matrixRowHasContent);
    const headerRowIndex = preferredHeaderRow === null
      ? detectRosterHeaderRow(matrix)
      : clamp(Number(preferredHeaderRow) - 1 || 0, 0, Math.max(0, matrix.length - 1));
    const headers = buildRosterHeaders(matrix, headerRowIndex);
    rosterImportState.sheetName = sheetName;
    rosterImportState.matrix = matrix;
    rosterImportState.headerRowIndex = headerRowIndex;
    rosterImportState.headers = headers;
    rosterImportState.mapping = detectRosterMapping(headers);
  }

  async function readRosterExcelFile(file) {
    if (!file) return;
    if (!window.XLSX) {
      showToast("Excel 解析组件未加载，请确认 vendor 文件夹完整。", "error");
      return;
    }
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      showToast("请选择 .xlsx、.xls 或 .csv 文件。", "error");
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      showToast("Excel 文件超过 12 MB，请精简后再导入。", "error");
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, {
        type: "array",
        cellDates: true,
        cellNF: true,
      });
      if (!workbook.SheetNames?.length) throw new Error("empty workbook");
      rosterImportState = {
        fileName: file.name,
        workbook,
        sheetNames: workbook.SheetNames,
        sheetName: workbook.SheetNames[0],
        matrix: [],
        headerRowIndex: 0,
        headers: [],
        mapping: {},
      };
      loadRosterSheet(rosterImportState.sheetName);
      refreshRosterImportWorkspace();
      showToast(`已读取 ${file.name}，共 ${buildRosterRowsFromMatrix().length} 行有效学生数据。`);
    } catch (error) {
      console.error(error);
      rosterImportState = null;
      refreshRosterImportWorkspace();
      showToast("Excel 读取失败，请确认文件没有加密或损坏。", "error");
    }
  }

  function importRoster() {
    if (rosterImportState?.matrix?.length) {
      importRosterRows(buildRosterRowsFromMatrix());
      return;
    }
    const text = $("#rosterImportText")?.value || "";
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const rows = [];
    lines.forEach((line, index) => {
      const parts = line.split(/[,\t，]/).map((part) => part.trim());
      if (!parts[0] || (index === 0 && /^(姓名|学生姓名|学生|名字)$/.test(parts[0]))) return;
      const baseline = Number(parts[2]);
      rows.push({
        name: parts[0],
        studentNo: parts[1] || "",
        baseline: Number.isFinite(baseline) && parts[2] ? clamp(baseline, 0, 100) : null,
        note: parts[3] || "",
      });
    });
    if (!rows.length) {
      showToast("请选择 Excel 文件，或粘贴有效的学生名单。", "error");
      return;
    }
    importRosterRows(rows);
  }

  function importRosterRows(rows) {
    if (!rows.length) {
      showToast("没有识别到带姓名的学生行，请检查列匹配。", "error");
      return;
    }
    let added = 0;
    let skipped = 0;
    let firstAddedId = "";
    let serial = state.students.length;
    rows.forEach((row) => {
      const name = String(row.name || "").trim();
      if (!name) return;
      serial += 1;
      let studentNo = String(row.studentNo || "").trim() || String(serial).padStart(2, "0");
      while (state.students.some((student) => student.studentNo === studentNo)) {
        if (String(row.studentNo || "").trim()) {
          skipped += 1;
          return;
        }
        serial += 1;
        studentNo = String(serial).padStart(2, "0");
      }
      const student = {
        id: uid("student"),
        name,
        studentNo,
        baseline: Number.isFinite(Number(row.baseline)) && row.baseline !== null ? clamp(Number(row.baseline), 0, 100) : null,
        note: String(row.note || "").trim(),
        createdAt: todayISO(),
        history: [],
        mistakes: [],
      };
      state.students.push(student);
      if (!firstAddedId) firstAddedId = student.id;
      added += 1;
    });
    if (!added) {
      showToast(skipped ? "没有新增学生，名单中的姓名和学号均已存在。" : "没有识别到可导入的学生行。", "error");
      return;
    }
    ui.profileStudentId = firstAddedId || state.students[0]?.id || "";
    ui.examStudentId = firstAddedId || state.students[0]?.id || "";
    ui.reportStudentId = firstAddedId || state.students[0]?.id || "";
    saveState();
    rosterImportState = null;
    closeModal();
    render();
    showToast(`已导入 ${added} 名学生${skipped ? `，跳过 ${skipped} 条重复记录` : ""}。`);
  }

  function openAIImportModal() {
    const roundItem = getRound();
    if (!roundItem) return;
    const selected = getStudent(ui.examStudentId);
    openModal(
      "导入 AI 命题结果",
      "粘贴模型返回的 JSON。可导入一名或多名学生，已存在的题组会被覆盖",
      `
        <div class="callout" style="margin-bottom:14px">
          ${icon("info")}
          <span>推荐使用“本轮命题 → AI 提示词”中给出的输出结构。系统会按 studentId 或 studentName 匹配学生，并把题目写入第 ${roundItem.index} 轮。</span>
        </div>
        <div class="field">
          <label for="aiImportText">AI 返回内容</label>
          <textarea id="aiImportText" style="min-height:280px" placeholder='{"studentId":"${selected?.id || "student_1"}","studentName":"${selected?.name || "学生"}","questions":[...]}'></textarea>
        </div>
      `,
      `
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" data-action="import-ai-result">${icon("upload")}解析并导入</button>
      `,
      true
    );
  }

  function extractJSON(text) {
    const cleaned = String(text || "").replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
    try {
      return JSON.parse(cleaned);
    } catch (firstError) {
      const candidates = [];
      const objectStart = cleaned.indexOf("{");
      const objectEnd = cleaned.lastIndexOf("}");
      const arrayStart = cleaned.indexOf("[");
      const arrayEnd = cleaned.lastIndexOf("]");
      if (objectStart >= 0 && objectEnd > objectStart) candidates.push(cleaned.slice(objectStart, objectEnd + 1));
      if (arrayStart >= 0 && arrayEnd > arrayStart) candidates.push(cleaned.slice(arrayStart, arrayEnd + 1));
      for (const candidate of candidates) {
        try {
          return JSON.parse(candidate);
        } catch (error) {
          // Try the next candidate.
        }
      }
      throw firstError;
    }
  }

  async function aiServerRequest(pathname, options = {}, timeoutMs = 200000) {
    if (window.location.protocol === "file:") {
      throw new Error("请通过 http://127.0.0.1:5173 打开应用后再使用在线出卷");
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${AI_SERVER_BASE}${pathname}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
        signal: controller.signal,
      });
      const text = await response.text();
      let payload = null;
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
      if (!response.ok) throw new Error(payload?.error || text || `HTTP ${response.status}`);
      return payload || {};
    } catch (error) {
      if (error.name === "AbortError") throw new Error("请求超时");
      if (error instanceof TypeError) throw new Error("无法连接本地 AI 服务");
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async function refreshAIStatus({ updateSettings = false } = {}) {
    try {
      const config = await aiServerRequest("/api/ai/config", { method: "GET" }, 4000);
      aiStatus = {
        serverOnline: true,
        configured: Boolean(config.configured),
        baseUrl: config.baseUrl || "https://api.openai.com/v1",
        model: config.model || "",
        protocol: config.protocol || "responses",
        hasApiKey: Boolean(config.hasApiKey),
      };
    } catch {
      aiStatus = {
        ...aiStatus,
        serverOnline: false,
        configured: false,
      };
    }
    if (updateSettings) syncAISettingsUI({ fillFields: true });
    return aiStatus;
  }

  function detectAIServicePreset() {
    const model = String(aiStatus.model || "");
    const baseUrl = String(aiStatus.baseUrl || "");
    if (model === "deepseek-flash" && /deepseek\.com/i.test(baseUrl)) return "deepseek_flash";
    if (model === "deepseek-v4-pro" && /deepseek\.com/i.test(baseUrl)) return "deepseek_pro";
    return "custom";
  }

  function applyAIServicePreset(service, { preserveValues = false } = {}) {
    const preset = AI_SERVICE_PRESETS[service] || AI_SERVICE_PRESETS.custom;
    const serviceSelect = $("#aiService");
    const modelSelect = $("#aiModel");
    const customField = $("#aiCustomModelField");
    const customModel = $("#aiCustomModel");
    const protocol = $("#aiProtocol");
    const baseUrl = $("#aiBaseUrl");
    if (serviceSelect) serviceSelect.value = service;
    if (!preserveValues && baseUrl) baseUrl.value = preset.baseUrl;
    if (!preserveValues && protocol) protocol.value = preset.protocol;
    if (service === "custom") {
      if (modelSelect) modelSelect.value = "__custom__";
      if (customField) customField.hidden = false;
      if (protocol) protocol.disabled = false;
      if (baseUrl) {
        baseUrl.readOnly = false;
        if (!preserveValues) baseUrl.value = preset.baseUrl;
      }
    } else {
      if (modelSelect) modelSelect.value = preset.model;
      if (customField) customField.hidden = true;
      if (protocol) {
        protocol.value = preset.protocol;
        protocol.disabled = true;
      }
      if (baseUrl) {
        baseUrl.value = preset.baseUrl;
        baseUrl.readOnly = true;
      }
    }
    return customModel;
  }

  function syncAISettingsUI({ fillFields = false } = {}) {
    const badge = $("#aiConfigStatus");
    if (badge) {
      badge.className = `status-badge ${aiStatus.configured ? "closed" : "open"}`;
      badge.textContent = aiStatus.configured ? "已配置" : (aiStatus.serverOnline ? "待配置" : "服务未启动");
    }
    if (fillFields) {
      const protocol = $("#aiProtocol");
      const model = $("#aiModel");
      const customModel = $("#aiCustomModel");
      const baseUrl = $("#aiBaseUrl");
      const apiKey = $("#aiApiKey");
      const service = aiStatus.model ? detectAIServicePreset() : "deepseek_flash";
      applyAIServicePreset(service, { preserveValues: true });
      if (model && service === "custom" && model) model.value = "__custom__";
      if (customModel) customModel.value = service === "custom" ? (aiStatus.model || "") : "";
      if (protocol) {
        protocol.value = service === "custom"
          ? (aiStatus.protocol || "chat")
          : AI_SERVICE_PRESETS[service].protocol;
      }
      if (baseUrl) {
        baseUrl.value = service === "custom"
          ? (aiStatus.baseUrl || AI_SERVICE_PRESETS.custom.baseUrl)
          : AI_SERVICE_PRESETS[service].baseUrl;
      }
      if (apiKey) apiKey.placeholder = aiStatus.hasApiKey ? "已保存，留空表示不修改" : "填写 API Key";
    }
    const statusBox = $("#aiServerStatus");
    if (statusBox) {
      statusBox.className = `callout ${aiStatus.serverOnline ? "" : "warn"}`;
      statusBox.innerHTML = `
        ${icon(aiStatus.serverOnline ? "check-circle" : "info")}
        <span>${aiStatus.serverOnline
          ? (aiStatus.configured ? `本地服务已连接，模型：${escapeHTML(aiStatus.model)}` : "本地服务已连接，请填写模型名称和 API Key")
          : "本地 AI 服务未启动，请运行 start-apos.ps1，并打开 http://127.0.0.1:5173"}</span>
      `;
      hydrateIcons(statusBox);
    }
  }

  function setAIConfigMessage(message, type = "success") {
    const target = $("#aiConfigMessage");
    if (!target) return;
    target.innerHTML = message ? `
      <div class="callout ${type === "error" ? "warn" : ""}" style="margin-top:12px">
        ${icon(type === "error" ? "alert-circle" : "check-circle")}
        <span>${escapeHTML(message)}</span>
      </div>
    ` : "";
    hydrateIcons(target);
  }

  async function saveAISettings() {
    const baseUrl = $("#aiBaseUrl")?.value.trim();
    const modelSelection = $("#aiModel")?.value || "";
    const model = modelSelection === "__custom__"
      ? ($("#aiCustomModel")?.value.trim() || "")
      : modelSelection.trim();
    const protocol = $("#aiProtocol")?.value || "responses";
    const apiKey = $("#aiApiKey")?.value.trim();
    setAIConfigMessage("正在保存连接配置…");
    try {
      await aiServerRequest("/api/ai/config", {
        method: "POST",
        body: JSON.stringify({ baseUrl, model, protocol, apiKey }),
      }, 10000);
      const apiKeyInput = $("#aiApiKey");
      if (apiKeyInput) apiKeyInput.value = "";
      await refreshAIStatus({ updateSettings: true });
      setAIConfigMessage("AI 连接配置已保存在本机。");
      showToast("AI 连接配置已保存。");
    } catch (error) {
      setAIConfigMessage(error.message, "error");
    }
  }

  async function testAIConnection() {
    setAIConfigMessage("正在调用模型测试连接…");
    try {
      const result = await aiServerRequest("/api/ai/test", {
        method: "POST",
        body: JSON.stringify({}),
      });
      extractJSON(result.text);
      setAIConfigMessage(`连接成功，模型：${result.model || aiStatus.model}`);
      showToast("AI 接口连接成功。");
    } catch (error) {
      setAIConfigMessage(`连接失败：${error.message}`, "error");
    }
  }

  function normalizeAIEntries(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.students)) return payload.students;
    if (payload?.student || Array.isArray(payload?.questions)) {
      return [payload.student ? { ...payload.student, questions: payload.questions } : payload];
    }
    return [payload];
  }

  function normalizeAIQuestionList(questions, prefix) {
    return (Array.isArray(questions) ? questions : []).map((question, questionIndex) => {
      const maxScore = clamp(numericValue(question.maxScore ?? question.scoreMax ?? question.score, 10), 1, 100);
      return {
        id: question.id || `${prefix}_q${questionIndex + 1}`,
        apos: normalizeStage(question.apos ?? question.stage ?? question.phase),
        knowledge: question.knowledge || question.knowledgePoint || "未标注知识点",
        level: clamp(numericValue(question.level ?? question.difficulty, 2), 1, 4),
        stem: question.stem || question.question || "",
        answer: question.answer || question.referenceAnswer || "待补充",
        rubric: question.rubric || question.scoring || "",
        maxScore,
        target: question.target || "阶段诊断",
        rationale: question.rationale || question.reason || "",
        earned: question.earned ?? null,
      };
    }).filter((question) => question.stem.trim());
  }

  function saveAIEntries(payload, roundItem, extra = {}) {
    const entries = normalizeAIEntries(payload);
    let imported = 0;
    const unmatched = [];
    entries.forEach((entry, entryIndex) => {
      if (!entry || typeof entry !== "object") return;
      const student = state.students.find((item) => item.id === entry.studentId)
        || state.students.find((item) => item.name === entry.studentName)
        || state.students.find((item) => item.name === entry.name);
      if (!student) {
        unmatched.push(entry.studentName || entry.studentId || `第 ${entryIndex + 1} 项`);
        return;
      }
      const questions = Array.isArray(entry.questions) ? entry.questions : [];
      const normalized = normalizeAIQuestionList(questions, `${roundItem.id}_${student.id}`);
      if (!normalized.length) return;
      roundItem.plans[student.id] = {
        studentId: student.id,
        generatedAt: new Date().toISOString(),
        source: "ai",
        scope: roundItem.scope || "",
        scopeSelections: [...(roundItem.scopeSelections || [])],
        model: extra.model || "",
        diagnosis: entry.diagnosis || "",
        questions: normalized,
      };
      imported += 1;
    });
    return { imported, unmatched };
  }

  function saveTierAIEntries(payload, tier, entries, roundItem, model = "") {
    const candidates = normalizeAIEntries(payload);
    const entry = candidates.find((item) => item?.tierId === tier.id)
      || candidates.find((item) => Array.isArray(item?.questions))
      || candidates[0];
    if (!entry) throw new Error("模型没有返回层级题组");
    const questions = normalizeAIQuestionList(entry.questions, `${roundItem.id}_${tier.id}`);
    if (!questions.length) throw new Error("模型返回的层级题目为空");
    const tierPlan = {
      id: tier.id,
      tierId: tier.id,
      tierName: tier.name,
      tierShort: tier.short,
      focus: tier.focus,
      generatedAt: new Date().toISOString(),
      source: "tier-ai",
      model,
      diagnosis: entry.diagnosis || "",
      studentIds: entries.map(({ student }) => student.id),
      questions,
    };
    roundItem.tierPlans = roundItem.tierPlans || {};
    roundItem.tierPlans[tier.id] = tierPlan;
    entries.forEach(({ student }) => {
      roundItem.plans[student.id] = {
        studentId: student.id,
        generatedAt: tierPlan.generatedAt,
        source: "tier-ai",
        scope: roundItem.scope || "",
        scopeSelections: [...(roundItem.scopeSelections || [])],
        model,
        tierId: tier.id,
        tierName: tier.name,
        tierShort: tier.short,
        diagnosis: tierPlan.diagnosis,
        questions: questions.map((question, index) => ({
          ...question,
          id: `${roundItem.id}_${student.id}_${tier.id}_q${index + 1}`,
          sharedQuestionId: question.id,
          tierId: tier.id,
          tierName: tier.name,
        })),
      };
    });
    return {
      tierPlan,
      studentCount: entries.length,
      questionCount: questions.length,
    };
  }

  async function openTieredPaperModal() {
    const roundItem = captureRoundSettings() || getRound();
    if (!roundItem) return;
    if (!state.students.length) {
      showToast("请先导入学生名单。", "error");
      return;
    }
    const status = await refreshAIStatus();
    const ready = status.serverOnline && status.configured;
    const groups = getTierGroups();
    const activeGroups = Object.entries(TIER_DEFINITIONS)
      .map(([tierId, tier]) => ({ tier, entries: groups[tierId] || [] }))
      .filter(({ entries }) => entries.length);
    const requestCount = activeGroups.length;
    openModal(
      "AI 分层出卷",
      "按成绩、APOS 阶段和最近发展区划分层级，每层共用一份题组",
      `
        <div class="callout">
          ${icon("info")}
          <span>全班 ${state.students.length} 名学生将分为 ${requestCount} 个层级组，只需 ${requestCount} 次模型请求。同一层级共用一份题组，不再逐人请求。</span>
        </div>
        <div class="tier-plan-list">
          ${activeGroups.map(({ tier, entries }) => {
            const profile = aggregateTierProfile(entries);
            return `
              <article class="tier-plan-item tier-${tier.id}">
                <div class="tier-plan-head">
                  <div>
                    <span class="tier-label">${escapeHTML(tier.short)}</span>
                    <strong>${escapeHTML(tier.name)}</strong>
                  </div>
                  <span>${entries.length} 人 · ${profile.scoreMin}～${profile.scoreMax} 分</span>
                </div>
                <p>${escapeHTML(tier.description)}</p>
                <div class="tier-plan-meta">
                  <span>重点：${escapeHTML(tier.focus)}</span>
                  <span>难度：${escapeHTML(tier.difficulty)}</span>
                </div>
                <div class="tier-stage-row">
                  ${STAGE_ORDER.map((stage) => `<span>${STAGES[stage].label} ${profile.stages[stage]}%</span>`).join("")}
                </div>
                <div class="tier-student-list">
                  ${entries.slice(0, 14).map(({ student }) => `<span>${escapeHTML(student.name)}</span>`).join("")}
                  ${entries.length > 14 ? `<span>另有 ${entries.length - 14} 人</span>` : ""}
                </div>
              </article>
            `;
          }).join("")}
        </div>
        <div class="callout warn" style="margin-top:14px">
          ${icon("book-open")}
          <span>分层依据：APOS 理论、SOLO 分类理论、学习进阶、最近发展区、分层教学、掌握学习和诊断性评价。班级成绩相近时，会按相对学习进展做支持性分组；这些层级不是固定能力标签。</span>
        </div>
        <div class="callout ${ready ? "" : "warn"}" style="margin-top:12px">
          ${icon(ready ? "check-circle" : "alert-circle")}
          <span>${ready ? `AI 服务已就绪，模型：${escapeHTML(status.model)}` : "AI 服务尚未配置，请先完成模型连接设置。"}</span>
        </div>
      `,
      ready
        ? `
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button" type="button" data-action="open-online-paper">${icon("users")}改为逐人出卷</button>
          <button class="button primary" type="button" data-action="online-generate-tiered">${icon("sparkles")}生成 ${requestCount} 份分层卷</button>
        `
        : `
          <button class="button" type="button" data-action="close-modal">关闭</button>
          <button class="button primary" type="button" data-action="open-settings">${icon("settings")}配置 AI 连接</button>
        `
    );
  }

  function showTieredGenerationResult(result) {
    const failures = result.failures || [];
    openModal(
      failures.length ? "分层出卷已完成，部分层级失败" : "AI 分层出卷完成",
      `成功生成 ${result.tierCount} 个层级卷，覆盖 ${result.studentCount} 名学生`,
      `
        <div class="report-metrics" style="margin-top:0">
          <div class="report-metric"><span>成功层级</span><strong>${result.tierCount}</strong></div>
          <div class="report-metric"><span>覆盖学生</span><strong>${result.studentCount}</strong></div>
          <div class="report-metric"><span>模型请求</span><strong>${result.requestCount}</strong></div>
          <div class="report-metric"><span>使用模型</span><strong style="font-family:inherit;font-size:13px">${escapeHTML(result.model || aiStatus.model || "未记录")}</strong></div>
        </div>
        ${failures.length ? `
          <div class="callout warn" style="margin-top:14px">
            ${icon("alert-circle")}
            <span>${failures.map((item) => escapeHTML(item)).join("<br>")}</span>
          </div>
        ` : ""}
      `,
      `<button class="button primary" type="button" data-action="close-modal">完成</button>`
    );
  }

  async function startTieredOnlineGeneration() {
    if (onlineGenerationRunning) return;
    const roundItem = captureRoundSettings() || getRound();
    if (!roundItem) return;
    const status = await refreshAIStatus();
    if (!status.serverOnline || !status.configured) {
      showToast("AI 服务尚未配置。", "error");
      return;
    }
    const groups = getTierGroups();
    const activeGroups = Object.entries(TIER_DEFINITIONS)
      .map(([tierId, tier]) => ({ tier, entries: groups[tierId] || [] }))
      .filter(({ entries }) => entries.length);
    if (!activeGroups.length) {
      showToast("没有可分层的学生。", "error");
      return;
    }

    onlineGenerationRunning = true;
    openModal(
      "AI 正在分层出卷",
      `准备生成 ${activeGroups.length} 份共享题组`,
      `<div id="onlineGenerationProgress"></div>`
    );

    let tierCount = 0;
    let studentCount = 0;
    let model = "";
    const failures = [];
    let consecutiveFailures = 0;
    for (let index = 0; index < activeGroups.length; index += 1) {
      const { tier, entries } = activeGroups[index];
      updateOnlineGenerationProgress(index, activeGroups.length, tier.name, `正在生成${tier.name}共享卷`);
      try {
        const response = await aiServerRequest("/api/ai/generate", {
          method: "POST",
          body: JSON.stringify({
            prompt: buildTierPrompt(tier, entries, roundItem),
            tierId: tier.id,
            studentIds: entries.map(({ student }) => student.id),
          }),
        });
        model = response.model || model;
        const saved = saveTierAIEntries(extractJSON(response.text), tier, entries, roundItem, response.model);
        tierCount += 1;
        studentCount += saved.studentCount;
        consecutiveFailures = 0;
      } catch (error) {
        failures.push(`${tier.name}：${error.message}`);
        consecutiveFailures += 1;
      }
      updateOnlineGenerationProgress(index + 1, activeGroups.length, tier.name, `已完成 ${index + 1} / ${activeGroups.length}`);
      if (consecutiveFailures >= 2 && index < activeGroups.length - 1) {
        for (let rest = index + 1; rest < activeGroups.length; rest += 1) {
          failures.push(`${activeGroups[rest].tier.name}：连续请求失败，已停止后续生成`);
        }
        break;
      }
    }

    onlineGenerationRunning = false;
    if (tierCount) saveState();
    closeModal();
    ui.view = "exams";
    ui.examTab = "paper";
    render();
    if (tierCount) showToast(`已生成 ${tierCount} 份分层卷，覆盖 ${studentCount} 名学生。`);
    showTieredGenerationResult({
      tierCount,
      studentCount,
      requestCount: activeGroups.length,
      failures,
      model,
    });
  }

  async function openOnlinePaperModal() {
    const roundItem = captureRoundSettings() || getRound();
    if (!roundItem) return;
    if (!state.students.length) {
      showToast("请先导入学生名单。", "error");
      return;
    }
    const selected = getStudent(ui.examStudentId) || state.students[0];
    const status = await refreshAIStatus();
    const ready = status.serverOnline && status.configured;
    openModal(
      "AI 在线出卷",
      "按当前教材范围和学生 APOS 画像直接调用模型生成题组",
      `
        <div class="online-paper-summary">
          <div><span>教材与章节</span><strong>${escapeHTML(roundItem.scope || "尚未选择范围")}</strong></div>
          <div><span>每题量</span><strong>${roundItem.questionCount || 8} 题 / 人</strong></div>
          <div><span>学生范围</span><strong>${status.serverOnline && status.configured ? `${state.students.length} 人可选` : "待连接"}</strong></div>
        </div>
        <div class="callout ${ready ? "" : "warn"}" style="margin-top:14px">
          ${icon(ready ? "check-circle" : "alert-circle")}
          <span>${ready
            ? `AI 服务已就绪，模型：${escapeHTML(status.model)}。全班生成会产生 ${state.students.length} 次模型请求。`
            : (status.serverOnline ? "本地 AI 服务已启动，但尚未配置模型或 API Key。" : "本地 AI 服务未启动，请先运行 start-apos.ps1，然后在设置中配置模型接口。")}</span>
        </div>
        ${window.location.protocol === "file:" ? `
          <div class="callout warn" style="margin-top:12px">
            ${icon("database")}
            <span>当前是文件模式。切换到 http://127.0.0.1:5173 使用在线出卷前，请先在设置中导出完整数据备份，再在新地址导入，避免两个地址的浏览器数据互不相通。</span>
          </div>
        ` : ""}
        <div class="callout" style="margin-top:12px">
          ${icon("info")}
          <span>当前选中的学生是 ${escapeHTML(selected.name)}。在线生成会直接覆盖该范围内已有的 AI 题组，但不会影响历史成绩。</span>
        </div>
      `,
      ready
        ? `
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button" type="button" data-action="online-generate-current">${icon("sparkles")}只生成${escapeHTML(selected.name)}</button>
          <button class="button primary" type="button" data-action="online-generate-all">${icon("sparkles")}生成全班 ${state.students.length} 人</button>
        `
        : `
          <button class="button" type="button" data-action="close-modal">关闭</button>
          <button class="button primary" type="button" data-action="open-settings">${icon("settings")}配置 AI 连接</button>
        `
    );
  }

  function updateOnlineGenerationProgress(index, total, studentName, statusText) {
    const target = $("#onlineGenerationProgress");
    if (!target) return;
    const percent = total ? Math.round((index / total) * 100) : 0;
    target.innerHTML = `
      <div class="online-generation-head">
        <span class="online-generation-pulse"></span>
        <div>
          <strong>${escapeHTML(statusText)}</strong>
          <span>${escapeHTML(studentName || "")}</span>
        </div>
        <b>${index} / ${total}</b>
      </div>
      <div class="online-generation-track"><i style="width:${percent}%"></i></div>
      <p>正在依据教材范围、APOS 画像和评分要求生成结构化题组，请保持页面开启。</p>
    `;
  }

  function showOnlineGenerationResult(result) {
    const failures = result.failures || [];
    openModal(
      failures.length ? "AI 出卷已完成，部分学生失败" : "AI 在线出卷完成",
      `成功生成 ${result.imported} 名学生${failures.length ? `，失败 ${failures.length} 名` : ""}`,
      `
        <div class="report-metrics" style="margin-top:0">
          <div class="report-metric"><span>成功学生</span><strong>${result.imported}</strong></div>
          <div class="report-metric"><span>失败学生</span><strong>${failures.length}</strong></div>
          <div class="report-metric"><span>使用模型</span><strong style="font-family:inherit;font-size:13px">${escapeHTML(result.model || aiStatus.model || "未记录")}</strong></div>
        </div>
        ${failures.length ? `
          <div class="callout warn" style="margin-top:14px">
            ${icon("alert-circle")}
            <span>${failures.slice(0, 6).map((item) => escapeHTML(item)).join("<br>")}${failures.length > 6 ? "<br>其余错误已省略。" : ""}</span>
          </div>
        ` : ""}
      `,
      `<button class="button primary" type="button" data-action="close-modal">完成</button>`
    );
  }

  async function startOnlineGeneration(scope = "current") {
    if (onlineGenerationRunning) return;
    const roundItem = captureRoundSettings() || getRound();
    if (!roundItem) return;
    const status = await refreshAIStatus();
    if (!status.serverOnline || !status.configured) {
      showToast("AI 服务尚未配置。", "error");
      return;
    }
    const selected = getStudent(ui.examStudentId) || state.students[0];
    const students = scope === "all" ? [...state.students] : (selected ? [selected] : []);
    if (!students.length) {
      showToast("没有可生成题组的学生。", "error");
      return;
    }

    onlineGenerationRunning = true;
    openModal(
      "AI 正在在线出卷",
      `准备为 ${students.length} 名学生生成个性化题组`,
      `<div id="onlineGenerationProgress"></div>`
    );
    updateOnlineGenerationProgress(0, students.length, students[0].name, "正在准备命题上下文");

    let imported = 0;
    let model = "";
    const failures = [];
    let consecutiveFailures = 0;
    for (let index = 0; index < students.length; index += 1) {
      const student = students[index];
      updateOnlineGenerationProgress(index, students.length, student.name, `正在生成 ${student.name} 的题组`);
      try {
        const response = await aiServerRequest("/api/ai/generate", {
          method: "POST",
          body: JSON.stringify({ prompt: buildPrompt(student, roundItem), studentId: student.id }),
        });
        model = response.model || model;
        const payload = extractJSON(response.text);
        const saved = saveAIEntries(payload, roundItem, { model: response.model });
        imported += saved.imported;
        if (!saved.imported) throw new Error(saved.unmatched.length ? `未匹配学生：${saved.unmatched.join("、")}` : "模型返回的题目为空");
        consecutiveFailures = 0;
      } catch (error) {
        failures.push(`${student.name}：${error.message}`);
        consecutiveFailures += 1;
      }
      updateOnlineGenerationProgress(index + 1, students.length, student.name, `已完成 ${index + 1} / ${students.length}`);
      if (consecutiveFailures >= 3 && index < students.length - 1) {
        for (let rest = index + 1; rest < students.length; rest += 1) {
          failures.push(`${students[rest].name}：连续请求失败，已停止后续生成`);
        }
        break;
      }
    }

    onlineGenerationRunning = false;
    if (imported) saveState();
    closeModal();
    ui.view = "exams";
    ui.examTab = "paper";
    render();
    if (imported) showToast(`AI 在线出卷完成，成功生成 ${imported} 名学生。`);
    showOnlineGenerationResult({ imported, failures, model });
  }

  function numericValue(value, fallback) {
    const parsed = parseFloat(String(value ?? "").replace(/[^\d.-]/g, ""));
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function importAIResult() {
    const text = $("#aiImportText")?.value.trim();
    const roundItem = getRound();
    if (!text || !roundItem) {
      showToast("请先粘贴 AI 返回的 JSON。", "error");
      return;
    }
    let payload;
    try {
      payload = extractJSON(text);
    } catch (error) {
      showToast("JSON 解析失败，请检查是否包含多余说明文字。", "error");
      return;
    }
    let entries = [];
    if (Array.isArray(payload)) entries = payload;
    else if (Array.isArray(payload.students)) entries = payload.students;
    else if (payload.student || Array.isArray(payload.questions)) entries = [payload.student ? { ...payload.student, questions: payload.questions } : payload];
    else entries = [payload];

    let imported = 0;
    const unmatched = [];
    entries.forEach((entry, entryIndex) => {
      if (!entry || typeof entry !== "object") return;
      const student = state.students.find((item) => item.id === entry.studentId)
        || state.students.find((item) => item.name === entry.studentName)
        || state.students.find((item) => item.name === entry.name);
      if (!student) {
        unmatched.push(entry.studentName || entry.studentId || `第 ${entryIndex + 1} 项`);
        return;
      }
      const questions = Array.isArray(entry.questions) ? entry.questions : [];
      const normalized = questions.map((question, questionIndex) => {
        const maxScore = clamp(numericValue(question.maxScore ?? question.scoreMax ?? question.score, 10), 1, 100);
        return {
          id: question.id || `${roundItem.id}_${student.id}_q${questionIndex + 1}`,
          apos: normalizeStage(question.apos ?? question.stage ?? question.phase),
          knowledge: question.knowledge || question.knowledgePoint || "未标注知识点",
          level: clamp(numericValue(question.level ?? question.difficulty, 2), 1, 4),
          stem: question.stem || question.question || "",
          answer: question.answer || question.referenceAnswer || "待补充",
          rubric: question.rubric || question.scoring || "",
          maxScore,
          target: question.target || "阶段诊断",
          rationale: question.rationale || question.reason || "",
          earned: question.earned ?? null,
        };
      }).filter((question) => question.stem.trim());
      if (!normalized.length) return;
      roundItem.plans[student.id] = {
        studentId: student.id,
        generatedAt: new Date().toISOString(),
        source: "ai",
        scope: roundItem.scope || "",
        scopeSelections: [...(roundItem.scopeSelections || [])],
        diagnosis: entry.diagnosis || "",
        questions: normalized,
      };
      imported += 1;
    });

    if (!imported) {
      showToast(unmatched.length ? `未匹配到学生：${unmatched.slice(0, 3).join("、")}` : "未识别到有效题目。", "error");
      return;
    }
    saveState();
    closeModal();
    ui.view = "exams";
    ui.examTab = "paper";
    render();
    showToast(`已导入 ${imported} 名学生的 AI 题组${unmatched.length ? `，${unmatched.length} 项未匹配` : ""}。`);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      return copied;
    }
  }

  async function copyCurrentPrompt(studentId) {
    const student = getStudent(studentId);
    const roundItem = captureRoundSettings() || getRound();
    if (!student || !roundItem) return;
    saveState();
    const copied = await copyText(buildPrompt(student, roundItem));
    showToast(copied ? `${student.name}的 AI 提示词已复制。` : "复制失败，请选中文本手动复制。", copied ? "success" : "error");
  }

  async function copyAllPrompts() {
    const roundItem = captureRoundSettings() || getRound();
    if (!roundItem) return;
    saveState();
    const copied = await copyText(buildAllPrompts(roundItem));
    showToast(copied ? `已复制 ${state.students.length} 名学生的提示词。` : "复制失败，请检查浏览器权限。", copied ? "success" : "error");
  }

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadText(filename, text, mime = "text/plain;charset=utf-8") {
    downloadBlob(filename, new Blob([text], { type: mime }));
  }

  function exportBackup() {
    const stamp = todayISO().replaceAll("-", "");
    downloadText(
      `APOS_${state.meta.className}_${stamp}.json`,
      JSON.stringify(state, null, 2),
      "application/json;charset=utf-8"
    );
    showToast("完整数据备份已导出。");
  }

  function importBackup() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!Array.isArray(parsed.students) || !Array.isArray(parsed.rounds)) throw new Error("invalid");
        state = migrateState(parsed);
        ui = {
          view: "dashboard",
          examStudentId: state.students[0]?.id || "",
          examTab: "paper",
          profileStudentId: state.students[0]?.id || "",
          profileTab: "overview",
          reportStudentId: state.students[0]?.id || "",
        };
        saveState();
        closeModal();
        render();
        showToast("数据备份已导入。");
      } catch (error) {
        showToast("备份文件无法识别，请选择由本工作台导出的 JSON。", "error");
      }
    });
    input.click();
  }

  function reportToMarkdown(report) {
    const lines = [
      `# ${report.title}`,
      "",
      `- 学校：${state.meta.schoolName}`,
      `- 班级：${state.meta.className}`,
      `- 学期：${state.meta.term}`,
      `- 学生：${report.student.name}（${report.student.studentNo}）`,
      `- 生成日期：${report.generatedAt}`,
      "",
      "## 学习概况",
      "",
      report.summary,
      "",
      `- 最近成绩：${report.latestScore}`,
      `- 历史均分：${report.stats.average}`,
      `- 首末变化：${report.growth >= 0 ? "+" : ""}${report.growth}`,
      `- 最弱阶段：${STAGES[report.stats.weakestStage].label}（${STAGES[report.stats.weakestStage].en}）`,
      "",
      "## APOS 理解进程",
      "",
      "| 阶段 | 首次 | 最近 | 变化 |",
      "| --- | ---: | ---: | ---: |",
      ...report.stagePath.map((row) => `| ${STAGES[row.stage].label} | ${row.first} | ${row.latest} | ${row.change >= 0 ? "+" : ""}${row.change} |`),
      "",
      "## 稳定优势",
      "",
      ...(report.strengths.length ? report.strengths.map(([name, value]) => `- ${name}：${value}%`) : ["- 暂未形成稳定优势项。"]),
      "",
      "## 优先突破",
      "",
      ...(report.weaknesses.length ? report.weaknesses.map(([name, value]) => `- ${name}：${value}%`) : ["- 暂无足够数据。"]),
      "",
      "## 下一阶段行动建议",
      "",
      ...report.recommendations.map((item, index) => `${index + 1}. **${item.title}**：${item.body}`),
      "",
    ];
    if (report.student.note) lines.push("## 教师观察", "", report.student.note, "");
    lines.push(
      "## 评价说明",
      "",
      "APOS 阶段值为该阶段题目的得分率，用于描述当前表现证据，不应单独作为能力判定。结合课堂观察、作业过程与学生自述综合解释。",
      "",
      `物理教师：${state.meta.teacherName}`
    );
    return lines.join("\n");
  }

  function exportCurrentReport() {
    const student = getStudent(ui.reportStudentId);
    const stats = getStudentStats(student);
    if (!student || !stats.history.length) {
      showToast("当前学生还没有可导出的成绩记录。", "error");
      return;
    }
    const report = buildReport(student, stats);
    downloadText(
      `${student.name}_高二物理学习报告_${todayISO()}.md`,
      reportToMarkdown(report),
      "text/markdown;charset=utf-8"
    );
    showToast("当前学生报告已导出。");
  }

  function exportAllReports() {
    const students = state.students.filter((student) => getStudentStats(student).history.length);
    if (!students.length) {
      showToast("还没有包含成绩记录的学生报告。", "error");
      return;
    }
    const content = students.map((student) => {
      const stats = getStudentStats(student);
      return reportToMarkdown(buildReport(student, stats));
    }).join("\n\n---\n\n");
    downloadText(
      `${state.meta.className}_APOS学习报告合集_${todayISO()}.md`,
      content,
      "text/markdown;charset=utf-8"
    );
    showToast(`已导出 ${students.length} 名学生的学习报告。`);
  }

  function updateGradingCard(studentId) {
    const roundItem = getRound();
    const plan = roundItem?.plans?.[studentId];
    if (!plan) return;
    const current = sum(plan.questions.map((question) => Number(question.earned) || 0));
    const scoredCount = plan.questions.filter((question) => question.earned !== null && question.earned !== undefined && question.earned !== "").length;
    const totalNode = $(`[data-student-total="${studentId}"]`);
    const progressNode = $(`[data-progress-label="${studentId}"]`);
    const barNode = $(`[data-progress-bar="${studentId}"]`);
    if (totalNode) totalNode.textContent = String(round(current, 1));
    if (progressNode) progressNode.textContent = `${scoredCount}/${plan.questions.length} 已评分`;
    if (barNode) barNode.style.width = `${Math.round((scoredCount / plan.questions.length) * 100)}%`;
  }

  function navigate(view) {
    if (!VIEW_META[view]) return;
    ui.view = view;
    render();
    $("#appMain")?.focus({ preventScroll: true });
  }

  let scoreSaveTimer = null;

  document.addEventListener("click", (event) => {
    if (event.target.matches("[data-modal-backdrop]")) {
      closeModal();
      return;
    }

    const profileLink = event.target.closest("[data-go-profile]");
    if (profileLink) {
      ui.profileStudentId = profileLink.dataset.studentId;
      ui.profileTab = "overview";
      ui.view = "profiles";
      render();
      return;
    }

    const viewTarget = event.target.closest("[data-view]");
    if (viewTarget) {
      navigate(viewTarget.dataset.view);
      return;
    }

    const actionTarget = event.target.closest("[data-action]");
    if (!actionTarget) return;
    const action = actionTarget.dataset.action;

    switch (action) {
      case "toggle-menu":
        document.body.classList.toggle("menu-open");
        break;
      case "close-modal":
        closeModal();
        break;
      case "open-settings":
        openSettingsModal();
        break;
      case "open-class-manager":
        openClassManagerModal();
        break;
      case "open-create-class":
        openCreateClassModal();
        break;
      case "save-new-class":
        createClassFromModal();
        break;
      case "switch-class":
        switchClass(actionTarget.dataset.classId);
        break;
      case "open-scope-picker":
        openScopePickerModal();
        break;
      case "reload-question-bank":
        questionBankState.loaded = false;
        loadQuestionBank();
        break;
      case "open-bank-import":
        openBankImportModal();
        break;
      case "open-bank-manual":
        openBankManualModal();
        break;
      case "save-bank-manual":
        saveBankManualQuestion();
        break;
      case "pick-bank-document": {
        const fileInput = $("#bankDocumentFile");
        if (fileInput) {
          fileInput.value = "";
          fileInput.click();
        }
        break;
      }
      case "import-bank-documents":
        importBankDocuments();
        break;
      case "open-bank-generate":
        openBankGenerateModal();
        break;
      case "generate-bank-paper":
        generateBankPaper();
        break;
      case "clear-bank-filters":
        questionBankState.filters = { bookId: "", chapterId: "", section: "", difficulty: "", apos: "", search: "" };
        render();
        break;
      case "delete-bank-question":
        deleteBankQuestion(actionTarget.dataset.questionId);
        break;
      case "clear-scope-picker":
        scopePickerSelection = new Set();
        syncScopePickerState();
        break;
      case "apply-scope-picker":
        applyScopePicker();
        break;
      case "save-settings":
        saveSettings();
        break;
      case "export-backup":
        exportBackup();
        break;
      case "import-backup":
        importBackup();
        break;
      case "reset-demo":
        resetDemo();
        break;
      case "clear-data":
        clearData();
        break;
      case "open-add-student":
        openAddStudentModal();
        break;
      case "open-clear-all-students":
        openClearAllStudentsModal();
        break;
      case "confirm-clear-all-students":
        clearAllStudents();
        break;
      case "save-student":
        addStudentFromModal();
        break;
      case "open-roster-import":
        openRosterImportModal();
        break;
      case "pick-roster-file": {
        const fileInput = $("#rosterExcelFile");
        if (fileInput) {
          fileInput.value = "";
          fileInput.click();
        }
        break;
      }
      case "import-roster":
        importRoster();
        break;
      case "delete-import-student":
        deleteStudentProfile(actionTarget.dataset.studentId);
        break;
      case "select-exam-student":
        ui.examStudentId = actionTarget.dataset.studentId;
        ui.examTab = "paper";
        render();
        break;
      case "exam-tab":
        ui.examTab = actionTarget.dataset.tab || "paper";
        render();
        break;
      case "save-round-settings":
        saveRoundSettings();
        break;
      case "generate-demo":
        generateDemoRound();
        break;
      case "open-mistake-review":
        openMistakeReviewModal();
        break;
      case "generate-mistake-review":
        generateMistakeReviewPaper();
        break;
      case "go-exam-prompts":
        closeModal();
        ui.view = "exams";
        ui.examTab = "prompts";
        render();
        break;
      case "copy-all-prompts":
        copyAllPrompts();
        break;
      case "copy-current-prompt":
        copyCurrentPrompt(actionTarget.dataset.studentId || ui.examStudentId);
        break;
      case "open-ai-import":
        openAIImportModal();
        break;
      case "open-paper-pdf":
        openPaperPdfModal();
        break;
      case "generate-paper-pdf":
        downloadPaperPDF();
        break;
      case "open-online-paper":
        openOnlinePaperModal();
        break;
      case "open-tiered-paper":
        openTieredPaperModal();
        break;
      case "online-generate-current":
        startOnlineGeneration("current");
        break;
      case "online-generate-all":
        startOnlineGeneration("all");
        break;
      case "online-generate-tiered":
        startTieredOnlineGeneration();
        break;
      case "import-ai-result":
        importAIResult();
        break;
      case "save-ai-config":
        saveAISettings();
        break;
      case "test-ai-connection":
        testAIConnection();
        break;
      case "fill-full-marks":
        fillFullMarks();
        break;
      case "save-results":
        saveResults();
        break;
      case "select-profile":
        ui.profileStudentId = actionTarget.dataset.studentId;
        render();
        break;
      case "profile-tab":
        ui.profileTab = actionTarget.dataset.tab || "overview";
        render();
        break;
      case "save-student-note":
        saveStudentNote(actionTarget.dataset.studentId);
        break;
      case "go-report":
        ui.reportStudentId = actionTarget.dataset.studentId;
        ui.view = "reports";
        render();
        break;
      case "print-report":
        window.print();
        break;
      case "export-report":
        exportCurrentReport();
        break;
      case "export-all-reports":
        exportAllReports();
        break;
      default:
        break;
    }
  });

  document.addEventListener("input", (event) => {
    const clearConfirmInput = event.target.closest("[data-clear-all-confirm-input]");
    if (clearConfirmInput) {
      const confirmButton = $("[data-clear-all-confirm]");
      if (confirmButton) confirmButton.disabled = clearConfirmInput.value.trim() !== "删除全部";
      return;
    }

    const bankSearch = event.target.closest('[data-bank-filter="search"]');
    if (bankSearch) {
      questionBankState.filters.search = bankSearch.value;
      refreshBankTable();
      return;
    }

    const scoreInput = event.target.closest("[data-score-student]");
    if (scoreInput) {
      const studentId = scoreInput.dataset.scoreStudent;
      const questionId = scoreInput.dataset.scoreQuestion;
      const roundItem = getRound();
      const question = roundItem?.plans?.[studentId]?.questions?.find((item) => item.id === questionId);
      if (!question) return;
      if (scoreInput.value === "") {
        question.earned = null;
      } else {
        const max = Number(question.maxScore) || 10;
        const value = clamp(Number(scoreInput.value) || 0, 0, max);
        question.earned = value;
        if (Number(scoreInput.value) > max) scoreInput.value = String(max);
        if (Number(scoreInput.value) < 0) scoreInput.value = "0";
      }
      updateGradingCard(studentId);
      clearTimeout(scoreSaveTimer);
      scoreSaveTimer = setTimeout(saveState, 300);
      return;
    }

    const search = event.target.closest("[data-profile-search]");
    if (search) {
      const query = search.value.trim().toLowerCase();
      $$("[data-search-row]").forEach((row) => {
        row.hidden = query && !row.dataset.searchRow.includes(query);
      });
    }
  });

  document.addEventListener("change", async (event) => {
    const classSwitcher = event.target.closest("[data-class-switcher]");
    if (classSwitcher) {
      switchClass(classSwitcher.value);
      return;
    }

    const reportSelect = event.target.closest("[data-report-select]");
    if (reportSelect) {
      ui.reportStudentId = reportSelect.value;
      render();
      return;
    }

    const aiService = event.target.closest("#aiService");
    if (aiService) {
      applyAIServicePreset(aiService.value);
      return;
    }

    const aiModel = event.target.closest("#aiModel");
    if (aiModel) {
      if (aiModel.value === "__custom__") {
        applyAIServicePreset("custom", { preserveValues: true });
      } else if (aiModel.value === "deepseek-flash") {
        applyAIServicePreset("deepseek_flash");
      } else if (aiModel.value === "deepseek-v4-pro") {
        applyAIServicePreset("deepseek_pro");
      }
      return;
    }

    const bankDocumentFile = event.target.closest("[data-bank-document-file]");
    if (bankDocumentFile) {
      const file = bankDocumentFile.files?.[0];
      if (file) await readBankDocumentFile(file);
      return;
    }

    const bankManualBook = event.target.closest("[data-bank-manual-book]");
    if (bankManualBook && bankManualState) {
      bankManualState.bookId = bankManualBook.value;
      const book = curriculumBook(bankManualState.bookId);
      bankManualState.chapterId = book.chapters[0].id;
      bankManualState.section = book.chapters[0].sections[0];
      refreshBankManualWorkspace();
      return;
    }

    const bankManualChapter = event.target.closest("[data-bank-manual-chapter]");
    if (bankManualChapter && bankManualState) {
      bankManualState.chapterId = bankManualChapter.value;
      const chapter = curriculumChapter(bankManualState.bookId, bankManualState.chapterId);
      bankManualState.section = chapter?.sections[0] || "";
      refreshBankManualWorkspace();
      return;
    }

    const bankManualSection = event.target.closest("[data-bank-manual-section]");
    if (bankManualSection && bankManualState) {
      bankManualState.section = bankManualSection.value;
      return;
    }

    const bankManualDifficulty = event.target.closest("[data-bank-manual-difficulty]");
    if (bankManualDifficulty && bankManualState) {
      bankManualState.difficulty = Number(bankManualDifficulty.value) || 2;
      return;
    }

    const bankManualApos = event.target.closest("[data-bank-manual-apos]");
    if (bankManualApos && bankManualState) {
      bankManualState.apos = bankManualApos.value;
      return;
    }

    const bankImportBook = event.target.closest("[data-bank-import-book]");
    if (bankImportBook && bankImportState) {
      bankImportState.bookId = bankImportBook.value;
      const book = curriculumBook(bankImportState.bookId);
      bankImportState.chapterId = book.chapters[0].id;
      bankImportState.section = book.chapters[0].sections[0];
      refreshBankImportWorkspace();
      return;
    }

    const bankImportChapter = event.target.closest("[data-bank-import-chapter]");
    if (bankImportChapter && bankImportState) {
      bankImportState.chapterId = bankImportChapter.value;
      const chapter = curriculumChapter(bankImportState.bookId, bankImportState.chapterId);
      bankImportState.section = chapter?.sections[0] || "";
      refreshBankImportWorkspace();
      return;
    }

    const bankImportSection = event.target.closest("[data-bank-import-section]");
    if (bankImportSection && bankImportState) {
      bankImportState.section = bankImportSection.value;
      return;
    }

    const bankImportDifficulty = event.target.closest("[data-bank-import-difficulty]");
    if (bankImportDifficulty && bankImportState) {
      bankImportState.difficulty = Number(bankImportDifficulty.value) || 2;
      return;
    }

    const bankImportApos = event.target.closest("[data-bank-import-apos]");
    if (bankImportApos && bankImportState) {
      bankImportState.apos = bankImportApos.value;
      return;
    }

    const bankFilter = event.target.closest("[data-bank-filter]");
    if (bankFilter && bankFilter.tagName === "SELECT") {
      const field = bankFilter.dataset.bankFilter;
      questionBankState.filters[field] = bankFilter.value;
      if (field === "bookId") {
        questionBankState.filters.chapterId = "";
        questionBankState.filters.section = "";
      } else if (field === "chapterId") {
        questionBankState.filters.section = "";
      }
      render();
      return;
    }

    const roundField = event.target.closest("[data-round-field]");
    if (roundField) {
      captureRoundSettings();
      saveState();
      return;
    }

    const scopeBook = event.target.closest("[data-scope-book]");
    if (scopeBook) {
      toggleScopeKeys(getBookScopeKeys(scopeBook.dataset.scopeBook), scopeBook.checked);
      return;
    }

    const scopeChapter = event.target.closest("[data-scope-chapter]");
    if (scopeChapter) {
      const [bookId, chapterId] = scopeChapter.dataset.scopeChapter.split("||");
      toggleScopeKeys(getChapterScopeKeys(bookId, chapterId), scopeChapter.checked);
      return;
    }

    const scopeSection = event.target.closest("[data-scope-section]");
    if (scopeSection) {
      toggleScopeKeys([scopeSection.dataset.scopeSection], scopeSection.checked);
      return;
    }

    const rosterFile = event.target.closest("[data-roster-file]");
    if (rosterFile) {
      const file = rosterFile.files?.[0];
      if (file) await readRosterExcelFile(file);
      return;
    }

    if (!rosterImportState) return;
    const sheetSelect = event.target.closest("[data-roster-sheet]");
    if (sheetSelect) {
      loadRosterSheet(sheetSelect.value);
      refreshRosterImportWorkspace();
      return;
    }

    const headerRowInput = event.target.closest("[data-roster-header-row]");
    if (headerRowInput) {
      loadRosterSheet(rosterImportState.sheetName, Number(headerRowInput.value));
      refreshRosterImportWorkspace();
      return;
    }

    const mappingSelect = event.target.closest("[data-roster-map]");
    if (mappingSelect) {
      const field = mappingSelect.dataset.rosterMap;
      rosterImportState.mapping[field] = mappingSelect.value === "" ? "" : Number(mappingSelect.value);
      refreshRosterImportWorkspace();
    }
  });

  document.addEventListener("dragover", (event) => {
    const dropzone = event.target.closest("[data-excel-dropzone],[data-bank-doc-dropzone]");
    if (!dropzone) return;
    event.preventDefault();
    dropzone.classList.add("dragover");
  });

  document.addEventListener("dragleave", (event) => {
    const dropzone = event.target.closest("[data-excel-dropzone],[data-bank-doc-dropzone]");
    if (dropzone) dropzone.classList.remove("dragover");
  });

  document.addEventListener("drop", async (event) => {
    const dropzone = event.target.closest("[data-excel-dropzone],[data-bank-doc-dropzone]");
    if (!dropzone) return;
    event.preventDefault();
    dropzone.classList.remove("dragover");
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    if (dropzone.matches("[data-bank-doc-dropzone]")) await readBankDocumentFile(file);
    else await readRosterExcelFile(file);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if ($("#modalRoot")?.children.length) closeModal();
      document.body.classList.remove("menu-open");
    }
    if ((event.key === "Enter" || event.key === " ") && event.target.matches("[data-go-profile]")) {
      event.preventDefault();
      event.target.click();
    }
    if ((event.key === "Enter" || event.key === " ") && event.target.matches("[data-excel-dropzone]")) {
      event.preventDefault();
      event.target.click();
    }
    if ((event.key === "Enter" || event.key === " ") && event.target.matches("[data-bank-doc-dropzone]")) {
      event.preventDefault();
      event.target.click();
    }
  });

  hydrateIcons(document);
  render();
  restoreStateFromServer();
})();

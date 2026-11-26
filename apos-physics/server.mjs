import http from "node:http";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = process.env.APOS_CONFIG_PATH || path.join(ROOT, ".ai-config.json");
const CONFIG_BACKUP_PATH = process.env.APOS_CONFIG_BACKUP_PATH || path.join(ROOT, ".ai-config.backup.json");
const DATA_PATH = process.env.APOS_DATA_PATH || path.join(ROOT, ".apos-data.json");
const DATA_BACKUP_PATH = `${DATA_PATH}.backup`;
const QUESTION_BANK_DIR = process.env.APOS_BANK_DIR || path.join(ROOT, "question-bank");
const QUESTION_BANK_FILE = path.join(QUESTION_BANK_DIR, "questions.json");
const EDGE_CANDIDATES = [
  process.env.EDGE_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean);
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT) || 5173;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xls": "application/vnd.ms-excel",
  ".csv": "text/csv; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

function sendJSON(response, status, data) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(JSON.stringify(data));
}

async function readBody(request, limit = 2 * 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new Error("请求内容过大");
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function readConfig() {
  let fileConfig = {};
  try {
    fileConfig = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  } catch (error) {
    try {
      fileConfig = JSON.parse(await fs.readFile(CONFIG_BACKUP_PATH, "utf8"));
      console.warn("AI 配置主文件不可用，已从备份恢复。");
    } catch (backupError) {
      if (error.code !== "ENOENT") console.warn("读取 AI 配置失败：", error.message);
    }
  }
  return {
    baseUrl: process.env.AI_BASE_URL || fileConfig.baseUrl || "https://api.openai.com/v1",
    model: process.env.AI_MODEL || fileConfig.model || "",
    protocol: process.env.AI_PROTOCOL || fileConfig.protocol || "responses",
    apiKey: process.env.AI_API_KEY || fileConfig.apiKey || "",
  };
}

function publicConfig(config) {
  return {
    baseUrl: config.baseUrl,
    model: config.model,
    protocol: config.protocol,
    hasApiKey: Boolean(config.apiKey),
    configured: Boolean(config.model && config.apiKey),
  };
}

async function saveConfig(input) {
  const current = await readConfig();
  const protocol = input.protocol === "chat" ? "chat" : "responses";
  const baseUrl = String(input.baseUrl || current.baseUrl).trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(baseUrl)) throw new Error("API 地址必须以 http:// 或 https:// 开头");
  const model = String(input.model || current.model).trim();
  if (!model) throw new Error("请填写模型名称");
  const apiKey = String(input.apiKey || "").trim() || current.apiKey;
  if (!apiKey) throw new Error("请填写 API Key");
  const next = { baseUrl, model, protocol, apiKey };
  try {
    const existing = await fs.readFile(CONFIG_PATH, "utf8");
    JSON.parse(existing);
    await fs.writeFile(CONFIG_BACKUP_PATH, existing, "utf8");
  } catch {
    // No valid previous configuration to back up.
  }
  await fs.writeFile(CONFIG_PATH, JSON.stringify(next, null, 2), "utf8");
  await fs.writeFile(CONFIG_BACKUP_PATH, JSON.stringify(next, null, 2), "utf8");
  return next;
}

async function readStoredState() {
  for (const filePath of [DATA_PATH, DATA_BACKUP_PATH]) {
    try {
      const parsed = JSON.parse(await fs.readFile(filePath, "utf8"));
      if (parsed && typeof parsed === "object" && Array.isArray(parsed.students) && Array.isArray(parsed.rounds)) {
        return parsed;
      }
    } catch (error) {
      if (error.code !== "ENOENT") console.warn(`读取班级数据失败 ${path.basename(filePath)}：`, error.message);
    }
  }
  return null;
}

async function saveStoredState(state) {
  if (!state || typeof state !== "object" || !Array.isArray(state.students) || !Array.isArray(state.rounds)) {
    throw new Error("班级数据格式无效");
  }
  try {
    const existing = await fs.readFile(DATA_PATH, "utf8");
    JSON.parse(existing);
    await fs.writeFile(DATA_BACKUP_PATH, existing, "utf8");
  } catch {
    // No valid previous state to back up.
  }
  const payload = JSON.stringify(state, null, 2);
  await fs.writeFile(DATA_PATH, payload, "utf8");
  await fs.writeFile(DATA_BACKUP_PATH, payload, "utf8");
}

async function readQuestionBank() {
  try {
    const parsed = JSON.parse(await fs.readFile(QUESTION_BANK_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeBankQuestion(question) {
  const stem = String(question.stem || "").trim();
  if (!stem) throw new Error("题目缺少题干");
  const bookId = String(question.bookId || "").trim();
  const chapterId = String(question.chapterId || "").trim();
  const section = String(question.section || "").trim();
  if (!bookId || !chapterId || !section) throw new Error("题目缺少教材范围");
  const difficulty = Math.min(4, Math.max(1, Number(question.difficulty) || 2));
  return {
    id: question.id || `qb_${randomUUID()}`,
    bookId,
    chapterId,
    section,
    knowledge: String(question.knowledge || section).trim(),
    apos: ["A", "P", "O", "S"].includes(String(question.apos || "").toUpperCase())
      ? String(question.apos).toUpperCase()
      : "P",
    difficulty,
    stem,
    answer: String(question.answer || "").trim(),
    rubric: String(question.rubric || "").trim(),
    sourceFile: String(question.sourceFile || "").trim(),
    createdAt: question.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

async function saveQuestionBank(questions) {
  await fs.mkdir(QUESTION_BANK_DIR, { recursive: true });
  await fs.writeFile(QUESTION_BANK_FILE, JSON.stringify(questions, null, 2), "utf8");
  const grouped = new Map();
  questions.forEach((question) => {
    if (!grouped.has(question.bookId)) grouped.set(question.bookId, []);
    grouped.get(question.bookId).push(question);
  });
  const activeBookFiles = new Set([...grouped.keys()].map((bookId) => `${String(bookId).replace(/[^a-z0-9_-]/gi, "_")}.json`));
  const existingFiles = await fs.readdir(QUESTION_BANK_DIR);
  for (const fileName of existingFiles) {
    if (!fileName.endsWith(".json") || ["questions.json", "index.json"].includes(fileName)) continue;
    if (!activeBookFiles.has(fileName)) await fs.unlink(path.join(QUESTION_BANK_DIR, fileName));
  }
  for (const [bookId, items] of grouped.entries()) {
    const safeBookId = String(bookId).replace(/[^a-z0-9_-]/gi, "_");
    await fs.writeFile(
      path.join(QUESTION_BANK_DIR, `${safeBookId}.json`),
      JSON.stringify(items, null, 2),
      "utf8"
    );
  }
  await fs.writeFile(
    path.join(QUESTION_BANK_DIR, "index.json"),
    JSON.stringify({
      total: questions.length,
      byBook: Object.fromEntries([...grouped.entries()].map(([bookId, items]) => [bookId, items.length])),
      updatedAt: new Date().toISOString(),
    }, null, 2),
    "utf8"
  );
}

function questionSignature(question) {
  return [
    question.bookId,
    question.chapterId,
    question.section,
    String(question.stem || "").replace(/\s+/g, ""),
  ].join("|");
}

async function importBankQuestions(inputQuestions) {
  if (!Array.isArray(inputQuestions) || !inputQuestions.length) throw new Error("没有可导入的题目");
  const existing = await readQuestionBank();
  const bySignature = new Map(existing.map((question) => [questionSignature(question), question]));
  let added = 0;
  let updated = 0;
  inputQuestions.forEach((raw) => {
    const question = normalizeBankQuestion(raw);
    const signature = questionSignature(question);
    if (bySignature.has(signature)) {
      const previous = bySignature.get(signature);
      Object.assign(previous, question, { id: previous.id, createdAt: previous.createdAt });
      updated += 1;
    } else {
      bySignature.set(signature, question);
      added += 1;
    }
  });
  const questions = [...bySignature.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  await saveQuestionBank(questions);
  return { questions, added, updated };
}

function providerEndpoint(config, resource) {
  const base = config.baseUrl.replace(/\/+$/, "");
  if (config.protocol === "chat") {
    return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
  }
  return /\/responses$/i.test(base) ? base : `${base}/responses`;
}

function extractResponseText(payload, protocol) {
  if (protocol === "chat") {
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content === "string") return content;
    if (Array.isArray(content)) return content.map((part) => part?.text || "").join("");
    return "";
  }
  if (typeof payload?.output_text === "string") return payload.output_text;
  if (Array.isArray(payload?.output)) {
    return payload.output.flatMap((item) => item?.content || [])
      .map((content) => content?.text || "")
      .join("");
  }
  return "";
}

async function requestProvider(config, prompt, jsonMode = true) {
  if (!config.apiKey || !config.model) throw new Error("AI 尚未配置完整");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 180000);
  try {
    const isChat = config.protocol === "chat";
    const body = isChat
      ? {
          model: config.model,
          messages: [
            { role: "system", content: "你是严谨的中国高中物理命题教师。严格按用户要求输出 JSON。" },
            { role: "user", content: prompt },
          ],
          temperature: 0.35,
          ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
        }
      : {
          model: config.model,
          input: prompt,
        };

    let response = await fetch(providerEndpoint(config, isChat ? "chat" : "responses"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    let raw = await response.text();
    if (!response.ok && isChat && jsonMode && /response_format|json/i.test(raw)) {
      delete body.response_format;
      response = await fetch(providerEndpoint(config, "chat"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      raw = await response.text();
    }

    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const message = payload?.error?.message || payload?.message || raw.slice(0, 600) || `HTTP ${response.status}`;
      throw new Error(message);
    }
    const text = extractResponseText(payload, config.protocol);
    if (!text.trim()) throw new Error("模型没有返回文本内容");
    return { text, model: config.model };
  } catch (error) {
    if (error.name === "AbortError") throw new Error("AI 请求超时，请稍后重试");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function textWithBreaks(value) {
  return escapeHtml(value).replace(/\r?\n/g, "<br>");
}

function normalizePaperQuestions(questions) {
  if (!Array.isArray(questions)) return [];
  return questions.map((question, index) => ({
    number: index + 1,
    stem: String(question?.stem || "").trim(),
    answer: String(question?.answer || "").trim(),
    rubric: String(question?.rubric || "").trim(),
    apos: String(question?.apos || "P").trim().toUpperCase(),
    knowledge: String(question?.knowledge || "未标注知识点").trim(),
    level: Math.min(4, Math.max(1, Number(question?.level) || 2)),
    maxScore: Math.max(1, Number(question?.maxScore) || 10),
    target: String(question?.target || "").trim(),
  })).filter((question) => question.stem);
}

function buildPrintablePapersHtml(input) {
  const mode = input?.mode === "teacher" ? "teacher" : "student";
  const compact = input?.compact === true;
  const schoolName = escapeHtml(input?.schoolName || "学校");
  const className = escapeHtml(input?.className || "班级");
  const term = escapeHtml(input?.term || "");
  const roundTitle = escapeHtml(input?.roundTitle || "个性化诊断卷");
  const date = escapeHtml(input?.date || "");
  const scope = escapeHtml(input?.scope || "");
  const papers = (Array.isArray(input?.papers) ? input.papers : []).map((paper) => ({
    studentName: String(paper?.studentName || "学生"),
    studentNo: String(paper?.studentNo || ""),
    questions: normalizePaperQuestions(paper?.questions),
  })).filter((paper) => paper.questions.length);
  if (!papers.length) throw new Error("没有可导出的题组");

  const aposLabel = { A: "操作", P: "过程", O: "对象", S: "图式" };
  const paperHtml = papers.map((paper, paperIndex) => {
    const totalScore = paper.questions.reduce((sumValue, question) => sumValue + question.maxScore, 0);
    const questionsHtml = paper.questions.map((question) => `
      <article class="question">
        <div class="question-head">
          <span class="question-number">${question.number}</span>
          <div class="question-main">
            <div class="question-meta">
              <span>${escapeHtml(aposLabel[question.apos] || question.apos)}阶段</span>
              <span>${escapeHtml(question.knowledge)}</span>
              <span>难度 ${question.level}</span>
              <span>${question.maxScore} 分</span>
            </div>
            <div class="stem">${textWithBreaks(question.stem)}</div>
            ${mode === "student" ? (compact ? "" : `<div class="answer-space"></div>`) : `
              <div class="teacher-answer">
                <p><strong>参考答案：</strong>${textWithBreaks(question.answer || "待补充")}</p>
                ${question.rubric ? `<p><strong>评分要点：</strong>${textWithBreaks(question.rubric)}</p>` : ""}
              </div>
            `}
          </div>
        </div>
      </article>
    `).join("");
    return `
      <section class="paper ${compact ? "compact" : ""} ${paperIndex === papers.length - 1 ? "last" : ""}">
        <div class="paper-content">
          <header class="paper-header">
            <div class="school">${schoolName} · 高中物理</div>
            <h1>${roundTitle} · 个性化练习卷</h1>
            <div class="paper-info">
              <span>班级：${className}</span>
              <span>姓名：${escapeHtml(paper.studentName)}</span>
              <span>学号：${escapeHtml(paper.studentNo)}</span>
              <span>日期：${date}</span>
              <span>满分：${totalScore} 分</span>
            </div>
            ${scope ? `<div class="scope">范围：${scope}</div>` : ""}
            ${term ? `<div class="term">${term}</div>` : ""}
          </header>
          <div class="question-list">${questionsHtml}</div>
          <footer class="paper-footer">
            <span>${mode === "teacher" ? "教师用卷" : "学生用卷"}</span>
            <span>${escapeHtml(paper.studentName)} · ${escapeHtml(paper.studentNo)}</span>
          </footer>
        </div>
      </section>
    `;
  }).join("");

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>${roundTitle}</title>
  <style>
    @page { size: A4; margin: ${compact ? "5mm 5mm 4mm" : "14mm 14mm 13mm"}; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #fff; color: #1f2933; }
    body { font-family: "Microsoft YaHei", "SimSun", sans-serif; font-size: ${compact ? "8.8pt" : "10.5pt"}; line-height: ${compact ? "1.5" : "1.65"}; }
    .paper { break-after: page; page-break-after: always; }
    .paper.last { break-after: auto; page-break-after: auto; }
    .paper-content { min-width: 0; }
    .paper-header { padding-bottom: 9mm; border-bottom: 1.5px solid #2f5f8f; text-align: center; }
    .school { color: #5d6b78; font-size: 8.5pt; letter-spacing: .04em; }
    h1 { margin: 2mm 0 3mm; color: #173b61; font-size: 18pt; line-height: 1.35; }
    .paper-info { display: flex; flex-wrap: wrap; justify-content: center; gap: 2mm 6mm; font-size: 9.5pt; }
    .scope, .term { margin-top: 2mm; color: #4a5865; font-size: 8.5pt; }
    .question { padding: 4mm 0 5mm; border-bottom: 1px solid #d9e1e8; break-inside: avoid; page-break-inside: avoid; }
    .question:last-of-type { border-bottom: 0; }
    .question-head { display: flex; gap: 3mm; align-items: flex-start; }
    .question-number { width: 7mm; height: 7mm; flex: 0 0 7mm; border: 1px solid #8ea5ba; border-radius: 50%; text-align: center; line-height: 7mm; font-weight: 700; }
    .question-main { min-width: 0; flex: 1; }
    .question-meta { display: flex; flex-wrap: wrap; gap: 1.5mm; margin-bottom: 2mm; }
    .question-meta span { padding: .5mm 2mm; border-radius: 2mm; background: #eef3f8; color: #315a7d; font-size: 7.5pt; }
    .stem { font-size: 10.5pt; line-height: 1.75; word-break: break-word; }
    .answer-space { min-height: 19mm; margin-top: 3mm; border-bottom: 1px dashed #c9d2da; }
    .teacher-answer { margin-top: 3mm; padding: 3mm 4mm; border-left: 2px solid #7fa7c8; background: #f4f7fa; color: #33424f; font-size: 9pt; }
    .teacher-answer p { margin: 1mm 0; }
    .paper-footer { display: flex; justify-content: space-between; margin-top: 5mm; padding-top: 3mm; border-top: 1px solid #d9e1e8; color: #71808d; font-size: 8pt; }
    ${compact ? `
    .paper.compact {
      height: 284mm;
      overflow: hidden;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .paper.compact.paginated {
      height: auto;
      overflow: visible;
      break-inside: auto;
      page-break-inside: auto;
    }
    .compact .paper-content {
      display: flex;
      height: 100%;
      flex-direction: column;
    }
    .compact .paper-header {
      flex: 0 0 auto;
      padding-bottom: 3.8mm;
      border-bottom-width: 1px;
    }
    .compact .school { font-size: 6.8pt; }
    .compact h1 { margin: 1.2mm 0 1.8mm; font-size: 13pt; line-height: 1.25; }
    .compact .paper-info { width: 100%; justify-content: space-between; gap: 1mm 5mm; font-size: 7.4pt; }
    .compact .scope, .compact .term { margin-top: .8mm; font-size: 6.8pt; }
    .compact .question-list {
      display: flex;
      min-height: 0;
      flex: 1 1 auto;
      flex-direction: column;
      justify-content: space-between;
      gap: 1.5mm;
      padding: 2.5mm 0 1.5mm;
    }
    .compact .question { flex: 0 0 auto; padding: 1.5mm 0 1.7mm; }
    .compact .question-head { gap: 2mm; }
    .compact .question-number { width: 5mm; height: 5mm; flex-basis: 5mm; line-height: 5mm; font-size: 6.8pt; border-width: .75px; }
    .compact .question-meta { gap: .9mm; margin-bottom: 1mm; }
    .compact .question-meta span { padding: .18mm 1.3mm; border-radius: 1mm; font-size: 6.4pt; }
    .compact .stem { font-size: 8.8pt; line-height: 1.55; }
    .compact .teacher-answer { margin-top: 1.2mm; padding: 1.2mm 1.8mm; font-size: 6.9pt; line-height: 1.42; }
    .compact .teacher-answer p { margin: .25mm 0; }
    .compact .paper-footer { flex: 0 0 auto; margin-top: 0; padding-top: 1.2mm; font-size: 6.3pt; }
    .compact.paginated .paper-content { height: auto; }
    .compact.paginated .question-list { display: block; flex: none; }
    ` : ""}
  </style>
</head>
<body>${paperHtml}</body>
${compact ? `
<script>
  (() => {
    const minScale = ${mode === "teacher" ? "0.58" : "0.72"};

    function fitPaper(paper) {
      const content = paper.querySelector(".paper-content");
      if (!content) return;

      content.style.zoom = "1";
      content.style.width = "100%";
      const availableHeight = paper.clientHeight;
      const questionList = content.querySelector(".question-list");
      const questionOverflow = questionList
        ? Math.max(0, questionList.scrollHeight - questionList.clientHeight)
        : 0;
      const naturalHeight = Math.max(content.scrollHeight, availableHeight + questionOverflow);
      if (!naturalHeight || naturalHeight <= availableHeight) return;

      const fittingScale = availableHeight / naturalHeight;
      if (fittingScale < minScale) {
        paper.classList.add("paginated");
        return;
      }

      content.style.zoom = String(fittingScale);
      content.style.width = String(100 / fittingScale) + "%";
      paper.dataset.fitScale = fittingScale.toFixed(3);
    }

    function fitAllPapers() {
      document.querySelectorAll(".paper.compact").forEach(fitPaper);
    }

    fitAllPapers();
    document.addEventListener("DOMContentLoaded", fitAllPapers, { once: true });
    window.addEventListener("load", fitAllPapers, { once: true });
    document.fonts?.ready.then(fitAllPapers);
  })();
</script>` : ""}
</html>`;
}

async function generateQuestionPapersPDF(input) {
  const executable = EDGE_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!executable) throw new Error("未找到 Microsoft Edge，无法生成 PDF");
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "apos-papers-"));
  const htmlPath = path.join(tempDir, "papers.html");
  const pdfPath = path.join(tempDir, "papers.pdf");
  const profileDir = path.join(tempDir, "edge-profile");
  try {
    await fs.writeFile(htmlPath, buildPrintablePapersHtml(input), "utf8");
    const result = spawnSync(executable, [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--no-pdf-header-footer",
      `--user-data-dir=${profileDir}`,
      `--print-to-pdf=${pdfPath}`,
      pathToFileURL(htmlPath).href,
    ], {
      timeout: 120000,
      windowsHide: true,
      encoding: "utf8",
    });
    if (result.status !== 0) {
      throw new Error(`PDF 生成失败：${(result.stderr || result.stdout || "").slice(0, 500)}`);
    }
    const pdf = await fs.readFile(pdfPath);
    if (pdf.length < 1000 || pdf.subarray(0, 5).toString() !== "%PDF-") {
      throw new Error("PDF 文件生成不完整");
    }
    return pdf;
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}

function encodeRFC5987(value) {
  return encodeURIComponent(value).replace(/['()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

async function serveStatic(request, response) {
  const url = new URL(request.url, `http://${request.headers.host || `${HOST}:${PORT}`}`);
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";
  if (pathname.split("/").some((part) => part.startsWith("."))) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  if (pathname === "/question-bank" || pathname.startsWith("/question-bank/")) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  const filePath = path.resolve(ROOT, `.${pathname}`);
  if (!filePath.startsWith(`${ROOT}${path.sep}`)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) throw new Error("not file");
    const content = await fs.readFile(filePath);
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    response.end(content);
  } catch {
    response.writeHead(404);
    response.end("Not Found");
  }
}

const server = http.createServer(async (request, response) => {
  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  const url = new URL(request.url, `http://${request.headers.host || `${HOST}:${PORT}`}`);
  try {
    if (url.pathname === "/api/health" && request.method === "GET") {
      sendJSON(response, 200, { ok: true, host: HOST, port: PORT });
      return;
    }

    if (url.pathname === "/api/app-state" && request.method === "GET") {
      sendJSON(response, 200, { state: await readStoredState() });
      return;
    }

    if (url.pathname === "/api/app-state" && request.method === "POST") {
      const input = await readBody(request, 8 * 1024 * 1024);
      await saveStoredState(input.state);
      sendJSON(response, 200, { ok: true });
      return;
    }

    if (url.pathname === "/api/export-papers" && request.method === "POST") {
      const input = await readBody(request, 12 * 1024 * 1024);
      const pdf = await generateQuestionPapersPDF(input);
      const dateStamp = new Date().toISOString().slice(0, 10).replaceAll("-", "");
      const className = String(input?.className || "班级").replace(/[\\/:*?"<>|]/g, "_");
      const modeLabel = input?.mode === "teacher" ? "教师卷" : "学生卷";
      const layoutLabel = input?.compact === true ? "_单页" : "";
      const fileName = `${className}_${String(input?.roundTitle || "个性化练习").replace(/[\\/:*?"<>|]/g, "_")}_${modeLabel}${layoutLabel}_${dateStamp}.pdf`;
      response.writeHead(200, {
        "Content-Type": "application/pdf",
        "Content-Length": pdf.length,
        "Content-Disposition": `attachment; filename="APOS_papers_${dateStamp}.pdf"; filename*=UTF-8''${encodeRFC5987(fileName)}`,
        "Cache-Control": "no-store",
      });
      response.end(pdf);
      return;
    }

    if (url.pathname === "/api/question-bank" && request.method === "GET") {
      const questions = await readQuestionBank();
      sendJSON(response, 200, { questions });
      return;
    }

    if (url.pathname === "/api/question-bank/import" && request.method === "POST") {
      const input = await readBody(request, 12 * 1024 * 1024);
      const result = await importBankQuestions(input.questions);
      sendJSON(response, 200, { ok: true, ...result });
      return;
    }

    if (url.pathname.startsWith("/api/question-bank/") && request.method === "DELETE") {
      const id = decodeURIComponent(url.pathname.slice("/api/question-bank/".length));
      const questions = await readQuestionBank();
      const next = questions.filter((question) => question.id !== id);
      if (next.length === questions.length) throw new Error("题目不存在");
      await saveQuestionBank(next);
      sendJSON(response, 200, { ok: true, deleted: id });
      return;
    }

    if (url.pathname === "/api/ai/config" && request.method === "GET") {
      sendJSON(response, 200, publicConfig(await readConfig()));
      return;
    }

    if (url.pathname === "/api/ai/config" && request.method === "POST") {
      const saved = await saveConfig(await readBody(request));
      sendJSON(response, 200, { ok: true, config: publicConfig(saved) });
      return;
    }

    if (url.pathname === "/api/ai/generate" && request.method === "POST") {
      const input = await readBody(request);
      if (!String(input.prompt || "").trim()) throw new Error("缺少命题提示词");
      const result = await requestProvider(await readConfig(), String(input.prompt));
      sendJSON(response, 200, { ok: true, text: result.text, model: result.model });
      return;
    }

    if (url.pathname === "/api/ai/test" && request.method === "POST") {
      const result = await requestProvider(
        await readConfig(),
        "只返回 JSON：{\"ok\":true,\"message\":\"连接成功\"}。不要输出其他文字。"
      );
      sendJSON(response, 200, { ok: true, text: result.text, model: result.model });
      return;
    }

    if (url.pathname.startsWith("/api/")) {
      sendJSON(response, 404, { error: "接口不存在" });
      return;
    }

    await serveStatic(request, response);
  } catch (error) {
    console.error(`[${new Date().toLocaleString()}]`, error.message);
    sendJSON(response, 400, { error: error.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`格物 APOS 已启动：http://${HOST}:${PORT}`);
  console.log("AI 配置保存在本机 .ai-config.json，不会发送到浏览器页面。");
});

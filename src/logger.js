const fs = require("node:fs");
const path = require("node:path");
const util = require("node:util");

const projectDir = path.join(__dirname, "..");
const logDir = path.join(projectDir, "data", "logs");
const botLogPath = path.join(logDir, "bot.log");
const changesLogPath = path.join(logDir, "changes.log");
const adminLogPath = path.join(logDir, "admin-access.log");

function ensureLogDir() {
  fs.mkdirSync(logDir, { recursive: true });
}

function formatParts(parts) {
  return parts.map((part) => {
    if (part instanceof Error) {
      return part.stack || part.message;
    }

    return typeof part === "string" ? part : util.inspect(part, { depth: 6, colors: false });
  }).join(" ");
}

function writeLog(filePath, level, parts) {
  ensureLogDir();
  const line = `[${new Date().toLocaleString("ru-RU")}] [${level}] ${formatParts(parts)}\n`;
  fs.appendFileSync(filePath, line, "utf8");
}

function botLog(level, ...parts) {
  writeLog(botLogPath, level, parts);
}

function changeLog(action, details = {}) {
  const text = typeof details === "string" ? details : JSON.stringify(details);
  writeLog(changesLogPath, action, [text]);
}

function adminLog(action, details = {}) {
  const text = typeof details === "string" ? details : JSON.stringify(details);
  writeLog(adminLogPath, action, [text]);
}

function attachConsoleLogger() {
  const original = {
    log: console.log.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console)
  };

  console.log = (...parts) => {
    botLog("INFO", ...parts);
    original.log(...parts);
  };

  console.warn = (...parts) => {
    botLog("WARN", ...parts);
    original.warn(...parts);
  };

  console.error = (...parts) => {
    botLog("ERROR", ...parts);
    original.error(...parts);
  };
}

function readLog(kind, maxLines = 500) {
  const filePath = kind === "changes" ? changesLogPath : kind === "admin" ? adminLogPath : botLogPath;
  if (!fs.existsSync(filePath)) {
    return "";
  }

  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/).filter(Boolean);
  return lines.slice(-maxLines).join("\n");
}

function clearLog(kind) {
  const filePath = kind === "changes" ? changesLogPath : kind === "admin" ? adminLogPath : botLogPath;
  ensureLogDir();
  fs.writeFileSync(filePath, "", "utf8");
}

module.exports = {
  adminLog,
  adminLogPath,
  attachConsoleLogger,
  botLog,
  botLogPath,
  changeLog,
  changesLogPath,
  clearLog,
  readLog
};

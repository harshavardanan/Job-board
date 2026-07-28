interface LogEntry {
  ts: string;
  msg: string;
}

const entries: LogEntry[] = [];

export function logStatus(msg: string) {
  const ts = new Date().toTimeString().slice(0, 8);
  entries.push({ ts, msg });
  if (entries.length > 100) entries.shift();
}

export function getStatus() {
  return { entries: [...entries] };
}

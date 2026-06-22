interface LogEntry {
  ts: string;
  msg: string;
}

const entries: LogEntry[] = [];
let syncing = false;

export function logStatus(msg: string) {
  const ts = new Date().toTimeString().slice(0, 8);
  entries.push({ ts, msg });
  if (entries.length > 100) entries.shift();
}

export function getStatus() {
  return { syncing, entries: [...entries] };
}

export function setSyncing(val: boolean) {
  syncing = val;
  if (val) entries.length = 0;
}

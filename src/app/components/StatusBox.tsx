"use client";

import { useEffect, useRef, useState } from "react";

interface LogEntry {
  ts: string;
  msg: string;
}

export default function StatusBox({ syncing }: { syncing: boolean }) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!syncing && logs.length === 0) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch("/api/status");
        const data = await res.json();
        setLogs(data.entries ?? []);
      } catch {}
    }, 600);

    return () => clearInterval(interval);
  }, [syncing, logs.length]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  if (logs.length === 0) return null;

  return (
    <div className="status-box">
      <div className="status-box-header">Status</div>
      <div className="status-log">
        {logs.map((e, i) => (
          <div key={i} className="status-line">
            <span className="status-ts">{e.ts}</span>
            <span>{e.msg}</span>
          </div>
        ))}
        {syncing && <div className="status-line status-blink">█</div>}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}

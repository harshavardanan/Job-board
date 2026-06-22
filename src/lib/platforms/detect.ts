export type Platform =
  | "oracle"
  | "goldman"
  | "ashby"
  | "greenhouse"
  | "lever"
  | "workday"
  | "unknown";

export function detectPlatform(url: string): Platform {
  if (/\.fa(\.\w+)?\.oraclecloud\.com/i.test(url)) return "oracle";
  if (/higher\.gs\.com/i.test(url)) return "goldman";
  if (/jobs\.ashbyhq\.com/i.test(url)) return "ashby";
  if (/boards\.greenhouse\.io/i.test(url) || /api\.greenhouse\.io/i.test(url)) return "greenhouse";
  if (/jobs\.lever\.co/i.test(url)) return "lever";
  if (/myworkdayjobs\.com/i.test(url)) return "workday";
  return "unknown";
}

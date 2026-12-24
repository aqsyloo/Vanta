import React from "react";
export function calc(s: string) {
  const m = s.match(/^\s*(-?\d+(?:\.\d+)?)\s*([+*/-])\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!m) return "";
  const a = Number(m[1]),
    b = Number(m[3]),
    n =
      m[2] === "+"
        ? a + b
        : m[2] === "-"
          ? a - b
          : m[2] === "*"
            ? a * b
            : a / b;
  return Number.isFinite(n) ? String(Number(n.toPrecision(12))) : "";
}
export function BrandIcon({ i }: { i: number }) {
  const d = [
    "M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.85c-2.78.61-3.37-1.18-3.37-1.18-.46-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.82.09-.64.35-1.08.64-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02A9.6 9.6 0 0 1 12 6.84c.85 0 1.7.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.86v2.73c0 .27.18.58.69.48A10 10 0 0 0 12 2",
    "M2 7Q2 4 6 4H18Q22 4 22 8V16Q22 20 18 20H6Q2 20 2 16ZM10 8V16L17 12Z",
    "M4 2H22V15L16 21H11L7 24V21H2V6ZM6 4V17H10V20L13 17H16L20 13V4ZM10 7H12V13H10ZM15 7H17V13H15Z",
  ];
  if (i === 3)
    return (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor">
        <path
          d="M12 8L14 3L19 4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <circle cx="19" cy="4" r="2" />
        <circle cx="4" cy="12" r="3" />
        <circle cx="20" cy="12" r="3" />
        <ellipse cx="12" cy="14" rx="9" ry="7" />
        <g fill="#19191b">
          <circle cx="9" cy="13" r="1.4" />
          <circle cx="15" cy="13" r="1.4" />
        </g>
        <path d="M9 17Q12 19 15 17" stroke="#19191b" fill="none" />
      </svg>
    );
  if (i === 5)
    return (
      <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor">
        <path
          fillRule="evenodd"
          d="M1 12a11 11 0 1 1 1 4l4 2a3.5 3.5 0 0 0 6-1l5-3a5 5 0 1 0-6-5l-3 4a3 3 0 0 0-2 1zM13 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0"
        />
        <circle cx="16" cy="9" r="2" />
        <circle cx="8" cy="16" r="2" />
      </svg>
    );
  return i < 3 ? (
    <svg width="26" height="26" viewBox="0 0 24 24">
      <path fillRule="evenodd" fill="currentColor" d={d[i]} />
    </svg>
  ) : (
    <>{["r/", "W", "S"][i - 3]}</>
  );
}

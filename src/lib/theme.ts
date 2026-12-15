/**
 * 테마 (2026-12-15) — 라이트·다크 두 벌, 기본은 기기 설정을 따른다.
 *
 * - 사용자가 고른 값(pref): "system" | "light" | "dark" → localStorage "theme" 에 둔다 (system 이면 지운다).
 * - 실제로 쓰는 값(resolved): <html data-theme="light|dark">. CSS 토큰은 이것만 본다 (globals.css).
 * - <head> 의 THEME_INIT_SCRIPT 가 첫 그림 전에 data-theme 을 붙여 "잘못된 테마가 번쩍" 하지 않게 한다.
 *   system 일 때는 기기 설정이 바뀌면 바로 따라간다.
 */

export type ThemePref = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";
export const THEME_EVENT = "themechange";

/** 주소창 색 — globals.css 의 --canvas 와 같은 값 */
export const THEME_BAR_COLOR: Record<ResolvedTheme, string> = { light: "#f4f4f4", dark: "#17171b" };

// 스크립트 안에서 쓰므로 바깥 변수에 기대지 않는 독립 코드로 둔다
export const THEME_INIT_SCRIPT = `(function(){try{
var K=${JSON.stringify(THEME_STORAGE_KEY)},C=${JSON.stringify(THEME_BAR_COLOR)},d=document.documentElement,m=window.matchMedia("(prefers-color-scheme: light)");
function pref(){var p=null;try{p=localStorage.getItem(K)}catch(e){}return p==="light"||p==="dark"?p:"system"}
function apply(){var p=pref(),r=p==="system"?(m.matches?"light":"dark"):p,o=d.getAttribute("data-theme"),st=null;
if(o&&o!==r&&document.head){st=document.createElement("style");st.textContent="*,*::before,*::after{transition:none!important}";document.head.appendChild(st)}
d.setAttribute("data-theme",r);d.setAttribute("data-theme-pref",p);d.style.colorScheme=r;
var ms=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<ms.length;i++){if(p==="system"){var q=ms[i].getAttribute("data-media");if(q){ms[i].setAttribute("media",q);ms[i].removeAttribute("data-media")}}else{var mq=ms[i].getAttribute("media");if(mq){ms[i].setAttribute("data-media",mq);ms[i].removeAttribute("media")}ms[i].setAttribute("content",C[r])}}
if(st){void d.offsetHeight;setTimeout(function(){st.remove()},0)}}
window.__applyTheme=apply;apply();
if(m.addEventListener)m.addEventListener("change",apply);else if(m.addListener)m.addListener(apply);
window.addEventListener("storage",function(e){if(e.key===K)apply()});
document.addEventListener("DOMContentLoaded",apply);
}catch(e){}})();`;

export function readThemePref(): ThemePref {
  if (typeof window === "undefined") return "system";
  try {
    const p = localStorage.getItem(THEME_STORAGE_KEY);
    return p === "light" || p === "dark" ? p : "system";
  } catch {
    return "system";
  }
}

export function setThemePref(pref: ThemePref): void {
  try {
    if (pref === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    /* 저장이 막혀 있어도 이번 화면에는 적용한다 */
  }
  const w = window as unknown as { __applyTheme?: () => void };
  if (w.__applyTheme) w.__applyTheme();
  else {
    const r = pref === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : pref;
    document.documentElement.setAttribute("data-theme", r);
    document.documentElement.setAttribute("data-theme-pref", pref);
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

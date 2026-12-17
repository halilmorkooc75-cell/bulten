export const THEME_STORAGE_KEY = "tema";

/**
 * Sayfa çizilmeden önce çalışır: kayıtlı seçim varsa onu, yoksa cihazın
 * tercihini uygular. Böylece sayfa açılırken beyaz bir an yanıp sönmez.
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var d=t?t==="koyu":window.matchMedia("(prefers-color-scheme: dark)").matches;if(d)document.documentElement.classList.add("dark")}catch(e){}})();`;

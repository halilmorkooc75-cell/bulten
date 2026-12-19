export const INTRO_STORAGE_KEY = "bulten:intro-seen";

/**
 * Sayfa çizilmeden önce çalışır: açılış bu sekmede zaten oynatıldıysa
 * sunucudan gelen açılış katmanı hiç görünmez, ana sayfa bir an örtülmez.
 */
export const introInitScript = `(function(){try{if(sessionStorage.getItem("${INTRO_STORAGE_KEY}"))document.documentElement.classList.add("intro-seen")}catch(e){}})();`;

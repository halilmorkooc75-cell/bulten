"use client";
import { useEffect, useState } from "react";
import { english, instantEnglish, retryTranslation } from "@/lib/site/english";
import { stopSpeech, speechSupported } from "@/lib/site/speech-player";
import { COMPANY_SUGGESTIONS } from "@bulten/config/companies";

const names = new Set(COMPANY_SUGGESTIONS.map((c) => c.name));
const originals = new WeakMap<Node, { source: string; output: string }>();
const attrs = ["title", "aria-label", "placeholder", "alt"];
function visit(root: Node, fn: (node: Text | Attr) => void) {
  const element =
    root instanceof Attr ? root.ownerElement : root instanceof Element ? root : root.parentElement;
  if (
    element?.closest(
      'script,style,textarea,code,pre,[translate="no"],[contenteditable],nextjs-portal',
    )
  )
    return;
  if (root instanceof Text || root instanceof Attr) {
    fn(root);
    return;
  }
  if (root instanceof Element)
    for (const key of attrs) {
      const attr = root.getAttributeNode(key);
      if (attr) fn(attr);
    }
  root.childNodes.forEach((child) => visit(child, fn));
}

export function LanguageToggle() {
  const [en, setEn] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    const changed = new Set<Text | Attr>();
    let count = 0;
    let error = false;
    const problem = () => {
      error = true;
      setMessage("Some translations are unavailable. Switch to TR and back to retry.");
    };
    const progress = (e: Event) => {
      if (active && !error) setMessage("Loading translation model · " + (e as CustomEvent).detail);
    };
    window.addEventListener("model-progress", progress);
    window.addEventListener("translation-error", problem);
    function update(node: Text | Attr) {
      const raw = node.nodeValue;
      if (!raw?.trim() || names.has(raw.trim()) || !/[a-zA-ZçğıöşüÇĞİÖŞÜ]/.test(raw)) return;
      const old = originals.get(node);
      if (old?.output === raw) return;
      const ready = instantEnglish(raw.trim().replace(/\s+/g, " "));
      if (ready) {
        const output = raw.replace(raw.trim(), () => ready);
        if (output !== raw) {
          changed.add(node);
          originals.set(node, { source: raw, output });
          node.nodeValue = output;
        }
        return;
      }
      count++;
      english(raw)
        .then((value) => {
          if (
            active &&
            node.nodeValue === raw &&
            (node instanceof Attr ? node.ownerElement : node)?.isConnected
          ) {
            const output = raw.replace(raw.trim(), () => value);
            if (output !== raw) {
              changed.add(node);
              originals.set(node, { source: raw, output });
              node.nodeValue = output;
            }
          }
        })
        .catch(() => {
          if (active) problem();
        })
        .finally(() => {
          if (!--count && active && !error) setMessage("");
        });
    }
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === "childList") {
          record.addedNodes.forEach((n) => visit(n, update));
          if (record.removedNodes.length)
            for (const node of changed) {
              if (!(node instanceof Attr ? node.ownerElement : node)?.isConnected)
                changed.delete(node);
            }
        } else if (record.type === "attributes" && record.target instanceof Element) {
          const a = record.target.getAttributeNode(record.attributeName!);
          if (a) visit(a, update);
        } else visit(record.target, update);
      }
    });
    function change() {
      active = document.documentElement.lang === "en";
      setEn(active);
      observer.disconnect();
      error = false;
      if (active) {
        retryTranslation();
        setMessage("");
        visit(document.body, update);
        visit(document.querySelector("title") ?? document.createTextNode(""), update);
        if (count > 0) setMessage("Translating on this device…");
        observer.observe(document.body, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: attrs,
        });
        observer.observe(document.head, { childList: true, subtree: true, characterData: true });
      } else {
        setMessage("");
        const restore = (node: Text | Attr) => {
          const old = originals.get(node);
          if (old && old.output === node.nodeValue) node.nodeValue = old.source;
          originals.delete(node);
        };
        changed.forEach(restore);
        changed.clear();
        const title = document.querySelector("title");
        if (title) visit(title, restore);
      }
    }
    try {
      if (localStorage.getItem("bulten-lang") === "en") document.documentElement.lang = "en";
    } catch {
      /* Depolama kapalıysa seçim bu sayfada geçerlidir. */
    }
    change();
    window.addEventListener("languagechange-bulten", change);
    return () => {
      active = false;
      observer.disconnect();
      window.removeEventListener("languagechange-bulten", change);
      window.removeEventListener("model-progress", progress);
      window.removeEventListener("translation-error", problem);
    };
  }, []);
  return (
    <span translate="no" className="flex items-center">
      <button
        type="button"
        title={en ? "Türkçeye geç" : "Switch to English"}
        aria-label={en ? "Türkçeye geç" : "Switch to English"}
        className="rounded-md border border-gray-300 px-2 py-1.5 text-xs font-bold hover:bg-gray-100"
        onClick={() => {
          if (speechSupported()) stopSpeech();
          const lang = en ? "tr" : "en";
          document.documentElement.lang = lang;
          try {
            localStorage.setItem("bulten-lang", lang);
          } catch {
            /* Depolama kapalıysa seçim bu sayfada geçerlidir. */
          }
          window.dispatchEvent(new Event("languagechange-bulten"));
        }}
      >
        {en ? "TR" : "EN"}
      </button>
      {message && (
        <span
          role="status"
          className="fixed bottom-4 right-4 z-50 max-w-xs rounded-lg border border-gray-200 bg-white p-3 text-xs text-gray-800 shadow"
        >
          {message}
        </span>
      )}
    </span>
  );
}

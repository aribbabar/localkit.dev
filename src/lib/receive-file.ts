import { choicesFor } from "./catalog";

// The opener keeps the File in memory until the selected workspace hydrates.
export function receiveFile(slug: string) {
  if (location.hash !== "#local-file" || !window.opener) return;
  const parent = window.opener;
  const island = document.querySelector("main astro-island");
  if (!island) return;
  function ready() {
    const input = island!.querySelector<HTMLInputElement>(
      'input[type="file"]:enabled',
    );
    if (!input) return;
    observer.disconnect();
    window.addEventListener("message", accept);
    parent.postMessage("tool-ready", location.origin);
    function accept(event: MessageEvent) {
      if (
        event.source !== parent ||
        event.origin !== location.origin ||
        !(event.data instanceof File) ||
        !choicesFor(event.data.name).includes(slug)
      )
        return;
      window.removeEventListener("message", accept);
      window.opener = null;
      history.replaceState(history.state, "", location.pathname);
      const data = new DataTransfer();
      data.items.add(event.data);
      input!.files = data.files;
      input!.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
  const observer = new MutationObserver(ready);
  function mounted() {
    observer.observe(island!, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
    ready();
  }
  if (island.hasAttribute("ssr"))
    island.addEventListener("astro:hydrate", mounted, { once: true });
  else mounted();
}

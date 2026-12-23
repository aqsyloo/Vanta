(() => {
  if (!document.body) return "";
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let result = "",
    budget = 6500;
  while (budget-- > 0 && result.length < 96000 && walker.nextNode()) {
    const node = walker.currentNode,
      parent = node.parentElement;
    if (
      !parent ||
      parent.closest(
        "script,style,noscript,input,textarea,select,[contenteditable],[hidden],[aria-hidden=true]",
      )
    )
      continue;
    const text = node.nodeValue.slice(0, 96000 - result.length).trim();
    if (text) result += text + " ";
  }
  return result.replace(/\s+/g, " ");
})();

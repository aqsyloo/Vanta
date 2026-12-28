(() => {
  const page=document.documentElement;
  if (!page?.animate || window!==window.top || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const name="vanta-page-transition-37";
  for(const old of page.getAnimations()) if(old.id===name)old.cancel();
  // Composite with any existing site filter. The animation expires naturally.
  page.animate([{filter:"brightness(.32)"},{filter:"brightness(1)"}],
    {id:name,duration:/*MS37*/220,composite:"add",easing:"ease-out"});
})()

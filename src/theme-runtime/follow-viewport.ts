export const followViewport = (el: HTMLElement) => {
  const touch = window.matchMedia('(hover: none)');
  const place = () => {
    el.style.transform = touch.matches ? `translateY(${window.scrollY}px)` : '';
  };
  place();
  window.addEventListener('scroll', place, { passive: true });
  touch.addEventListener('change', place);
  return () => {
    window.removeEventListener('scroll', place);
    touch.removeEventListener('change', place);
  };
};

/**
 * Smooth-scroll to a section, respecting a reduced-motion preference.
 * Shared by every "know more" / "back to the form" affordance on the page.
 */
export function scrollToSection(id: string) {
  const target = document.getElementById(id);
  if (!target) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

export const DT_FORM_ID = 'entry-form';
export const DT_DETAILS_ID = 'campaign-details';

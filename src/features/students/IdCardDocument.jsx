import { ID_CARD_TEMPLATE_COMPONENTS } from './idCardTemplates';

// Dispatches to whichever template component the school has chosen
// (School.idCardTemplate, threaded down via IdCardsPage) — falls back to
// "classic" for an unset/unrecognized value rather than rendering nothing.
export function IdCardDocument({ template, ...props }) {
  const Template = ID_CARD_TEMPLATE_COMPONENTS[template] || ID_CARD_TEMPLATE_COMPONENTS.classic;
  return <Template {...props} />;
}

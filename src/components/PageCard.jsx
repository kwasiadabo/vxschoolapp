// Reusable page-level content card — wraps a page's main content (a table
// + toolbar, or a form) below its .dashboard-hero banner. Header/Body/Footer
// are opt-in children, not required props, so a page only renders the
// sections it actually needs (e.g. a bare table with no toolbar just skips
// <PageCard.Header>). Styling lives entirely in src/index.css
// (.page-card / .page-card-header / .page-card-body / .page-card-footer).
export function PageCard({ children, className = '', ...rest }) {
  return <div className={`page-card${className ? ` ${className}` : ''}`} {...rest}>{children}</div>;
}

// `flush` drops the body's own padding for the common case where the body's
// only child is a .table-scroll — the table then reaches the card's edges
// instead of sitting in a double-padded box.
PageCard.Header = function PageCardHeader({ children, className = '', ...rest }) {
  return <div className={`page-card-header${className ? ` ${className}` : ''}`} {...rest}>{children}</div>;
};

PageCard.Body = function PageCardBody({ children, flush = false, className = '', ...rest }) {
  const classes = ['page-card-body', flush && 'page-card-body-flush', className].filter(Boolean).join(' ');
  return <div className={classes} {...rest}>{children}</div>;
};

PageCard.Footer = function PageCardFooter({ children, className = '', ...rest }) {
  return <div className={`page-card-footer${className ? ` ${className}` : ''}`} {...rest}>{children}</div>;
};

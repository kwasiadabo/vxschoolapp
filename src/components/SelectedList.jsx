// A scrollable list of currently-selected items with a per-item remove
// button and a count in the header — pairs with MultiSelect when the
// picker's own comma-joined trigger summary gets too long to scan (e.g.
// dozens of selected students).
export function SelectedList({
  title, items, onRemove, onClearAll, emptyText = 'None selected yet.',
}) {
  return (
    <div className="selected-list">
      <div className="selected-list-header">
        <span className="selected-list-title">{title} ({items.length})</span>
        {items.length > 0 && onClearAll && (
          <button type="button" className="selected-list-clear" onClick={onClearAll}>Clear all</button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="selected-list-empty">{emptyText}</p>
      ) : (
        <ul className="selected-list-items">
          {items.map((item) => (
            <li key={item.value} className="selected-list-item">
              <span>{item.label}</span>
              <button
                type="button"
                className="selected-list-item-remove"
                onClick={() => onRemove(item.value)}
                aria-label={`Remove ${item.label}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

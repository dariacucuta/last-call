// A friendly message for when there is nothing to show.
function EmptyState({ emoji, title, children }) {
  return (
    <div className="empty-state">
      <div className="empty-emoji" aria-hidden="true">{emoji}</div>
      <p className="empty-title">{title}</p>
      {children && <div className="empty-text">{children}</div>}
    </div>
  );
}

export default EmptyState;

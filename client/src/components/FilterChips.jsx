// The filter buttons above the fridge: All / Expiring soon / Expired / Finished.
// `value` is the selected filter; `null` means "All".
const FILTERS = [
  { value: null, label: 'All' },
  { value: 'expiring', label: '😬 Expiring soon' },
  { value: 'expired', label: '👻 Expired' },
  { value: 'finished', label: '✅ Finished' }
];

function FilterChips({ value, onChange }) {
  return (
    <div className="chips" role="group" aria-label="Filter groceries">
      {FILTERS.map((filter) => (
        <button
          key={filter.label}
          type="button"
          className={`chip ${value === filter.value ? 'chip-selected' : ''}`}
          aria-pressed={value === filter.value}
          onClick={() => onChange(filter.value)}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}

export default FilterChips;

// The form used to add, edit or "buy again" a grocery.
//   mode="add"  -> empty form (or pre-filled from the shopping list), quantity = how many you bought
//   mode="edit" -> an existing grocery, quantity = how many are LEFT
import { useState } from 'react';
import { CATEGORIES, UNITS, formatNumber } from '../utils/groceries';
import { addDays, today } from '../utils/dates';

function GroceryForm({ mode = 'add', initial = {}, submitLabel = 'Save', onSubmit, onCancel }) {
  const isEdit = mode === 'edit';
  const startCategory = initial.category ?? 'other';

  // One state object for all the fields
  const [values, setValues] = useState({
    name: initial.name ?? '',
    quantity: isEdit ? initial.availableQuantity : (initial.quantity ?? 1),
    unit: initial.unit ?? 'pcs',
    category: startCategory,
    expirationDate: initial.expirationDate ?? addDays(today(), CATEGORIES[startCategory].shelfLifeDays)
  });
  const [saving, setSaving] = useState(false);

  // Updates one field, e.g. setField('name', 'Milk')
  function setField(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  // Choosing a category also fills in a typical expiration date (when adding).
  // The user can still change the date afterwards.
  function handleCategoryChange(category) {
    setValues((current) => ({
      ...current,
      category,
      expirationDate: isEdit ? current.expirationDate : addDays(today(), CATEGORIES[category].shelfLifeDays)
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault(); // don't reload the page
    setSaving(true);
    try {
      await onSubmit(values);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="grocery-form" onSubmit={handleSubmit}>
      <label>
        Name
        <input
          type="text"
          value={values.name}
          onChange={(event) => setField('name', event.target.value)}
          required
          maxLength={60}
          autoFocus
          placeholder="e.g. Milk"
        />
      </label>

      <div className="form-row">
        <label>
          {isEdit ? 'How many are left' : 'Quantity'}
          <input
            type="number"
            value={values.quantity}
            onChange={(event) => setField('quantity', event.target.value)}
            min="0"
            max={isEdit ? initial.historicQuantity : undefined}
            step="any"
            required
          />
          {isEdit && <span className="hint">You bought {formatNumber(initial.historicQuantity)}</span>}
        </label>

        <label>
          Unit
          <select value={values.unit} onChange={(event) => setField('unit', event.target.value)}>
            {UNITS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
          </select>
        </label>
      </div>

      <label>
        Category
        <select value={values.category} onChange={(event) => handleCategoryChange(event.target.value)}>
          {Object.entries(CATEGORIES).map(([key, category]) => (
            <option key={key} value={key}>{category.emoji} {category.label}</option>
          ))}
        </select>
      </label>

      <label>
        Expiration date
        <input
          type="date"
          value={values.expirationDate}
          onChange={(event) => setField('expirationDate', event.target.value)}
          required
        />
        {!isEdit && (
          <span className="hint">
            Filled in from the category (about {CATEGORIES[values.category].shelfLifeDays} days). Change it if the package says otherwise.
          </span>
        )}
      </label>

      <div className="form-actions">
        <button type="button" className="button button-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}

export default GroceryForm;

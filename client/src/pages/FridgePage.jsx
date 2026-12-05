// Screen 1, "My Fridge": every grocery as a card, most urgent first.
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../components/Toast';
import GroceryCard from '../components/GroceryCard';
import GroceryForm from '../components/GroceryForm';
import FilterChips from '../components/FilterChips';
import Modal from '../components/Modal';
import EmptyState from '../components/EmptyState';
import FridgeStarter from '../components/FridgeStarter';
import { CATEGORIES, emojiFor, formatNumber } from '../utils/groceries';
import { addDays, today } from '../utils/dates';

// What to say when a filter shows nothing
const EMPTY_MESSAGES = {
  all: { emoji: '🧊', title: 'Your fridge is empty. Suspiciously clean.', text: 'Add your first grocery with the button above, or start in one click:' },
  expiring: { emoji: '😎', title: 'Nothing is about to expire.', text: 'Your food is living its best life.' },
  expired: { emoji: '🌱', title: 'No expired food.', text: 'Nature is healing.' },
  finished: { emoji: '🍽️', title: 'Nothing finished yet.', text: 'Use something up and it will show here.' }
};

function FridgePage() {
  const [groceries, setGroceries] = useState([]);
  const [filter, setFilter] = useState(null); // null = All
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState(null); // the grocery being edited, or null
  const showToast = useToast();
  const navigate = useNavigate();

  // Loads the list from the API (useCallback: same function unless `filter` changes)
  const loadGroceries = useCallback(async () => {
    try {
      setGroceries(await api.getGroceries(filter));
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [filter, showToast]);

  // Reload whenever the filter changes
  useEffect(() => {
    loadGroceries();
  }, [loadGroceries]);

  async function handleAdd(values) {
    try {
      const grocery = await api.createGrocery({
        name: values.name,
        historicQuantity: Number(values.quantity),
        unit: values.unit,
        category: values.category,
        expirationDate: values.expirationDate
      });
      showToast(`${emojiFor(grocery.name, grocery.category)} ${grocery.name} added to your fridge.`, 'success');
      setIsAdding(false);
      loadGroceries();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  // "🧺 Fill with sample groceries" on the empty fridge
  async function handleFillSamples() {
    try {
      const { groceries: added } = await api.addSampleGroceries();
      showToast(`🧺 ${added.length} sample groceries added. Check Shopping and Report too!`, 'success');
      loadGroceries();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  // "Quick add" buttons: usual quantity, expiration date from the category's shelf life
  async function handleQuickAdd(item) {
    try {
      const grocery = await api.createGrocery({
        name: item.name,
        historicQuantity: item.quantity,
        unit: item.unit,
        category: item.category,
        expirationDate: addDays(today(), CATEGORIES[item.category].shelfLifeDays)
      });
      showToast(`${emojiFor(grocery.name, grocery.category)} ${grocery.name} added to your fridge.`, 'success');
      loadGroceries();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  async function handleEdit(values) {
    try {
      await api.updateGrocery(editing.id, {
        name: values.name,
        availableQuantity: Number(values.quantity),
        unit: values.unit,
        category: values.category,
        expirationDate: values.expirationDate
      });
      showToast(`${values.name} updated.`, 'success');
      setEditing(null);
      loadGroceries();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  async function handleUsage(grocery, type, quantity) {
    try {
      const { grocery: updated } = await api.addUsage(grocery.id, type, quantity);
      const emoji = emojiFor(grocery.name, grocery.category);
      if (type === 'WASTED') {
        showToast(`${emoji} ${grocery.name} logged as wasted. It happens. 🫠`, 'info');
      } else if (updated.availableQuantity === 0) {
        showToast(`${emoji} ${grocery.name} finished. Zero waste! 🎉`, 'success');
      } else {
        showToast(`${emoji} Used ${formatNumber(quantity)}. ${formatNumber(updated.availableQuantity)} left.`, 'success');
      }
      loadGroceries();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  async function handleDelete(grocery) {
    if (!window.confirm(`Delete ${grocery.name}? This can't be undone.`)) return;
    try {
      await api.deleteGrocery(grocery.id);
      showToast(`${grocery.name} deleted.`, 'info');
      loadGroceries();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  const empty = EMPTY_MESSAGES[filter ?? 'all'];

  return (
    <main className="page">
      <div className="page-header">
        <h1>My Fridge</h1>
        <div className="page-header-actions">
          <button type="button" className="button button-primary" onClick={() => setIsAdding(true)}>
            + Add grocery
          </button>
        </div>
      </div>

      <button type="button" className="button button-big button-shopping" onClick={() => navigate('/shopping-list')}>
        🛒 What should I buy?
      </button>

      <FilterChips value={filter} onChange={setFilter} />

      {loading ? (
        <p className="loading">Opening the fridge…</p>
      ) : groceries.length === 0 ? (
        <EmptyState emoji={empty.emoji} title={empty.title}>
          {empty.text}
          {filter === null && <FridgeStarter onFillSamples={handleFillSamples} onQuickAdd={handleQuickAdd} />}
        </EmptyState>
      ) : (
        <div className="card-grid">
          {groceries.map((grocery) => (
            <GroceryCard
              key={grocery.id}
              grocery={grocery}
              onUsage={handleUsage}
              onEdit={setEditing}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {isAdding && (
        <Modal title="Add a grocery" onClose={() => setIsAdding(false)}>
          <GroceryForm submitLabel="Add to fridge" onSubmit={handleAdd} onCancel={() => setIsAdding(false)} />
        </Modal>
      )}

      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <GroceryForm
            mode="edit"
            initial={editing}
            submitLabel="Save changes"
            onSubmit={handleEdit}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </main>
  );
}

export default FridgePage;

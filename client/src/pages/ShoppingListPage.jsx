// Screen 2, the shopping list: what to buy and why.
// The server decides what goes on the list (server/services/shoppingList.js);
// this page only shows it and sends the holder's actions back.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../components/Toast';
import Modal from '../components/Modal';
import GroceryForm from '../components/GroceryForm';
import EmptyState from '../components/EmptyState';
import { emojiFor } from '../utils/groceries';
import { copyText } from '../utils/clipboard';

// Badge style + icon for each reason (icon AND text, never color alone)
const REASON_STYLES = {
  EXPIRED: { className: 'badge-expired', icon: '👻' },
  EXPIRES_SOON: { className: 'badge-soon', icon: '⏳' },
  RAN_OUT: { className: 'badge-ran-out', icon: '🫙' },
  PREDICTED: { className: 'badge-predicted', icon: '🔮' }
};

function ShoppingListPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(null); // the item whose "Bought it" form is open
  const showToast = useToast();

  const loadList = useCallback(async () => {
    try {
      setItems(await api.getShoppingList());
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  async function handleDismiss(item) {
    try {
      await api.dismissSuggestion(item.name, item.reason);
      showToast(`${item.name} removed from the list.`, 'info');
      loadList();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  async function handleBought(values) {
    try {
      const grocery = await api.buyGrocery({
        name: values.name,
        quantity: Number(values.quantity),
        unit: values.unit,
        category: values.category,
        expirationDate: values.expirationDate
      });
      showToast(`${emojiFor(grocery.name, grocery.category)} ${grocery.name} is in your fridge now.`, 'success');
      setBuying(null);
      loadList();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  async function handleCopy() {
    const lines = items.map((item) => `- ${item.name} (${item.label})`);
    const text = ['🛒 Shopping list', ...lines].join('\n');
    try {
      await copyText(text);
      showToast('📋 List copied. Paste it into any chat!', 'success');
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  return (
    <main className="page">
      <div className="page-header">
        <h1>What should I buy?</h1>
        {items.length > 0 && (
          <button type="button" className="button" onClick={handleCopy}>📋 Copy list</button>
        )}
      </div>
      <p className="page-intro">Based on what's expiring, what ran out, and what you usually buy.</p>

      {loading ? (
        <p className="loading">Making your list…</p>
      ) : items.length === 0 ? (
        <EmptyState emoji="✨" title="Nothing to buy. Your fridge has it all under control.">
          <Link to="/">Back to my fridge</Link>
        </EmptyState>
      ) : (
        <ul className="shopping-list">
          {items.map((item) => {
            const style = REASON_STYLES[item.reason];
            return (
              <li key={item.name} className="shopping-item">
                <span className="shopping-emoji" aria-hidden="true">{emojiFor(item.name, item.category)}</span>
                <div className="shopping-info">
                  <span className="shopping-name">{item.name}</span>
                  <span className={`badge ${style.className}`}>
                    <span aria-hidden="true">{style.icon}</span> {item.label}
                  </span>
                </div>
                <div className="shopping-actions">
                  <button
                    type="button"
                    className="button button-small button-ghost"
                    onClick={() => handleDismiss(item)}
                    aria-label={`Remove suggestion ${item.name}`}
                  >
                    ✕ Remove<span className="hide-on-small">&nbsp;suggestion</span>
                  </button>
                  <button
                    type="button"
                    className="button button-small button-primary"
                    onClick={() => setBuying(item)}
                    aria-label={`Bought ${item.name}`}
                  >
                    ✓ Bought it
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {buying && (
        <Modal title={`Bought ${buying.name}`} onClose={() => setBuying(null)}>
          <GroceryForm
            initial={{ name: buying.name, unit: buying.unit, category: buying.category }}
            submitLabel="Add to fridge"
            onSubmit={handleBought}
            onCancel={() => setBuying(null)}
          />
        </Modal>
      )}
    </main>
  );
}

export default ShoppingListPage;

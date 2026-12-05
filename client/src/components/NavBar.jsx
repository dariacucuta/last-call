// Top bar with the logo and Log out, plus the main navigation.
// On phones the navigation sits at the bottom of the screen (like an app),
// on bigger screens it moves into the top bar (see styles.css).
import { NavLink } from 'react-router-dom';

const LINKS = [
  { to: '/', label: 'Fridge', icon: '🧊' },
  { to: '/shopping-list', label: 'Shopping', icon: '🛒' },
  { to: '/report', label: 'Report', icon: '🏆' },
  { to: '/settings', label: 'Settings', icon: '⚙️' }
];

function NavBar({ username, onLogout }) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <NavLink to="/" className="logo">Last Call <span aria-hidden="true">🥑</span></NavLink>

        <nav className="mainnav" aria-label="Main">
          {LINKS.map((link) => (
            // NavLink adds the "active" class to the link of the current page
            <NavLink key={link.to} to={link.to} end={link.to === '/'} className="mainnav-link">
              <span aria-hidden="true">{link.icon}</span> {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="topbar-user">
          {username && <span className="username">@{username}</span>}
          <button type="button" className="button button-ghost button-small" onClick={onLogout}>Log out</button>
        </div>
      </div>
    </header>
  );
}

export default NavBar;

import { useTheme } from '../store/ThemeContext';
import { MoonIcon, SunIcon } from '../features/auth/icons';

export function ThemeToggle({ fixed = false }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      className={`theme-toggle${fixed ? ' theme-toggle-fixed' : ''}`}
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
    >
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

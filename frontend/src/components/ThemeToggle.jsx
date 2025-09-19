import React from 'react';
import { useTheme } from '../contexts/ThemeContext';

const ThemeToggle = ({ variant = 'default', className = '' }) => {
  const { isDarkMode, toggleTheme } = useTheme();

  if (variant === 'navbar') {
    return (
      <button
        onClick={toggleTheme}
        className={`nav-link btn btn-link d-flex align-items-center ${className}`}
        style={{ 
          border: 'none', 
          background: 'none', 
          color: 'rgba(255,255,255,.55)',
          padding: '0.5rem 0.75rem',
          height: '38px'
        }}
        title={`Switch to ${isDarkMode ? 'light' : 'dark'} mode`}
        aria-label={`Switch to ${isDarkMode ? 'light' : 'dark'} mode`}
      >
        <i className={`fas ${isDarkMode ? 'fa-sun' : 'fa-moon'} me-1`}></i>
        {isDarkMode ? 'Light' : 'Dark'}
      </button>
    );
  }

  if (variant === 'icon-only') {
    return (
      <button
        onClick={toggleTheme}
        className={`btn btn-outline-secondary btn-sm ${className}`}
        title={`Switch to ${isDarkMode ? 'light' : 'dark'} mode`}
        aria-label={`Switch to ${isDarkMode ? 'light' : 'dark'} mode`}
      >
        <i className={`fas ${isDarkMode ? 'fa-sun' : 'fa-moon'}`}></i>
      </button>
    );
  }

  // Default variant
  return (
    <button
      onClick={toggleTheme}
      className={`btn btn-outline-primary d-flex align-items-center ${className}`}
      title={`Switch to ${isDarkMode ? 'light' : 'dark'} mode`}
    >
      <i className={`fas ${isDarkMode ? 'fa-sun' : 'fa-moon'} me-2`}></i>
      {isDarkMode ? 'Light Mode' : 'Dark Mode'}
    </button>
  );
};

export default ThemeToggle;

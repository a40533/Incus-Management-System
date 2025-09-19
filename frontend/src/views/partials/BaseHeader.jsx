import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../../store/auth";
import { logout } from "../../utils/auth";
import NotificationDropdown from "../../components/NotificationDropdown";
import ThemeToggle from "../../components/ThemeToggle";

function BaseHeader() {
    const { isLoggedIn, user } = useAuthStore();
    const navigate = useNavigate();
    const location = useLocation();
    const [isNavOpen, setIsNavOpen] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [isActionsDropdownOpen, setIsActionsDropdownOpen] = useState(false);

    // Debug logging
    console.log('BaseHeader Debug:', { 
        isLoggedIn: isLoggedIn(), 
        user: user(), 
        location: location.pathname 
    });

    // Close nav when route changes
    useEffect(() => {
        setIsNavOpen(false);
        setIsDropdownOpen(false);
        setIsActionsDropdownOpen(false);
    }, [location.pathname]);

    // Close nav when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (isNavOpen && !event.target.closest('.navbar')) {
                setIsNavOpen(false);
            }
            if (isDropdownOpen && !event.target.closest('.dropdown')) {
                setIsDropdownOpen(false);
            }
            if (isActionsDropdownOpen && !event.target.closest('.actions-dropdown')) {
                setIsActionsDropdownOpen(false);
            }
        };

        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, [isNavOpen, isDropdownOpen, isActionsDropdownOpen]);

    const handleLogout = () => {
        logout();
        navigate('/');
        setIsNavOpen(false); // Close nav on logout
        setIsDropdownOpen(false);
        setIsActionsDropdownOpen(false);
    };

    const isActiveRoute = (path) => {
        return location.pathname === path || location.pathname.startsWith(path + '/');
    };

    const toggleNav = () => {
        setIsNavOpen(!isNavOpen);
    };

    const closeNav = () => {
        setIsNavOpen(false);
        setIsDropdownOpen(false);
        setIsActionsDropdownOpen(false);
    };

    const toggleDropdown = () => {
        setIsDropdownOpen(!isDropdownOpen);
    };

    const toggleActionsDropdown = () => {
        setIsActionsDropdownOpen(!isActionsDropdownOpen);
    };

    return (
        <header>
            <nav className="navbar navbar-expand-lg navbar-dark" style={{ backgroundColor: '#343a40' }}>
                <div className="container">
                    {/* Brand */}
                    <Link className="navbar-brand fw-bold" to="/">
                        <i className="fas fa-cube me-2"></i>
                        Container Manager
                    </Link>

                    {/* Mobile toggle button - only visible on small screens */}
                    <button
                        className="navbar-toggler d-lg-none"
                        type="button"
                        onClick={toggleNav}
                        aria-controls="navbarNav"
                        aria-expanded={isNavOpen}
                        aria-label="Toggle navigation"
                    >
                        <span className="navbar-toggler-icon"></span>
                    </button>

                    {/* Navigation - always visible on lg+ screens, toggleable on smaller screens */}
                    <div className={`navbar-collapse ${isNavOpen ? 'show' : ''}`} id="navbarNav">
                        {/* Left side navigation */}
                                                <ul className="navbar-nav me-auto">
                            {isLoggedIn() ? (
                                <>
                                    <li className="nav-item d-flex align-items-center">
                                        <Link 
                                            className={`nav-link ${isActiveRoute('/incus/instances') ? 'active' : ''}`} 
                                            to="/incus"
                                            onClick={closeNav}
                                        >
                                            <i className="fas fa-server me-1"></i>
                                            Instances
                                        </Link>
                                    </li>
                                    
                                    {/* Notification dropdown moved here - after instances */}
                                    <li className="nav-item d-flex align-items-center">
                                        <NotificationDropdown />
                                    </li>
                                    
                                    {/* Actions dropdown - combining Overview, Monitoring, Events, Alerts */}
                                    <li className="nav-item dropdown actions-dropdown d-flex align-items-center">
                                        <button
                                            className="nav-link dropdown-toggle btn btn-link"
                                            type="button"
                                            style={{ border: 'none', background: 'none', color: 'rgba(255,255,255,.55)' }}
                                            onClick={toggleActionsDropdown}
                                            aria-expanded={isActionsDropdownOpen}
                                        >
                                            <i className="fas fa-cogs me-1"></i>
                                            Actions
                                        </button>
                                        <ul className={`dropdown-menu ${isActionsDropdownOpen ? 'show' : ''}`}>
                                            <li>
                                                <Link 
                                                    className={`dropdown-item ${isActiveRoute('/incus/overview') ? 'active' : ''}`} 
                                                    to="/incus/overview"
                                                    onClick={closeNav}
                                                >
                                                    <i className="fas fa-chart-pie me-2"></i>
                                                    Overview
                                                </Link>
                                            </li>
                                            <li>
                                                <Link 
                                                    className={`dropdown-item ${isActiveRoute('/incus/monitoring') ? 'active' : ''}`} 
                                                    to="/incus/monitoring"
                                                    onClick={closeNav}
                                                >
                                                    <i className="fas fa-heartbeat me-2"></i>
                                                    Monitoring
                                                </Link>
                                            </li>
                                            <li>
                                                <Link 
                                                    className={`dropdown-item ${isActiveRoute('/incus/events') ? 'active' : ''}`} 
                                                    to="/incus/events"
                                                    onClick={closeNav}
                                                >
                                                    <i className="fas fa-stream me-2"></i>
                                                    Events
                                                </Link>
                                            </li>
                                            <li>
                                                <Link 
                                                    className={`dropdown-item ${isActiveRoute('/incus/alerts') ? 'active' : ''}`} 
                                                    to="/incus/alerts"
                                                    onClick={closeNav}
                                                >
                                                    <i className="fas fa-exclamation-triangle me-2"></i>
                                                    Alerts
                                                </Link>
                                            </li>
                                        </ul>
                                    </li>
                                </>
                            ) : (
                                <li className="nav-item">
                                    <span className="nav-link text-muted">
                                        <i className="fas fa-info-circle me-1"></i>
                                        Please log in to access features
                                    </span>
                                </li>
                            )}
                        </ul>

                        {/* Right side navigation */}
                        <ul className="navbar-nav">
                            {/* Theme toggle - always visible */}
                            <li className="nav-item d-flex align-items-center">
                                <ThemeToggle variant="navbar" />
                            </li>
                            
                            {isLoggedIn() ? (
                                <>
                                    {/* User dropdown */}
                                    <li className="nav-item dropdown">
                                        <button
                                            className="nav-link dropdown-toggle btn btn-link"
                                            type="button"
                                            style={{ border: 'none', background: 'none', color: 'rgba(255,255,255,.55)' }}
                                            onClick={toggleDropdown}
                                            aria-expanded={isDropdownOpen}
                                        >
                                            <i className="fas fa-user me-1"></i>
                                            {user()?.username || 'User'}
                                        </button>
                                        <ul className={`dropdown-menu dropdown-menu-end ${isDropdownOpen ? 'show' : ''}`}>
                                            <li>
                                                <Link className="dropdown-item" to="/profile" onClick={closeNav}>
                                                    <i className="fas fa-user-cog me-2"></i>
                                                    Profile
                                                </Link>
                                            </li>
                                            <li><hr className="dropdown-divider" /></li>
                                            <li>
                                                <button 
                                                    className="dropdown-item text-danger" 
                                                    onClick={handleLogout}
                                                >
                                                    <i className="fas fa-sign-out-alt me-2"></i>
                                                    Logout
                                                </button>
                                            </li>
                                        </ul>
                                    </li>
                                </>
                            ) : (
                                <>
                                    {/* Login and Register buttons for non-authenticated users */}
                                    <li className="nav-item">
                                        <Link to="/login" className="nav-link" onClick={closeNav}>
                                            <i className="fas fa-sign-in-alt me-1"></i>
                                            Login
                                        </Link>
                                    </li>
                                    <li className="nav-item">
                                        <Link to="/register" className="btn btn-primary btn-sm ms-2" onClick={closeNav}>
                                            <i className="fas fa-user-plus me-1"></i>
                                            Register
                                        </Link>
                                    </li>
                                </>
                            )}
                        </ul>
                    </div>
                </div>
            </nav>
        </header>
    );
}

export default BaseHeader;

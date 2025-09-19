import React from 'react';
import { Link } from 'react-router-dom';

function Sidebar() {
    return (
        <div className="col-lg-3 col-md-4 col-12">
            <nav className="navbar navbar-expand-md navbar-light bg-white rounded-3 shadow-sm">
                <div className="container-fluid">
                    <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#sidenav">
                        <span className="navbar-toggler-icon"></span>
                    </button>
                </div>
                <div className="collapse navbar-collapse p-3" id="sidenav">
                    <div className="navbar-nav flex-column">
                        <ul className="list-unstyled ms-n2 mb-4">
                            <li className="nav-item">
                                <Link className="nav-link" to="/incus"> <i className='fas fa-server'></i>Incus Management</Link>
                            </li>
                        </ul>

                        {/* Navbar header */}
                        <span className="navbar-header mb-3">Account Settings</span>
                        <ul className="list-unstyled ms-n2 mb-0">
                            <li className="nav-item">
                                <Link className="nav-link" to="/profile"> <i className='fas fa-edit'></i> Edit Profile</Link>
                            </li>
                            <li className="nav-item ">
                                <Link className="nav-link" to="/change-password"> <i className='fas fa-lock'></i> Change Password</Link>
                            </li>
                            <li className="nav-item">
                                <Link className="nav-link" to="/logout"> <i className='fas fa-sign-out-alt'></i> Sign Out</Link>
                            </li>
                        </ul>
                    </div>
                </div>
            </nav>
        </div>
    )
}

export default Sidebar
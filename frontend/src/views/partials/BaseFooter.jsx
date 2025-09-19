import React from "react";

function BaseFooter() {
    return (
        <footer className="bg-dark text-light py-4 mt-5">
            <div className="container">
                <div className="row">
                    <div className="col-md-6">
                        <p className="mb-0">&copy; 2024 Container Manager. All rights reserved.</p>
                    </div>
                    <div className="col-md-6 text-md-end">
                        <p className="mb-0">Powered by Incus Management System</p>
                    </div>
                </div>
            </div>
        </footer>
    );
}

export default BaseFooter;


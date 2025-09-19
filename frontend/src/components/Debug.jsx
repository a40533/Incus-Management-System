import React from 'react';
import { useAuthStore } from '../store/auth';

function Debug() {
    const { isLoggedIn, user } = useAuthStore();
    
    console.log('Debug component - Auth state:', {
        isLoggedIn: isLoggedIn(),
        user: user(),
        authStore: useAuthStore.getState()
    });
    
    return (
        <div style={{ padding: '10px', backgroundColor: '#f0f0f0', margin: '10px', border: '1px solid #ccc' }}>
            <h3>Debug Info</h3>
            <p>IsLoggedIn: {isLoggedIn().toString()}</p>
            <p>User: {JSON.stringify(user())}</p>
            <p>Current Path: {window.location.pathname}</p>
        </div>
    );
}

export default Debug;

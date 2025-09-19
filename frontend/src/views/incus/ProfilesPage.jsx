import React from 'react';
import ProfileTable from '../../components/ProfileTable';

const ProfilesPage = () => {
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Profile Management</h1>
          <p className="mt-2 text-gray-600">
            Manage your Incus profiles, configure instance settings, devices, and resource limits.
          </p>
        </div>
        
        <ProfileTable />
      </div>
    </div>
  );
};

export default ProfilesPage;

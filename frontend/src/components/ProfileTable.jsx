import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { deleteProfile } from '../utils/axios';
import useIncusStore from '../store/incus';
import { debounce } from '../utils/rateLimiter';
import LoadingSpinner from './LoadingSpinner';
import CreateProfileModal from './CreateProfileModal';
import EditProfileModal from './EditProfileModal';

const ProfileTable = () => {
  const { profiles, fetchProfiles: storeFetchProfiles, loading: storeLoading, error: storeError } = useIncusStore();
  const [localLoading, setLocalLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    storeFetchProfiles();
    
    // Debounced refresh function to prevent rapid successive calls
    const debouncedRefresh = debounce(() => {
      console.log('ProfileTable: Debounced refresh triggered');
      storeFetchProfiles(true);
    }, 1000); // 1 second debounce
    
    // Listen for profile creation events
    const handleProfileCreated = () => {
      console.log('ProfileTable: Received profileCreated event, refreshing...');
      debouncedRefresh();
    };
    
    window.addEventListener('profileCreated', handleProfileCreated);
    
    return () => {
      window.removeEventListener('profileCreated', handleProfileCreated);
    };
  }, [storeFetchProfiles]);

  // Add error boundary-like behavior
  if (storeError) {
    return (
      <div className="p-6 text-center">
        <h3 className="text-lg font-medium text-red-600 mb-2">Error Loading Profiles</h3>
        <p className="text-gray-600 mb-4">{storeError}</p>
        <button
          onClick={() => {
            storeFetchProfiles(true); // Force refresh
          }}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Try Again
        </button>
      </div>
    );
  }

  useEffect(() => {
    storeFetchProfiles();
    
    // Listen for profile creation events
    const handleProfileCreated = () => {
      storeFetchProfiles();
    };
    
    window.addEventListener('profileCreated', handleProfileCreated);
    
    return () => {
      window.removeEventListener('profileCreated', handleProfileCreated);
    };
  }, [storeFetchProfiles]);

  const handleDelete = async (profileId) => {
    if (!window.confirm('Are you sure you want to delete this profile?')) {
      return;
    }

    try {
      await deleteProfile(profileId);
      toast.success('Profile deleted successfully');
      storeFetchProfiles();
    } catch (error) {
      console.error('Error deleting profile:', error);
      toast.error('Failed to delete profile');
    }
  };

  const handleEdit = (profile) => {
    setSelectedProfile(profile);
    setShowEditModal(true);
  };

  const handleCreateSuccess = () => {
    setShowCreateModal(false);
    // The store handles the refresh automatically via events
    toast.success('Profile created successfully');
  };

  const handleEditSuccess = () => {
    setShowEditModal(false);
    setSelectedProfile(null);
    storeFetchProfiles();
    toast.success('Profile updated successfully');
  };

  // Safe filtering with error handling
  let filteredProfiles = [];
  try {
    filteredProfiles = (profiles || []).filter(profile => {
      if (!profile) return false;
      
      const searchLower = (searchTerm || '').toLowerCase();
      const name = profile.name || '';
      const description = profile.description || '';
      
      return (
        name.toLowerCase().includes(searchLower) ||
        description.toLowerCase().includes(searchLower)
      );
    });
  } catch (filterError) {
    console.error('Error filtering profiles:', filterError);
    filteredProfiles = profiles || [];
  }

  if (storeLoading || localLoading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Profiles</h2>
        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors"
        >
          Create Profile
        </button>
      </div>

      <div className="mb-4">
        <input
          type="text"
          placeholder="Search profiles..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full bg-white">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Name
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Description
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Restricted
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Instances
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Created
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredProfiles.map((profile) => (
              <tr key={profile?.id || profile?.name || Math.random()} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-gray-900">{profile?.name || 'Unknown'}</div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm text-gray-500 max-w-xs truncate">
                    {profile?.description || 'No description'}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    profile?.restricted ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                  }`}>
                    {profile?.restricted ? 'Restricted' : 'Public'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {profile?.instance_count || 0}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    profile?.status === 'active' ? 'bg-green-100 text-green-800' :
                    profile?.status === 'inactive' ? 'bg-gray-100 text-gray-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {profile?.status || 'unknown'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : 'N/A'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleEdit(profile)}
                      className="text-indigo-600 hover:text-indigo-900"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(profile?.id || profile?.name)}
                      className="text-red-600 hover:text-red-900"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredProfiles.length === 0 && (
        <div className="text-center py-8">
          <p className="text-gray-500">No profiles found.</p>
        </div>
      )}

      {showCreateModal && (
        <CreateProfileModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={handleCreateSuccess}
        />
      )}

      {showEditModal && selectedProfile && (
        <EditProfileModal
          profile={selectedProfile}
          onClose={() => setShowEditModal(false)}
          onSuccess={handleEditSuccess}
        />
      )}
    </div>
  );
};

export default ProfileTable;
